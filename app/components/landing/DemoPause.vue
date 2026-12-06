<script lang="ts" setup>
import PauseIcon from '~icons/pixelarticons/pause';
import PlayIcon from '~icons/pixelarticons/play';

defineProps<{
  paused: boolean;
  motionReduced: boolean;
}>();

defineEmits<{ toggle: [] }>();
</script>

<template>
  <UiButton
    v-if="!motionReduced"
    variant="ghost"
    size="sm"
    class="motion-reduce:hidden"
    @click="$emit('toggle')"
  >
    <PlayIcon v-if="paused" />
    <PauseIcon v-else />
    {{ paused ? $t('landing.tour.play') : $t('landing.tour.pause') }}
  </UiButton>
</template>
