import type { MaybeElementRef } from '@vueuse/core';
import type { MaybeRefOrGetter } from 'vue';
import {
  useDocumentVisibility,
  useIntersectionObserver,
  useMounted,
  usePreferredReducedMotion
} from '@vueuse/core';

export const useLandingDemo = (
  target: MaybeElementRef,
  isPaused: MaybeRefOrGetter<boolean>
) => {
  const isMounted = useMounted();
  const visibility = useDocumentVisibility();
  const reducedMotion = usePreferredReducedMotion();
  const isOnScreen = shallowRef(false);

  useIntersectionObserver(target, (entries) => {
    isOnScreen.value = entries.at(-1)?.isIntersecting ?? false;
  });

  // why: motion counts as reduced only once mounted, so the first client render matches the server's
  const isMotionReduced = computed(
    () => isMounted.value && reducedMotion.value === 'reduce'
  );

  const mayRun = computed(
    () =>
      isOnScreen.value &&
      visibility.value === 'visible' &&
      !isMotionReduced.value &&
      !toValue(isPaused)
  );

  return { mayRun, isMotionReduced };
};
