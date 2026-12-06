<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from 'cn';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();

const chamferLinesAboveAddon =
  'after:chamfer-lines after:pointer-events-none after:absolute after:-inset-px';

const focusRingOnInput =
  'has-[input:focus-visible]:outline-ring has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:[clip-path:none] has-[input:focus-visible]:after:hidden';

const destructiveEdgeOnInvalidInput =
  'has-[input[aria-invalid=true]]:[--cut-edge:var(--destructive)]';
</script>

<template>
  <div
    data-slot="input-group"
    role="group"
    :class="
      cn(
        'chamfer h-control-md relative flex w-full min-w-0 items-stretch border border-(--cut-edge) [--cut-edge:var(--input)]',
        chamferLinesAboveAddon,
        focusRingOnInput,
        destructiveEdgeOnInvalidInput,
        props.class
      )
    "
  >
    <slot />
  </div>
</template>
