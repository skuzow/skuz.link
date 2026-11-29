import { useDocumentVisibility, useIntervalFn, useMounted } from '@vueuse/core';
import type { MaybeRefOrGetter } from 'vue';

import { STATISTICS_REFRESH_MS } from '#layers/links/app/constants/links.constant';

// calls refresh every 30 seconds while the tab shows, and at once when it
// shows again; nothing runs while it's hidden. It starts only once isReady,
// when there are figures and Clicks to refresh, and the first call comes 30
// seconds after that. Call it where the component's scope is active, so the
// interval stops with the component
export const useLiveRefresh = (
  refresh: () => Promise<void>,
  isReady: MaybeRefOrGetter<boolean>
) => {
  const visibility = useDocumentVisibility();
  // the server can't tell, so the page reads Live until it mounts and
  // hydration holds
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

    // shown again, after a while with nothing refreshed
    if (could && wasPaused) void refresh();
    resume();
  });

  return { isPaused };
};
