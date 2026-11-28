import { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import {
  regionByHeading,
  regionName,
  setupLandingPage
} from '@/testing/landing';

const { mountLanding } = setupLandingPage();

const LOCALES = {
  en: {
    route: '/',
    headline: ['Create it, share it,', 'watch it work.'],
    subline:
      "One Link from the first keystroke to its first Clicks. The screens are the app's own. The data is a sample.",
    tablist: 'Demo steps',
    tabs: ['Create', 'Share', 'Watch']
  },
  es: {
    route: '/es',
    headline: ['Créalo, compártelo,', 'míralo funcionar.'],
    subline:
      'Un link desde la primera tecla hasta sus primeros clics. Las pantallas son las de la app. Los datos son de ejemplo.',
    tablist: 'Pasos de la demo',
    tabs: ['Crear', 'Compartir', 'Observar']
  }
} as const;

const tabs = () => [...tour().querySelectorAll('[role="tab"]')];

const selectedTab = () => tour().querySelector('[aria-selected="true"]');

const tabNames = (elements: Element[]) =>
  elements.map((element) => element.textContent?.trim());

const panels = () => [...tour().querySelectorAll('[role="tabpanel"]')];

const panel = (index: number) => panels()[index]!;

// what a screen reader reads, piece by piece
const texts = (element: Element) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const pieces: string[] = [];
  while (walker.nextNode()) {
    // ICU puts a narrow no-break space before PM
    const text = walker.currentNode.textContent?.replace(/\s+/g, ' ').trim();
    if (text) pieces.push(text);
  }

  return pieces;
};

const press = (element: Element, key: string) =>
  new DOMWrapper(element).trigger('keydown', { key });

type Locale = keyof typeof LOCALES;

let mountedLocale: Locale = 'en';

const mountTour = async (locale: Locale = 'en') => {
  mountedLocale = locale;
  await mountLanding(LOCALES[locale].route);
};

const tour = () => regionByHeading(LOCALES[mountedLocale].headline[0]!);

describe('LandingTour heading', () => {
  it.each(['en', 'es'] as const)(
    'is a region named by a two-line h2, over its subline, in %s',
    async (locale) => {
      const { headline, subline } = LOCALES[locale];
      await mountTour(locale);

      const name = regionName(tour());
      expect(name?.tagName).toBe('H2');
      expect(name?.querySelector('br')).not.toBeNull();
      expect(name?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
        headline.join(' ')
      );
      expect(tour().querySelector('p')?.textContent?.trim()).toBe(subline);
    }
  );
});

describe('LandingTour tabs', () => {
  it.each(['en', 'es'] as const)(
    'offers the three steps in a named tablist, Create first, in %s',
    async (locale) => {
      const { tablist, tabs: names } = LOCALES[locale];
      await mountTour(locale);

      const list = tour().querySelector('[role="tablist"]');
      expect(list?.getAttribute('aria-label')).toBe(tablist);
      expect(
        tabNames([...(list?.querySelectorAll('[role="tab"]') ?? [])])
      ).toEqual(names);
    }
  );

  it.each(['en', 'es'] as const)(
    'selects Create, and keeps only the selected tab in the Tab order, in %s',
    async (locale) => {
      await mountTour(locale);

      expect(tabNames([selectedTab()!])).toEqual([LOCALES[locale].tabs[0]]);
      expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual([
        '0',
        '-1',
        '-1'
      ]);
    }
  );

  it.each(['en', 'es'] as const)(
    'moves focus and selection with the arrow keys, wrapping at the ends, in %s',
    async (locale) => {
      await mountTour(locale);
      const [create, share, watch] = LOCALES[locale].tabs;
      const steps: [key: string, selected: string][] = [
        ['ArrowRight', share],
        ['ArrowRight', watch],
        ['ArrowRight', create],
        ['ArrowLeft', watch],
        ['ArrowLeft', share]
      ];
      (tabs()[0] as HTMLElement).focus();

      for (const [key, name] of steps) {
        await press(document.activeElement!, key);

        expect(tabNames([selectedTab()!])).toEqual([name]);
        expect(document.activeElement).toBe(selectedTab());
        expect(
          tabs().filter((tab) => tab.getAttribute('tabindex') === '0')
        ).toEqual([selectedTab()]);
      }
    }
  );

  it.each(['en', 'es'] as const)(
    'selects a tab on click in %s',
    async (locale) => {
      await mountTour(locale);

      await new DOMWrapper(tabs()[2]!).trigger('click');

      expect(tabNames([selectedTab()!])).toEqual([LOCALES[locale].tabs[2]]);
    }
  );
});

describe('LandingTour panels', () => {
  it('names each panel by its tab, and shows only the selected one', async () => {
    await mountTour();

    expect(tabNames(panels().map((element) => regionName(element)!))).toEqual([
      'Create',
      'Share',
      'Watch'
    ]);
    expect(tabs().map((tab) => tab.getAttribute('aria-controls'))).toEqual(
      panels().map(({ id }) => id)
    );
    expect(panels().map((element) => element.hasAttribute('hidden'))).toEqual([
      false,
      true,
      true
    ]);

    await new DOMWrapper(tabs()[1]!).trigger('click');

    expect(panels().map((element) => element.hasAttribute('hidden'))).toEqual([
      true,
      false,
      true
    ]);
  });
});

describe('LandingTour Create', () => {
  it.each([
    [
      'en',
      [
        'Create link',
        'Choose a slug and the URL to redirect to.',
        'Slug',
        '/',
        'repo',
        'Redirect URL',
        'https://github.com/skuzow/skuz.link',
        'Cancel',
        'Create link',
        'skuz.link/',
        'repo',
        'The Slug mark draws itself from the Slug as you type.'
      ]
    ],
    [
      'es',
      [
        'Crear link',
        'Indica el slug y la URL a la que redirigir.',
        'Slug',
        '/',
        'repo',
        'URL de redirección',
        'https://github.com/skuzow/skuz.link',
        'Cancelar',
        'Crear link',
        'skuz.link/',
        'repo',
        'La marca del slug se dibuja a partir del slug mientras escribes.'
      ]
    ]
  ] as const)(
    'pictures the filled Create link Dialog beside the Slug mark in %s',
    async (locale, pieces) => {
      await mountTour(locale);

      expect(texts(panel(0))).toEqual(pieces);
      expect(
        panel(0).querySelectorAll('svg[aria-hidden="true"] rect').length
      ).toBeGreaterThan(0);
    }
  );
});

describe('LandingTour Share', () => {
  it.each([
    [
      'en',
      [
        'Link',
        '/repo',
        'https://github.com/skuzow/skuz.link',
        'Clicks',
        '1',
        'Created',
        'Nov 28, 2026',
        'skuz.link/',
        'repo',
        'Copy',
        'github.com/skuzow/skuz.link',
        'Redirected'
      ]
    ],
    [
      'es',
      [
        'Link',
        '/repo',
        'https://github.com/skuzow/skuz.link',
        'Clics',
        '1',
        'Creado',
        '28 nov 2026',
        'skuz.link/',
        'repo',
        'Copiar',
        'github.com/skuzow/skuz.link',
        'Redirigido'
      ]
    ]
  ] as const)(
    'pictures the Link card with 1 Click and the Visitor redirected, without the toast, in %s',
    async (locale, pieces) => {
      await mountTour(locale);

      expect(texts(panel(1))).toEqual(pieces);
    }
  );
});

describe('LandingTour Watch', () => {
  const readout = () =>
    [...panel(2).querySelectorAll('dl > div')].map((figure) => texts(figure));

  const feed = () => panel(2).querySelector('ul');

  it.each([
    [
      'en',
      [
        ['Clicks · 30 days', '13'],
        ['Lifetime Clicks', '13'],
        ['Countries', '8'],
        ['Top referrer', 'github.com']
      ]
    ],
    [
      'es',
      [
        ['Clics · 30 días', '13'],
        ['Clics totales', '13'],
        ['Países', '8'],
        ['Referente principal', 'github.com']
      ]
    ]
  ] as const)(
    "reads out the 13 sample Clicks with the app's labels in %s",
    async (locale, figures) => {
      await mountTour(locale);

      expect(readout()).toEqual(figures);
    }
  );

  it.each([
    ['en', 'Sample map of Clicks by country'],
    ['es', 'Mapa de ejemplo de clics por país']
  ] as const)('draws the named sample map in %s', async (locale, name) => {
    await mountTour(locale);

    const map = panel(2).querySelector('[role="img"]');
    expect(map?.getAttribute('aria-label')).toBe(name);
    // the eight countries of the 13 Clicks are lit
    expect(map?.querySelectorAll('[data-step]')).toHaveLength(8);
  });

  it.each([
    [
      'en',
      'Latest sample Clicks',
      [
        ['1:35 PM', 'DE', 'Berlin', 'github.com'],
        ['1:35 PM', 'ES', 'Madrid', 'linkedin.com'],
        ['1:34 PM', 'ES', 'Seville', 'linkedin.com'],
        ['1:34 PM', 'US', 'New York', 'github.com'],
        ['1:33 PM', 'AU', 'Sydney', 'Direct'],
        ['1:32 PM', 'GB', 'London', 'Direct']
      ]
    ],
    [
      'es',
      'Últimos clics de ejemplo',
      [
        ['13:35', 'DE', 'Berlin', 'github.com'],
        ['13:35', 'ES', 'Madrid', 'linkedin.com'],
        ['13:34', 'ES', 'Seville', 'linkedin.com'],
        ['13:34', 'US', 'New York', 'github.com'],
        ['13:33', 'AU', 'Sydney', 'Directo'],
        ['13:32', 'GB', 'London', 'Directo']
      ]
    ]
  ] as const)(
    'lists the six newest sample Clicks, newest first, in UTC, in %s',
    async (locale, name, rows) => {
      await mountTour(locale);

      expect(feed()?.getAttribute('aria-label')).toBe(name);
      expect([...(feed()?.children ?? [])].map((row) => texts(row))).toEqual(
        rows
      );
    }
  );
});

describe('LandingTour at rest', () => {
  it.each([
    ['en', 'Sample data'],
    ['es', 'Datos de ejemplo']
  ] as const)('labels its figures as samples in %s', async (locale, label) => {
    await mountTour(locale);

    expect(texts(tour()).at(-1)).toBe(label);
  });

  it('pictures the app without anything to focus, press or type in', async () => {
    await mountTour();

    for (const scene of panels()) {
      expect(
        scene.querySelectorAll(
          'a, button, input, select, textarea, [tabindex], [contenteditable], [role="button"], [role="textbox"]'
        )
      ).toHaveLength(0);
    }
    // the tabs are the Tour's only Buttons
    expect(tour().querySelectorAll('button')).toHaveLength(3);
    expect(tour().querySelectorAll('[role="tab"]')).toHaveLength(3);
  });
});
