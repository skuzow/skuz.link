import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, vi } from 'vitest';
import App from '@/app.vue';

/**
 * Mounts the whole app at a landing route, the way a newcomer meets the page.
 * better-auth's fetch is stubbed, and each test unmounts and signs out.
 */
export const setupLandingPage = () => {
  let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

  beforeEach(() => {
    // better-auth calls fetch on an absolute URL, which registerEndpoint misses
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({})
    );
  });

  afterEach(() => {
    // unmount before clearing the body, or Vue patches the cleared body
    mounted?.unmount();
    mounted = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // back to the browser's own value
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

/** Hides or shows the browser tab, as the browser does. */
export const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state
  });
  document.dispatchEvent(new Event('visibilitychange'));
};

/**
 * Stands in for the reader's reduced motion setting, on unless told otherwise.
 * `set` changes it while the page is open, as the system setting does. Every
 * other media query keeps happy-dom's answer.
 */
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

/** The element that names a region through aria-labelledby. */
export const regionName = (region: Element) =>
  document.getElementById(region.getAttribute('aria-labelledby') ?? '');

/** A section of the page, found by the text its heading starts with. */
export const regionByHeading = (text: string) => {
  const region = [
    ...document.body.querySelectorAll('section[aria-labelledby]')
  ].find((section) =>
    regionName(section)?.textContent?.trim().startsWith(text)
  );
  if (!region) throw new Error(`Missing region ${text}`);

  return region;
};
