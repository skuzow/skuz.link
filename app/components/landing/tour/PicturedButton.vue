<script lang="ts" setup>
defineProps<{ pressed?: boolean }>();
</script>

<template>
  <UiButton as="span" :class="pressed && 'translate-y-[3px] border-b pb-0'">
    <slot />
  </UiButton>
</template>
