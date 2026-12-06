import type {
  Click,
  ClickListFilter,
  ClickRange,
  ClicksPage
} from '#layers/links/shared/domain/click.type';
import { toast } from 'vue-sonner';

import {
  CLICK_RANGE_DEFAULT,
  CLICK_RANGE_MS,
  CLICKS_PAGE_SIZE
} from '#layers/links/shared/domain/click.constant';
import {
  ClickCountrySchema,
  ClickRangeSchema
} from '#layers/links/shared/domain/click.schema';

const byNewest = (a: Click, b: Click) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
  b.id - a.id;

const readRange = (value: unknown): ClickRange => {
  const result = ClickRangeSchema.safeParse(value);

  return result.success ? result.data : CLICK_RANGE_DEFAULT;
};

const readBots = (value: unknown): boolean => value === 'true';

const readCountry = (value: unknown): string | undefined => {
  const result = ClickCountrySchema.safeParse(value);

  return result.success ? result.data : undefined;
};

type FetchFailure = Error & { statusMessage?: string };

type LoadFailure = { status?: number; statusText?: string };

const isNotFound = (error: unknown): error is FetchFailure =>
  error instanceof Error && 'statusCode' in error && error.statusCode === 404;

export const useLinkStatistics = async (id: string) => {
  const linkApi = useLinkApi();
  const route = useRoute();
  const router = useRouter();
  const { t: $t } = useI18n();

  const showNotFound = (error: FetchFailure) =>
    showError({ status: 404, statusText: error.statusMessage, fatal: true });

  const showFailure = (error: unknown) => {
    if (isNotFound(error)) showNotFound(error);
    else toast.error($t('toast.links.error'));
  };

  const range = shallowRef(readRange(route.query.range));
  const bots = shallowRef(readBots(route.query.bots));
  const country = shallowRef(readCountry(route.query.country));
  const isLoading = shallowRef(false);
  const isFiltering = shallowRef(false);
  const isLoadingMore = shallowRef(false);
  const freshIds = shallowRef<ReadonlySet<number>>(new Set());
  const refreshes = shallowRef(0);

  const filter = (): ClickListFilter => ({
    range: range.value,
    bots: bots.value,
    country: country.value
  });

  let shownFilter = filter();
  let wantedFilter = shownFilter;
  let latestRequest = 0;
  let listVersion = 0;

  const staleEveryRequestInFlight = () => {
    latestRequest++;
    listVersion++;
  };
  onScopeDispose(staleEveryRequestInFlight);

  const heldLink = findHeldLink(id);

  const linkData = useAsyncData(`links:${id}`, () => linkApi.get(id), {
    lazy: true,
    default: () => heldLink
  });
  const statisticsData = useAsyncData(
    `links:${id}:statistics`,
    () => linkApi.getStatistics(id, { range: range.value, bots: bots.value }),
    { lazy: true }
  );
  const clicksData = useAsyncData(
    `links:${id}:clicks`,
    () => linkApi.getClicks(id, filter()),
    { lazy: true }
  );

  const firstLoadError = () =>
    linkData.error.value ??
    statisticsData.error.value ??
    clicksData.error.value;

  const fatalError = (error: LoadFailure | undefined) => ({
    status: error?.status ?? 500,
    statusText: error?.statusText,
    fatal: true
  });

  // why: Vue drops the active effect scope after the await below, so a watch made later would outlive the page
  watch(firstLoadError, (error) => {
    if (error) showError(fatalError(error));
  });

  await Promise.all([linkData, statisticsData, clicksData]);

  if (
    import.meta.server &&
    (firstLoadError() || !linkData.data.value || !statisticsData.data.value)
  ) {
    throw createError(fatalError(firstLoadError()));
  }

  const link = computed(() => linkData.data.value);
  const statistics = computed(() => statisticsData.data.value);
  const clicks = computed(() => clicksData.data.value?.clicks);
  const hasMore = computed(() => !!clicksData.data.value?.cursor);
  const isFirstLoading = computed(
    () => !statisticsData.data.value || !clicksData.data.value
  );

  const shownClicks = () => clicks.value ?? [];

  const writeFilter = (next: ClickListFilter) => {
    const query = { ...route.query };

    if (next.range === CLICK_RANGE_DEFAULT) delete query.range;
    else query.range = next.range;

    if (next.bots) query.bots = 'true';
    else delete query.bots;

    if (next.country) query.country = next.country;
    else delete query.country;

    return router.replace({ query });
  };

  const droppedFirstLoadParts = new Set<
    typeof statisticsData | typeof clicksData
  >();

  const dropFirstLoad = () => {
    for (const data of [statisticsData, clicksData]) {
      if (data.status.value !== 'pending') continue;

      data.clear();
      droppedFirstLoadParts.add(data);
    }
  };

  const resumeFirstLoad = () => {
    for (const data of droppedFirstLoadParts) void data.refresh();
    droppedFirstLoadParts.clear();
  };

  const applyFilter = async (next: ClickListFilter) => {
    const request = ++latestRequest;
    dropFirstLoad();
    const withStatistics =
      !statisticsData.data.value ||
      next.range !== shownFilter.range ||
      next.bots !== shownFilter.bots;

    wantedFilter = next;
    range.value = next.range;
    bots.value = next.bots;
    freshIds.value = new Set();
    if (withStatistics) isLoading.value = true;
    else isFiltering.value = true;

    try {
      const [nextStatistics, nextClicks] = await Promise.all([
        withStatistics
          ? linkApi.getStatistics(id, { range: next.range, bots: next.bots })
          : null,
        linkApi.getClicks(id, next)
      ]);
      if (request !== latestRequest) return;

      if (nextStatistics) statisticsData.data.value = nextStatistics;
      clicksData.data.value = nextClicks;
      droppedFirstLoadParts.clear();
      country.value = next.country;
      listVersion++;
      shownFilter = next;
    } catch (error) {
      if (request !== latestRequest) return;

      wantedFilter = shownFilter;
      range.value = shownFilter.range;
      bots.value = shownFilter.bots;
      resumeFirstLoad();
      showFailure(error);
      return;
    } finally {
      if (request === latestRequest) {
        isLoading.value = false;
        isFiltering.value = false;
      }
    }

    await writeFilter(next);
  };

  const setRange = async (next: ClickRange) => {
    if (next === wantedFilter.range) return;

    await applyFilter({ ...wantedFilter, range: next });
  };

  const setBots = async (next: boolean) => {
    if (next === wantedFilter.bots) return;

    await applyFilter({ ...wantedFilter, bots: next });
  };

  const pickCountry = async (next: string) => {
    await applyFilter({
      ...wantedFilter,
      country: next === wantedFilter.country ? undefined : next
    });
  };

  const clearCountry = async () => {
    if (!wantedFilter.country) return;

    await applyFilter({ ...wantedFilter, country: undefined });
  };

  const loadMore = async () => {
    const cursor = clicksData.data.value?.cursor;
    if (!cursor || isLoadingMore.value) return;

    const version = listVersion;
    isLoadingMore.value = true;

    try {
      const page = await linkApi.getClicks(id, { ...shownFilter, cursor });
      if (version !== listVersion) return;

      const shownIds = new Set(shownClicks().map((click) => click.id));
      clicksData.data.value = {
        clicks: [
          ...shownClicks(),
          ...page.clicks.filter((click) => !shownIds.has(click.id))
        ].sort(byNewest),
        cursor: page.cursor
      };
    } catch (error) {
      if (version !== listVersion) return;

      showFailure(error);
    } finally {
      isLoadingMore.value = false;
    }
  };

  const newestSavedIdShown = () =>
    shownClicks().length > 0
      ? Math.max(...shownClicks().map((click) => click.id))
      : undefined;

  let isRefreshing = false;

  const refresh = async () => {
    if (isRefreshing) return;

    isRefreshing = true;
    const version = listVersion;
    const filterShown = shownFilter;
    const after = newestSavedIdShown();
    const rangeStartAsRequested =
      Date.now() - CLICK_RANGE_MS[filterShown.range];

    try {
      const [nextStatistics, newer] = await Promise.all([
        linkApi.getStatistics(id, {
          range: filterShown.range,
          bots: filterShown.bots
        }),
        linkApi.getClicks(id, { ...filterShown, after })
      ]);

      const mayLeaveGapBelow = newer.clicks.length >= CLICKS_PAGE_SIZE;
      let firstPage: ClicksPage | null = null;
      if (!after) firstPage = newer;
      else if (mayLeaveGapBelow) {
        firstPage = await linkApi.getClicks(id, filterShown);
      }
      if (version !== listVersion) return;

      statisticsData.data.value = nextStatistics;
      if (firstPage) {
        const shownIds = new Set(shownClicks().map((click) => click.id));

        clicksData.data.value = firstPage;
        freshIds.value = new Set(
          firstPage.clicks
            .filter((click) => !shownIds.has(click.id))
            .map((click) => click.id)
        );
        listVersion++;
      } else {
        const inRange = shownClicks().filter(
          (click) =>
            new Date(click.createdAt).getTime() >= rangeStartAsRequested
        );
        const hasLeftRange = inRange.length < shownClicks().length;

        clicksData.data.value = {
          clicks: [...newer.clicks, ...inRange].sort(byNewest),
          cursor: hasLeftRange ? null : (clicksData.data.value?.cursor ?? null)
        };
        freshIds.value = new Set(newer.clicks.map((click) => click.id));
        if (hasLeftRange) listVersion++;
      }
      refreshes.value++;
    } catch (error) {
      if (version !== listVersion) return;

      if (isNotFound(error)) showNotFound(error);
    } finally {
      isRefreshing = false;
    }
  };

  return {
    link,
    statistics,
    clicks,
    hasMore,
    range,
    bots,
    country,
    isFirstLoading,
    isLoading,
    isFiltering,
    isLoadingMore,
    setRange,
    setBots,
    pickCountry,
    clearCountry,
    loadMore,
    refresh,
    freshIds,
    refreshes
  };
};
