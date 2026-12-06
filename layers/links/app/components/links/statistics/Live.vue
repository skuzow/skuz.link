<script lang="ts" setup>
defineProps<{
  paused: boolean;
  refreshes: number;
}>();
</script>

<template>
  <span class="ml-auto inline-flex items-center gap-2">
    <!-- why: a CSS animation plays once per element, so each refresh keys a new LED to blink again -->
    <span
      :key="refreshes"
      aria-hidden="true"
      :class="[
        'led',
        paused ? 'text-border-strong shadow-none!' : 'text-signal',
        refreshes > 0 && 'animate-led-tick'
      ]"
    />
    <span class="type-chip text-muted-foreground whitespace-nowrap">
      {{
        paused
          ? $t('links.statistics.live.paused')
          : $t('links.statistics.live.on')
      }}
    </span>
  </span>
</template>
