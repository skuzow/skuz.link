<script lang="ts" setup>
// the app's Button as a picture: a span, so it never takes focus
defineProps<{ pressed?: boolean }>();
</script>

<template>
  <!-- pressed like a key: it drops 3px and its lower edge collapses -->
  <UiButton as="span" :class="pressed && 'translate-y-[3px] border-b pb-0'">
    <slot />
  </UiButton>
</template>
