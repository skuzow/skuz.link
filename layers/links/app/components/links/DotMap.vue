<script lang="ts" setup>
import type { CountryClicks } from '#layers/links/shared/domain/click.type';
import {
  COUNTRY_DOTS,
  MAP_VIEW_BOX,
  mapStep,
  mapStepOpacity
} from '#layers/links/app/lib/worldMap';

const props = defineProps<{
  label: string;
  countryClicks: CountryClicks[];
  max: number;
  highlighted?: string[];
}>();

const countries = computed(() => {
  const counts = new Map(
    props.countryClicks.map(({ country, clicks }) => [country, clicks])
  );

  return Object.entries(COUNTRY_DOTS).map(([code, dots]) => {
    const step = mapStep(counts.get(code) ?? 0, props.max);

    return { code, dots, step, opacity: mapStepOpacity(step) };
  });
});

const isHighlighted = (code: string) =>
  props.highlighted?.includes(code) ?? false;
</script>

<template>
  <svg
    role="img"
    :aria-label="label"
    :viewBox="MAP_VIEW_BOX"
    class="block h-auto w-full"
    shape-rendering="crispEdges"
  >
    <path
      v-for="country in countries"
      :key="country.code"
      :data-country="country.code"
      :data-step="country.step || undefined"
      :d="country.dots"
      :fill-opacity="isHighlighted(country.code) ? 1 : country.opacity"
      :opacity="
        highlighted?.length && !isHighlighted(country.code) ? 0.3 : undefined
      "
      :class="[
        'transition-[fill,fill-opacity,opacity] duration-120',
        isHighlighted(country.code)
          ? 'fill-foreground'
          : country.opacity
            ? 'fill-signal'
            : 'fill-border-strong'
      ]"
    />
  </svg>
</template>
