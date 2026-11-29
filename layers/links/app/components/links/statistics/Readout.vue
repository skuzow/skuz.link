<script lang="ts" setup>
import type {
  ClickRange,
  LinkStatistics
} from '#layers/links/shared/domain/click.type';
import type { HTMLAttributes } from 'vue';
import { cn } from '#layers/base/app/lib/utils';

const props = defineProps<{
  // missing on a first load, until the figures land
  statistics?: LinkStatistics;
  range: ClickRange;
  loading: boolean;
  // two by two at every width, as in a panel too narrow for four across
  square?: boolean;
  class?: HTMLAttributes['class'];
}>();

const { t, n } = useI18n();

const isBusy = computed(() => props.loading || !props.statistics);

// each key is real while its value loads, so the first already names the
// range
const figures = computed(() => {
  const statistics = props.statistics;

  return [
    {
      key: t('links.statistics.figures.rangeClicks', {
        range: t(`links.statistics.range.${props.range}`)
      }),
      value: statistics && n(statistics.rangeClicks)
    },
    {
      key: t('links.statistics.figures.lifetimeClicks'),
      value: statistics && n(statistics.clickCount)
    },
    {
      key: t('links.statistics.figures.countries'),
      value: statistics && n(statistics.countries)
    },
    {
      key: t('links.statistics.figures.topReferrer'),
      value: statistics && (statistics.topReferrer ?? '—'),
      isNone: !!statistics && !statistics.topReferrer
    }
  ];
});
</script>

<template>
  <!-- two by two below md, split by hairlines -->
  <dl
    :aria-busy="isBusy"
    :class="
      cn('grid grid-cols-2 border-t', !square && 'md:grid-cols-4', props.class)
    "
  >
    <div
      v-for="figure in figures"
      :key="figure.key"
      :class="[
        'flex min-w-0 flex-col gap-2.5 p-4 even:border-l nth-[n+3]:border-t',
        !square && 'md:px-5 md:not-first:border-l md:nth-[n+3]:border-t-0'
      ]"
    >
      <dt class="type-chip text-faint-foreground truncate">
        {{ figure.key }}
      </dt>
      <dd
        :class="[
          'truncate font-mono text-xl/6 font-medium tabular-nums',
          figure.isNone ? 'text-faint-foreground' : 'text-foreground'
        ]"
        :title="isBusy ? undefined : figure.value"
      >
        <UiSkeleton v-if="isBusy" class="h-6 w-16" />
        <template v-else>{{ figure.value }}</template>
      </dd>
    </div>
  </dl>
</template>
