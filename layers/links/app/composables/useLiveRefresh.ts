import { useDocumentVisibility, useIntervalFn, useMounted } from '@vueuse/core';
import type { MaybeRefOrGetter } from 'vue';

import { STATISTICS_REFRESH_MS } from '#layers/links/app/constants/links.constant';

export const useLiveRefresh = (
  refresh: () => Promise<void>,
  isReady: MaybeRefOrGetter<boolean>
) => {
  const visibility = useDocumentVisibility();
  // why: the server cannot see the tab's visibility, so the page reads Live until it mounts or hydration would mismatch
  const isMounted = useMounted();
  const isPaused = computed(
    () => isMounted.value && visibility.value === 'hidden'
  );
  const canRefresh = computed(() => isMounted.value && toValue(isReady));

  const { pause, resume } = useIntervalFn(refresh, STATISTICS_REFRESH_MS, {
    immediate: false
  });

  watch([canRefresh, isPaused], ([can, paused], [could, wasPaused]) => {
    if (!can || paused) return pause();

    const isShownAgain = could && wasPaused;
    if (isShownAgain) void refresh();
    resume();
  });

  return { isPaused };
};
