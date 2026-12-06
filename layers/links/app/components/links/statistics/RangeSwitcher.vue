<script lang="ts" setup>
import type { ClickRange } from '#layers/links/shared/domain/click.type';
import { CLICK_RANGES } from '#layers/links/shared/domain/click.constant';

const { compact = false } = defineProps<{
  compact?: boolean;
}>();

const range = defineModel<ClickRange>({ required: true });

const { t } = useI18n();

// why: voice control users say the label they see, so the name starts with the short label a phone shows
const accessibleName = (option: ClickRange) => {
  const short = t(`links.statistics.range.short.${option}`);
  const full = t(`links.statistics.range.${option}`);

  return short === full ? full : `${short}, ${full}`;
};
</script>

<template>
  <div
    role="group"
    :aria-label="$t('links.statistics.range.label')"
    :class="['w-full', compact ? 'sm:w-auto' : 'md:w-auto']"
  >
    <ul
      :class="[
        'grid w-full grid-cols-4 border',
        compact
          ? 'sm:inline-grid sm:w-auto sm:grid-cols-[repeat(4,auto)]'
          : 'md:inline-grid md:w-auto md:grid-cols-[repeat(4,auto)]'
      ]"
    >
      <li
        v-for="option in CLICK_RANGES"
        :key="option"
        class="flex not-first:border-l"
      >
        <button
          type="button"
          :aria-label="accessibleName(option)"
          :aria-pressed="option === range"
          :class="[
            'type-chip focus-visible:outline-ring flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 px-3 whitespace-nowrap transition-colors duration-120 focus-visible:relative focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-offset-2',
            compact ? 'sm:min-h-9' : 'md:min-h-10 md:px-4',
            option === range
              ? 'bg-card text-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          ]"
          @click="range = option"
        >
          <span
            aria-hidden="true"
            :class="[
              'led',
              option === range
                ? 'text-signal'
                : 'text-border-strong shadow-none!'
            ]"
          />
          <span class="max-sm:hidden">
            {{ $t(`links.statistics.range.${option}`) }}
          </span>
          <span class="sm:hidden">
            {{ $t(`links.statistics.range.short.${option}`) }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
