<script lang="ts" setup>
import type { ClickRange } from '#layers/links/shared/domain/click.type';
import { linkHueStyle } from '#layers/links/app/lib/slugMark';
import { CLICK_RANGE_DEFAULT } from '#layers/links/shared/domain/click.constant';
import { useIntervalFn } from '@vueuse/core';
import { LANDING_PLATE_SLUG } from '@/constants/landing.constant';
import { STATISTICS_CLICK_EVERY, sampleStatistics } from '@/lib/landingDemo';

const range = shallowRef<ClickRange>(CLICK_RANGE_DEFAULT);
const arrived = shallowRef(0);
const isPaused = shallowRef(false);

const panel = useTemplateRef('panel');
const { mayRun, isMotionReduced } = useLandingDemo(panel, isPaused);

const { pause, resume } = useIntervalFn(
  () => arrived.value++,
  STATISTICS_CLICK_EVERY,
  { immediate: false }
);

watch(mayRun, (run) => (run ? resume() : pause()));

const statistics = computed(() => sampleStatistics(range.value, arrived.value));

const topCountryClicks = computed(
  () => statistics.value.countryClicks[0]?.clicks ?? 0
);

const hueStyle = linkHueStyle(LANDING_PLATE_SLUG);
</script>

<template>
  <UiCard ref="panel" class="link-hue" :style="hueStyle">
    <UiCardHeader class="pr-2">
      <span class="led text-(color:--link-hue)" />
      <span class="type-eyebrow text-faint-foreground">
        {{ $t('landing.example') }}
      </span>
      <LinksStatisticsLive :paused="isPaused" :refreshes="arrived" />
      <LandingDemoPause
        :paused="isPaused"
        :motion-reduced="isMotionReduced"
        @toggle="isPaused = !isPaused"
      />
    </UiCardHeader>

    <div class="flex min-w-0 flex-col items-start gap-4 p-5">
      <span class="max-w-full truncate font-mono text-[22px]/7 font-medium">
        <span class="text-faint-foreground">skuz.link/</span>
        <span class="text-signal">{{ LANDING_PLATE_SLUG }}</span>
      </span>
      <LinksStatisticsRangeSwitcher v-model="range" compact />
    </div>

    <LinksStatisticsReadout
      :statistics="statistics"
      :range="range"
      :loading="false"
      square
      class="border-t-0 border-b"
    />

    <div class="p-5">
      <LinksDotMap
        :label="$t('landing.tour.map')"
        :country-clicks="statistics.countryClicks"
        :max="topCountryClicks"
      />
    </div>
  </UiCard>
</template>
