<script lang="ts" setup>
import type {
  Click,
  ClickRange,
  LinkStatistics
} from '#layers/links/shared/domain/click.type';
import type { Link } from '#layers/links/shared/domain/link.type';
import { LINKS_ROUTE } from '#layers/links/app/constants/links.constant';
import { linkHueStyle } from '#layers/links/app/lib/slugMark';
import ArrowLeftIcon from '~icons/pixelarticons/arrow-left';

// on a first load from inside the app, the Link, the figures and the Clicks
// are each missing until they land, and Skeletons stand in for them
const props = defineProps<{
  link?: Link;
  statistics?: LinkStatistics;
  clicks?: Click[];
  hasMore: boolean;
  // the figures and the first page load again
  loading: boolean;
  // only the first page loads again, for a new country
  filtering: boolean;
  loadingMore: boolean;
  // the country whose Clicks the list shows, if any
  country?: string;
  // the Clicks the last refresh brought in, which flash on top
  fresh: ReadonlySet<number>;
  // the tab is hidden, so nothing refreshes
  paused: boolean;
  // the refreshes that have landed
  refreshes: number;
}>();

defineEmits<{
  pickCountry: [country: string];
  clearCountry: [];
  loadMore: [];
}>();

const range = defineModel<ClickRange>('range', { required: true });
const bots = defineModel<boolean>('bots', { required: true });

// the Clicks the list can show: the range's, or the picked country's;
// unknown until the figures land
const total = computed(() => {
  if (!props.statistics) return undefined;

  return props.country
    ? (props.statistics.countryClicks.find(
        (entry) => entry.country === props.country
      )?.clicks ?? 0)
    : props.statistics.rangeClicks;
});

// the whole page takes its Slug mark's colour in place of cyan, once there
// is a Link to take it from
const hueStyle = computed(() =>
  props.link ? linkHueStyle(props.link.slug) : undefined
);
</script>

<template>
  <div
    :class="[
      'selection:bg-signal selection:text-background flex flex-col gap-3',
      link && 'link-hue'
    ]"
    :style="hueStyle"
  >
    <UiButton variant="link" as-child class="mb-3 self-start">
      <NuxtLinkLocale :to="LINKS_ROUTE">
        <ArrowLeftIcon />
        {{ $t('links.statistics.back') }}
      </NuxtLinkLocale>
    </UiButton>

    <LinksStatisticsSummary
      :link="link"
      :paused="paused"
      :refreshes="refreshes"
    >
      <LinksStatisticsReadout
        :statistics="statistics"
        :range="range"
        :loading="loading"
      />
    </LinksStatisticsSummary>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
      <LinksStatisticsRangeSwitcher v-model="range" />
      <LinksStatisticsBotsToggle v-model="bots" />
    </div>

    <!-- it keeps its last state while new figures load -->
    <LinksStatisticsCountries
      :statistics="statistics"
      :picked="country"
      @pick="$emit('pickCountry', $event)"
    />

    <LinksStatisticsClickList
      :clicks="clicks"
      :fresh="fresh"
      :total="total"
      :country="country"
      :has-more="hasMore"
      :loading="loading || filtering"
      :loading-more="loadingMore"
      @clear-country="$emit('clearCountry')"
      @load-more="$emit('loadMore')"
    />
  </div>
</template>
