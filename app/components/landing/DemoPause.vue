<script lang="ts" setup>
import PauseIcon from '~icons/pixelarticons/pause';
import PlayIcon from '~icons/pixelarticons/play';

// a landing demo's Pause / Play: any demo that loops for more than 5 seconds
// has one
defineProps<{
  paused: boolean;
  // under reduced motion nothing plays, so there is nothing to pause
  motionReduced: boolean;
}>();

defineEmits<{ toggle: [] }>();
</script>

<template>
  <!-- its label says what it will do, so it carries no pressed state.
  The class hides it under reduced motion before the client mounts -->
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
