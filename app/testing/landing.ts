import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, vi } from 'vitest';
import App from '@/app.vue';
import { stubBetterAuthFetch } from '@/testing/betterAuthFetch';

export const setupLandingPage = () => {
  let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

  beforeEach(() => {
    stubBetterAuthFetch();
  });

  afterEach(() => {
    // why: unmount before clearing the body, or Vue patches the cleared body
    mounted?.unmount();
    mounted = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'visibilityState');
    document.body.innerHTML = '';
    useState('auth:session').value = null;
    useState('auth:user').value = null;
  });

  const mountLanding = async (route = '/') => {
    mounted = await mountSuspended(App, { route, attachTo: document.body });

    return mounted;
  };

  return { mountLanding };
};

export const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state
  });
  document.dispatchEvent(new Event('visibilitychange'));
};

export const stubReducedMotion = (reduce = true) => {
  const matchMedia = window.matchMedia.bind(window);
  const query = '(prefers-reduced-motion: reduce)';
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const list = {
    matches: reduce,
    media: query,
    onchange: null,
    addEventListener: (
      _: string,
      listener: (event: { matches: boolean }) => void
    ) => listeners.add(listener),
    removeEventListener: (
      _: string,
      listener: (event: { matches: boolean }) => void
    ) => listeners.delete(listener),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false
  };

  vi.stubGlobal('matchMedia', (media: string) =>
    media === query ? list : matchMedia(media)
  );

  return {
    set: (matches: boolean) => {
      list.matches = matches;
      for (const listener of listeners) listener({ matches });
    }
  };
};

export const regionName = (region: Element) =>
  document.getElementById(region.getAttribute('aria-labelledby') ?? '');

export const regionByHeading = (text: string) => {
  const region = [
    ...document.body.querySelectorAll('section[aria-labelledby]')
  ].find((section) =>
    regionName(section)?.textContent?.trim().startsWith(text)
  );
  if (!region) throw new Error(`Missing region ${text}`);

  return region;
};
