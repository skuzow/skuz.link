import { readFile } from 'node:fs/promises';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canonicalLinks,
  hreflangLinks,
  iconLinks,
  jsonLdBlocks,
  namedContents,
  ogContents
} from '@/testing/head';
import { icoImageSizes, pngSize, publicFile } from '@/testing/iconFiles';
import App from './app.vue';

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

beforeEach(() => {
  // better-auth calls fetch on an absolute URL, which registerEndpoint misses
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({})
  );
});

afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });
};

// each public page as its English and its Spanish address
const pages = [
  ['/', '/es'],
  ['/login', '/es/login'],
  ['/legal-notice', '/es/aviso-legal'],
  ['/privacy', '/es/privacidad'],
  ['/terms', '/es/terminos']
] as const;

const addresses = pages.flatMap(([en, es]) => [
  { path: en, en, es, locale: 'en_US', alternate: 'es_ES' },
  { path: es, en, es, locale: 'es_ES', alternate: 'en_US' }
]);

describe('page head', () => {
  describe.each(addresses)(
    'at $path',
    ({ path, en, es, locale, alternate }) => {
      it('names its one canonical address on https://skuz.link', async () => {
        await mountApp(path);

        await vi.waitFor(() => {
          expect(canonicalLinks()).toEqual([`https://skuz.link${path}`]);
          expect(ogContents('og:url')).toEqual([`https://skuz.link${path}`]);
        });
      });

      it('names the site "skuz.link" on share cards', async () => {
        await mountApp(path);

        await vi.waitFor(() =>
          expect(ogContents('og:site_name')).toEqual(['skuz.link'])
        );
      });

      it('shows the share card image from https://skuz.link', async () => {
        await mountApp(path);

        const image = 'https://skuz.link/images/website.png';
        await vi.waitFor(() => {
          expect(ogContents('og:image')).toEqual([image]);
          expect(namedContents('twitter:image')).toEqual([image]);
        });
      });

      it('lists its English, Spanish and default addresses once each', async () => {
        await mountApp(path);

        await vi.waitFor(() =>
          expect(hreflangLinks()).toEqual(
            expect.arrayContaining([
              ['en', `https://skuz.link${en}`],
              ['es', `https://skuz.link${es}`],
              ['x-default', `https://skuz.link${en}`]
            ])
          )
        );
        expect(hreflangLinks()).toHaveLength(3);
      });

      it('names the 32px ICO, the SVG and the Apple touch icon as its icons', async () => {
        await mountApp(path);

        await vi.waitFor(() =>
          expect(iconLinks()).toEqual([
            {
              rel: 'icon',
              href: '/favicon.ico',
              type: null,
              sizes: '32x32'
            },
            {
              rel: 'icon',
              href: '/favicon.svg',
              type: 'image/svg+xml',
              sizes: null
            },
            {
              rel: 'apple-touch-icon',
              href: '/apple-touch-icon.png',
              type: null,
              sizes: null
            }
          ])
        );
      });

      it('names its language and the other one for share cards', async () => {
        await mountApp(path);

        await vi.waitFor(() => {
          expect(ogContents('og:locale')).toEqual([locale]);
          expect(ogContents('og:locale:alternate')).toEqual([alternate]);
        });
      });
    }
  );
});

// each icon file the head links, and what its header must hold
const iconFiles = [
  [
    '/favicon.ico',
    'an ICO with a 16px and a 32px image',
    async (file: string) =>
      expect(await icoImageSizes(file)).toEqual([
        { width: 16, height: 16 },
        { width: 32, height: 32 }
      ])
  ],
  [
    '/apple-touch-icon.png',
    'a 180px PNG',
    async (file: string) =>
      expect(await pngSize(file)).toEqual({ width: 180, height: 180 })
  ],
  [
    '/favicon.svg',
    'an SVG image',
    async (file: string) =>
      expect(await readFile(file, 'utf8')).toMatch(
        /^<svg\s[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/
      )
  ]
] as const;

describe('icon files', () => {
  it.each(iconFiles)('serves %s as %s', async (href, _, check) => {
    await check(publicFile(href));
  });
});

// each public page's title in its English and its Spanish address
const titles = [
  ['/', 'skuz.link - URL shortener'],
  ['/es', 'skuz.link - Acortador de URLs'],
  ['/login', 'Login - skuz.link'],
  ['/es/login', 'Iniciar sesión - skuz.link'],
  ['/legal-notice', 'Legal notice - skuz.link'],
  ['/es/aviso-legal', 'Aviso legal - skuz.link'],
  ['/privacy', 'Privacy policy - skuz.link'],
  ['/es/privacidad', 'Política de privacidad - skuz.link'],
  ['/terms', 'Terms of use - skuz.link'],
  ['/es/terminos', 'Términos de uso - skuz.link']
] as const;

describe('page title', () => {
  it.each(titles)('at %s reads "%s"', async (path, title) => {
    await mountApp(path);

    await vi.waitFor(() => {
      expect(document.title).toBe(title);
      expect(ogContents('og:title')).toEqual([title]);
      expect(namedContents('twitter:title')).toEqual([title]);
    });
  });
});

describe('landing', () => {
  const landings = [
    {
      path: '/',
      subline:
        'Simple, fast, and reliable URL shortener. Take control of every link you share.'
    },
    {
      path: '/es',
      subline:
        'Acortador de URLs simple, rápido y fiable. Toma el control de cada enlace que compartes.'
    }
  ];

  describe.each(landings)('at $path', ({ path, subline }) => {
    it("describes itself with the Hero's subline", async () => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(namedContents('description')).toEqual([subline]);
        expect(ogContents('og:description')).toEqual([subline]);
        expect(namedContents('twitter:description')).toEqual([subline]);
      });
    });

    it('tells search engines the site is named skuz.link', async () => {
      await mountApp(path);

      await vi.waitFor(() =>
        expect(jsonLdBlocks()).toEqual([
          {
            src: null,
            data: {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'skuz.link',
              url: 'https://skuz.link/'
            }
          }
        ])
      );
    });
  });

  it('is the only page with the WebSite block', async () => {
    await mountApp('/login');

    await vi.waitFor(() => expect(document.title).toBe('Login - skuz.link'));
    expect(jsonLdBlocks()).toEqual([]);
  });
});
