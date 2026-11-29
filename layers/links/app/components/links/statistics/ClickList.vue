<script lang="ts" setup>
import type { Click } from '#layers/links/shared/domain/click.type';
import { UNKNOWN_COUNTRY } from '#layers/links/shared/domain/click.country';
import { countryName } from '#layers/links/app/lib/country';
import ChevronDownIcon from '~icons/pixelarticons/chevron-down';
import CloseIcon from '~icons/pixelarticons/close';

const props = defineProps<{
  // missing on a first load, until the first page lands
  clicks?: Click[];
  // the Clicks the last refresh brought in, which flash
  fresh: ReadonlySet<number>;
  // the Clicks in the range, or the picked country's, of which these are
  // the first; unknown until the figures land
  total?: number;
  // the country these Clicks are filtered to, if any
  country?: string;
  // whether another page follows the Clicks shown
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
}>();

defineEmits<{ clearCountry: []; loadMore: [] }>();

const { t, locale } = useI18n();

const isBusy = computed(() => props.loading || !props.clicks);
const shown = computed(() => props.clicks ?? []);

const name = (country: string) =>
  country === UNKNOWN_COUNTRY
    ? t('links.statistics.clicks.unknown')
    : countryName(country, locale.value);

const countryLabel = computed(() =>
  props.country ? name(props.country) : null
);

// empty on load, so a screen reader hears only the changes
const announcement = shallowRef('');

watch(countryLabel, (label) => {
  announcement.value = label
    ? t('links.statistics.clicks.filter.showing', { country: label })
    : t('links.statistics.clicks.filter.showingAll');
});

const SKELETON_CLASS = 'my-1 h-[13px] w-[70%]';

const HEADER_CLASS =
  'type-chip text-faint-foreground border-border-strong border-b px-3 py-2.5 text-left leading-4 first:pl-4 last:pr-4';
</script>

<template>
  <UiCard>
    <UiCardHeader class="flex-wrap gap-y-1.5 py-1.5">
      <span class="led text-signal" />
      <h2 class="type-eyebrow text-faint-foreground">
        {{ $t('links.statistics.clicks.title') }}
      </h2>
      <button
        v-if="countryLabel"
        type="button"
        :aria-label="
          $t('links.statistics.clicks.filter.clear', { country: countryLabel })
        "
        class="border-signal bg-signal-wash text-signal hover:bg-signal hover:text-background focus-visible:outline-ring type-chip inline-flex h-[22px] max-w-full min-w-0 cursor-pointer items-center gap-1.5 border pr-1 pl-[7px] leading-[11px] whitespace-nowrap transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2"
        @click="$emit('clearCountry')"
      >
        <span class="truncate">{{ countryLabel }}</span>
        <CloseIcon aria-hidden="true" class="size-3 shrink-0" />
      </button>
      <!-- on a first load, until both the Clicks and their total land -->
      <UiSkeleton
        v-if="!clicks || total === undefined"
        class="ml-auto h-[11px] w-14"
      />
      <span
        v-else-if="!loading && clicks.length"
        class="type-chip text-muted-foreground ml-auto whitespace-nowrap"
      >
        {{
          $t('links.statistics.clicks.shown', {
            shown: $n(clicks.length),
            total: $n(total)
          })
        }}
      </span>
    </UiCardHeader>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>

    <p
      v-if="!isBusy && !shown.length"
      class="type-chip text-faint-foreground px-4 py-5 leading-4"
    >
      {{ $t('links.statistics.clicks.empty') }}
    </p>

    <!-- below md each Click stacks, and the head stays for screen readers only -->
    <table
      v-else
      :aria-busy="isBusy"
      class="w-full table-fixed border-collapse text-sm/[21px] max-md:block"
    >
      <colgroup>
        <col class="md:w-44" />
        <col />
        <col class="md:w-[22%]" />
        <col class="md:w-[30%]" />
      </colgroup>
      <thead class="max-md:sr-only">
        <tr>
          <th scope="col" :class="HEADER_CLASS">
            {{ $t('links.statistics.clicks.time') }}
          </th>
          <th scope="col" :class="HEADER_CLASS">
            {{ $t('links.statistics.clicks.where') }}
          </th>
          <th scope="col" :class="HEADER_CLASS">
            {{ $t('links.statistics.clicks.from') }}
          </th>
          <th scope="col" :class="HEADER_CLASS">
            {{ $t('links.statistics.clicks.client') }}
          </th>
        </tr>
      </thead>
      <tbody class="max-md:block">
        <!-- laid out as a Click row, with a 13px block in each cell's 21px
             line, so a Skeleton row is as tall as a Click row: two lines
             below md -->
        <template v-if="isBusy">
          <tr
            v-for="index in 4"
            :key="index"
            class="border-b last:border-b-0 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-0.5 max-md:px-4 max-md:py-3"
          >
            <td
              class="px-3 py-2.5 pl-4 max-md:block max-md:w-32 max-md:flex-none max-md:p-0"
            >
              <UiSkeleton :class="SKELETON_CLASS" />
            </td>
            <td
              class="px-3 py-2.5 max-md:block max-md:min-w-0 max-md:grow max-md:basis-[calc(100%-8rem-0.75rem)] max-md:p-0"
            >
              <UiSkeleton :class="SKELETON_CLASS" />
            </td>
            <td
              class="px-3 py-2.5 max-md:block max-md:max-w-[45%] max-md:flex-none max-md:p-0"
            >
              <UiSkeleton :class="`${SKELETON_CLASS} max-md:w-24`" />
            </td>
            <td
              class="px-3 py-2.5 pr-4 max-md:block max-md:min-w-0 max-md:flex-1 max-md:p-0"
            >
              <UiSkeleton :class="SKELETON_CLASS" />
            </td>
          </tr>
        </template>
        <template v-else>
          <LinksStatisticsClickRow
            v-for="click in shown"
            :key="click.id"
            :click="click"
            :fresh="fresh.has(click.id)"
          />
        </template>
      </tbody>
    </table>

    <div
      v-if="!isBusy && hasMore"
      class="flex items-center gap-3 border-t px-4 py-3"
    >
      <UiButton
        variant="outline"
        :aria-busy="loadingMore"
        @click="$emit('loadMore')"
      >
        <ChevronDownIcon />
        {{ $t('links.statistics.clicks.loadMore') }}
      </UiButton>
    </div>
  </UiCard>
</template>
