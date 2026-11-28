<script lang="ts" setup>
import type { TourWatchFrame } from '@/lib/landingDemo';
import { sampleTime } from '@/lib/landingDemo';

const props = defineProps<{ frame: TourWatchFrame }>();

const { locale } = useI18n();

// the country with the most Clicks lights the map's top step
const max = computed(
  () => props.frame.statistics.countryClicks[0]?.clicks ?? 0
);
</script>

<template>
  <div class="flex flex-col">
    <!-- the app's readout; -mt-px lays its top hairline over the tabs' -->
    <LinksStatisticsReadout
      :statistics="frame.statistics"
      range="30d"
      :loading="false"
      class="-mt-px"
    />

    <!-- below lg the feed goes under the map -->
    <div class="grid border-t lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div class="p-5">
        <LinksDotMap
          :label="$t('landing.tour.map')"
          :country-clicks="frame.statistics.countryClicks"
          :max="max"
        />
      </div>
      <ul
        :aria-label="$t('landing.tour.feed')"
        class="min-w-0 overflow-hidden max-lg:border-t lg:border-l"
      >
        <li
          v-for="(click, index) in frame.feed"
          :key="click.id"
          :class="[
            'grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-2.5 text-[13px]/5 whitespace-nowrap last:border-b-0',
            frame.fresh &&
              index === 0 &&
              'animate-click-flash motion-reduce:animate-none'
          ]"
        >
          <span class="text-muted-foreground font-mono tabular-nums">
            {{ sampleTime(click.createdAt, locale) }}
          </span>
          <span
            class="type-chip border-border-strong text-foreground inline-flex h-[18px] min-w-[26px] items-center justify-center border px-1"
          >
            {{ click.country }}
          </span>
          <span class="truncate">{{ click.city }}</span>
          <span
            v-if="click.referrer"
            class="text-muted-foreground max-w-[14ch] truncate font-mono text-xs/5"
          >
            {{ click.referrer }}
          </span>
          <span v-else class="text-faint-foreground max-w-[14ch] truncate">
            {{ $t('links.statistics.clicks.direct') }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
