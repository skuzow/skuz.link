<script lang="ts" setup>
interface Props {
  label: string;
}

const { label } = defineProps<Props>();

// why: the Tooltip's root renders no element, so attributes go to the Button by hand
defineOptions({ inheritAttrs: false });
</script>

<template>
  <UiTooltip ignore-non-keyboard-focus>
    <UiTooltipTrigger as-child>
      <UiButton variant="ghost" size="icon" :aria-label="label" v-bind="$attrs">
        <slot />
      </UiButton>
    </UiTooltipTrigger>
    <UiTooltipContent side="bottom">{{ label }}</UiTooltipContent>
  </UiTooltip>
</template>
