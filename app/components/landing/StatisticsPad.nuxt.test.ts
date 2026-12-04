import { DOMWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupFakeIntersectionObserver } from '@/testing/intersectionObserver';
import {
  regionByHeading,
  setupLandingPage,
  setVisibility,
  stubReducedMotion
} from '@/testing/landing';

const { mountLanding } = setupLandingPage();
const viewport = setupFakeIntersectionObserver();

const LOCALES = {
  en: {
    route: '/',
    headline: ['Every Click, on the map.', 'Every referrer, by name.'],
    subline:
      "Open a Link's statistics to see where its Clicks came from, what sent them and which browsers opened them.",
    bullets: [
      'Four ranges. 24 hours, 7 days, 30 days and 12 months.',
      "Live while it's open. The page checks for new Clicks every 30 seconds.",
      'Bots stay out. Link previews count as Clicks, and Show bots brings them back.'
    ]
  },
  es: {
    route: '/es',
    headline: ['Cada clic, en el mapa.', 'Cada referente, por su nombre.'],
    subline:
      'Abre las estadísticas de un link para ver de dónde llegaron sus clics, qué los envió y con qué navegadores se abrieron.',
    bullets: [
      'Cuatro rangos. 24 horas, 7 días, 30 días y 12 meses.',
      'En directo mientras está abierta. La página busca clics nuevos cada 30 segundos.',
      'Los bots se quedan fuera. Las vistas previas de enlaces cuentan como clics, y Mostrar bots los recupera.'
    ]
  }
} as const;

type Locale = keyof typeof LOCALES;

let mountedLocale: Locale = 'en';

const mountStatistics = async (locale: Locale = 'en') => {
  mountedLocale = locale;
  await mountLanding(LOCALES[locale].route);
};

const statisticsRow = () => regionByHeading(LOCALES[mountedLocale].headline[0]);

// the readout, as a screen reader pairs its keys and values
const figures = () =>
  Object.fromEntries(
    [...statisticsRow().querySelectorAll('dl > div')].map((figure) => [
      text(figure.querySelector('dt')),
      text(figure.querySelector('dd'))
    ])
  );

const rangeButton = (name: string) => {
  const button = statisticsRow().querySelector(`button[aria-label="${name}"]`);
  if (!button) throw new Error(`Missing range ${name}`);

  return button;
};

const click = (element: Element) => new DOMWrapper(element).trigger('click');

const text = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

describe('Statistics row', () => {
  it.each(['en', 'es'] as const)(
    'tells what Statistics show, in %s',
    async (locale) => {
      const { headline, subline, bullets } = LOCALES[locale];
      await mountStatistics(locale);

      const heading = statisticsRow().querySelector('h2');
      expect(heading?.textContent).toContain(headline[0]);
      expect(heading?.textContent).toContain(headline[1]);
      expect(text(statisticsRow().querySelector('p'))).toBe(subline);
      expect(
        [...statisticsRow().querySelectorAll('li b')].map((lead) =>
          text(lead.parentElement)
        )
      ).toEqual(bullets);
    }
  );
});

describe('Statistics panel ranges', () => {
  it('shows 30 days to start, with github in its Short URL', async () => {
    await mountStatistics();

    expect(statisticsRow().textContent).toContain('skuz.link/github');
    expect(rangeButton('30d, 30 days').getAttribute('aria-pressed')).toBe(
      'true'
    );
    expect(figures()).toEqual({
      'Clicks · 30 days': '412',
      'Lifetime Clicks': '1,204',
      Countries: '20',
      'Top referrer': 'github.com'
    });
  });

  it.each([
    ['24h', '24h', '14', '7', 'linkedin.com'],
    ['7d, 7 days', '7 days', '96', '19', 'github.com'],
    ['12m, 12 months', '12 months', '1,018', '20', 'github.com']
  ])(
    'switches to %s: %s, %s Clicks from %s countries, %s on top',
    async (name, range, clicks, countries, topReferrer) => {
      await mountStatistics();

      await click(rangeButton(name));

      expect(rangeButton(name).getAttribute('aria-pressed')).toBe('true');
      expect(rangeButton('30d, 30 days').getAttribute('aria-pressed')).toBe(
        'false'
      );
      expect(figures()).toEqual({
        [`Clicks · ${range}`]: clicks,
        'Lifetime Clicks': '1,204',
        Countries: countries,
        'Top referrer': topReferrer
      });
    }
  );

  it('formats the figures for Spanish at /es', async () => {
    await mountStatistics('es');

    expect(figures()).toEqual({
      'Clics · 30 días': '412',
      'Clics totales': '1204',
      Países: '20',
      'Referente principal': 'github.com'
    });

    await click(rangeButton('12 m, 12 meses'));

    // Spanish groups thousands only from five digits
    expect(figures()).toEqual({
      'Clics · 12 meses': '1018',
      'Clics totales': '1204',
      Países: '20',
      'Referente principal': 'github.com'
    });
  });
});

// fakes the panel's clock
const setupStatisticsClock = () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });
};

const advance = async (ms: number) => {
  vi.advanceTimersByTime(ms);
  await nextTick();
};

const scrollToStatistics = async () => {
  viewport.scrollIntoView(statisticsRow());
  await nextTick();
};

const rangeClicks = () => figures()['Clicks · 30 days'];

const lifetimeClicks = () => figures()['Lifetime Clicks'];

describe('Statistics panel Clicks', () => {
  setupStatisticsClock();

  it('brings in a sample Click every 3 seconds on screen, to the range and Lifetime Clicks', async () => {
    await mountStatistics();
    await scrollToStatistics();

    await advance(2999);
    expect(rangeClicks()).toBe('412');

    await advance(1);
    expect(rangeClicks()).toBe('413');
    expect(lifetimeClicks()).toBe('1,205');

    await advance(3000);
    expect(rangeClicks()).toBe('414');
    expect(lifetimeClicks()).toBe('1,206');
  });

  it('keeps the Clicks that arrived when the range changes', async () => {
    await mountStatistics();
    await scrollToStatistics();
    await advance(3000);

    await click(rangeButton('12m, 12 months'));

    expect(figures()['Clicks · 12 months']).toBe('1,019');
    expect(lifetimeClicks()).toBe('1,205');
  });

  it('brings in nothing off screen or while the browser tab is hidden', async () => {
    await mountStatistics();

    await advance(9000);
    expect(rangeClicks()).toBe('412');

    await scrollToStatistics();
    setVisibility('hidden');
    await nextTick();
    await advance(9000);
    expect(rangeClicks()).toBe('412');

    setVisibility('visible');
    await nextTick();
    await advance(3000);
    expect(rangeClicks()).toBe('413');
  });
});

// the panel's one Button outside the range switcher
const pauseButton = () =>
  [...statisticsRow().querySelectorAll('button')].find(
    (button) => !button.closest('[role="group"]')
  );

// the panel's strip, which holds Live and Pause
const strip = () => text(pauseButton()?.parentElement);

describe('Statistics panel Pause', () => {
  setupStatisticsClock();

  it.each([
    ['en', 'Live', 'Paused', 'Pause', 'Play'],
    ['es', 'En directo', 'En pausa', 'Pausar', 'Reproducir']
  ] as const)(
    'stops the Clicks on Pause and reads Paused, then Play starts them again, in %s',
    async (locale, live, paused, pause, play) => {
      await mountStatistics(locale);
      await scrollToStatistics();
      const firstFigure = () =>
        text(statisticsRow().querySelector('dl > div > dd'));

      expect(strip()).toContain(live);
      expect(text(pauseButton())).toBe(pause);

      await click(pauseButton()!);
      expect(text(pauseButton())).toBe(play);
      // its label says what it will do, so it has no pressed state
      expect(pauseButton()?.hasAttribute('aria-pressed')).toBe(false);
      expect(strip()).toContain(paused);
      expect(strip()).not.toContain(live);

      await advance(9000);
      expect(firstFigure()).toBe('412');

      await click(pauseButton()!);
      expect(text(pauseButton())).toBe(pause);
      expect(strip()).not.toContain(paused);
      await advance(3000);
      expect(firstFigure()).toBe('413');
    }
  );
});

describe('Statistics panel under reduced motion', () => {
  setupStatisticsClock();

  it('offers no Pause, and no Click arrives on screen', async () => {
    stubReducedMotion();
    await mountStatistics();
    await scrollToStatistics();

    expect(pauseButton()).toBeUndefined();
    await advance(9000);
    expect(rangeClicks()).toBe('412');
    expect(lifetimeClicks()).toBe('1,204');
  });
});

describe('Statistics panel map', () => {
  it('is a plain picture of the sample Clicks, with nothing to hover or pick', async () => {
    await mountStatistics();

    const map = statisticsRow().querySelector('svg[role="img"]');
    expect(map?.getAttribute('aria-label')).toBe(
      'Sample map of Clicks by country'
    );
    expect(map?.querySelector('[data-country="ES"]')).toHaveProperty(
      'dataset.step',
      '4'
    );
    expect(
      statisticsRow().querySelectorAll('svg [tabindex], svg a, svg title')
    ).toHaveLength(0);
  });
});
