<script lang="ts" setup>
import { useEventListener } from '@vueuse/core';
import type { CountryClicks } from '#layers/links/shared/domain/click.type';
import { countryName } from '#layers/links/app/lib/country';
import { mapLegend, mapStepOpacity } from '#layers/links/app/lib/worldMap';

const props = defineProps<{
  // Unknown has no dots, so it never shows here
  countryClicks: CountryClicks[];
  max: number;
  // the country the Click list is filtered to, if any
  picked?: string;
  // the counts are still on their way, so there are no steps to show
  loading?: boolean;
}>();

const emit = defineEmits<{ pick: [country: string] }>();

const hovered = defineModel<string | null>('hovered', { required: true });

const { t, n, locale } = useI18n();

const counts = computed(
  () =>
    new Map(props.countryClicks.map(({ country, clicks }) => [country, clicks]))
);

// a hovered or picked country is drawn in full
const highlighted = computed(() =>
  [hovered.value, props.picked].filter((code) => code != null)
);

const legend = computed(() =>
  mapLegend(props.max).map(({ step, from }) => ({
    opacity: mapStepOpacity(step),
    label: `${n(from)}+`
  }))
);

const mapElement = useTemplateRef('mapElement');
// the country under the pointer on the map, which alone shows the Tooltip;
// hovering a row in the list only lights its dots
const pointed = shallowRef<{ code: string; x: number; y: number } | null>(null);

const tip = computed(() => {
  const code = pointed.value?.code;
  const clicks = code ? counts.value.get(code) : undefined;
  if (!code || !clicks) return null;

  return t(
    'links.statistics.countries.tip',
    { country: countryName(code, locale.value), clicks: n(clicks) },
    clicks
  );
});

// beside the pointer, on its left in the map's right half
const tipStyle = computed(() => {
  const { x = 0, y = 0 } = pointed.value ?? {};
  const width = mapElement.value?.clientWidth ?? 0;

  return x > width / 2
    ? { right: `${width - x + 14}px`, top: `${y + 14}px` }
    : { left: `${x + 14}px`, top: `${y + 14}px` };
});

// a country's dots, and the gaps between them, answer for the country;
// land with no Clicks answers for none
const litCountryAt = (event: Event): string | null => {
  const target = event.target instanceof Element ? event.target : null;
  const code = target?.closest('[data-country]')?.getAttribute('data-country');

  return code && counts.value.get(code) ? code : null;
};

const point = (event: PointerEvent) => {
  const code = litCountryAt(event);
  const box = mapElement.value?.getBoundingClientRect();

  pointed.value = code
    ? {
        code,
        x: event.clientX - (box?.left ?? 0),
        y: event.clientY - (box?.top ?? 0)
      }
    : null;
  hovered.value = pointed.value?.code ?? null;
};

// the country list beside the map is the keyboard's way to pick
const mapSvg = useTemplateRef('mapSvg');
useEventListener(
  () => mapSvg.value?.$el,
  'click',
  (event: MouseEvent) => {
    const code = litCountryAt(event);
    if (code) emit('pick', code);
  }
);

const leave = () => {
  pointed.value = null;
  hovered.value = null;
};
</script>

<template>
  <div ref="mapElement" class="relative px-4 pt-5 pb-4">
    <!-- the transparent stroke fills the gaps between a country's dots, so
         the pointer never falls through them -->
    <LinksDotMap
      ref="mapSvg"
      :label="$t('links.statistics.countries.map')"
      :country-clicks="countryClicks"
      :max="max"
      :highlighted="highlighted"
      class="touch-manipulation [&_[data-step]]:cursor-pointer [&_path]:stroke-transparent [&_path]:[stroke-width:0.25]"
      @pointerover="point"
      @pointermove="point"
      @pointerleave="leave"
    />

    <!-- the legend's empty line, until the counts land -->
    <div v-if="loading" class="mt-4 h-[11px]" />
    <ul
      v-else
      :aria-label="$t('links.statistics.countries.legend')"
      class="type-chip text-faint-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"
    >
      <li class="inline-flex items-center gap-1.5">
        <span aria-hidden="true" class="bg-border-strong size-[7px]" />
        {{ $t('links.statistics.countries.none') }}
      </li>
      <li
        v-for="step in legend"
        :key="step.label"
        class="inline-flex items-center gap-1.5 tabular-nums"
      >
        <span
          aria-hidden="true"
          class="bg-signal size-[7px]"
          :style="{ opacity: step.opacity }"
        />
        {{ step.label }}
      </li>
    </ul>

    <div
      v-if="tip"
      role="tooltip"
      class="bg-popover text-popover-foreground border-border-strong shadow-popover type-chip pointer-events-none absolute z-3 border px-[9px] py-1.5 whitespace-nowrap"
      :style="tipStyle"
    >
      {{ tip }}
    </div>
  </div>
</template>
