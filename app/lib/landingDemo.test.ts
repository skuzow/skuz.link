import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SAMPLE_START,
  sampleClicks,
  sampleDate,
  sampleStatistics,
  sampleTime,
  slugWallAtRest,
  slugWallLit,
  slugWallMatches,
  tickSlugWall,
  tallySampleClicks,
  tourFrame,
  tourProgress
} from './landingDemo';

describe('sampleClicks', () => {
  it('draws the same Clicks from a seed on every run', () => {
    expect(sampleClicks(11, 3)).toEqual([
      {
        id: 1,
        createdAt: new Date('2026-11-28T13:29:29.579Z'),
        country: 'DE',
        city: 'Munich',
        referrer: 'x.com'
      },
      {
        id: 2,
        createdAt: new Date('2026-11-28T13:30:16.117Z'),
        country: 'MX',
        city: 'Mexico City',
        referrer: 'github.com'
      },
      {
        id: 3,
        createdAt: new Date('2026-11-28T13:30:50.503Z'),
        country: 'US',
        city: 'San Francisco',
        referrer: 'linkedin.com'
      }
    ]);
    expect(sampleClicks(11, 13)).toEqual(sampleClicks(11, 13));
  });
});

describe('tallySampleClicks', () => {
  it('counts the Clicks, their countries and the top Referrer', () => {
    expect(tallySampleClicks(sampleClicks(11, 13))).toEqual({
      clicks: 13,
      countries: 8,
      topReferrer: 'github.com',
      countryClicks: [
        { country: 'ES', clicks: 3 },
        { country: 'US', clicks: 3 },
        { country: 'DE', clicks: 2 },
        { country: 'AU', clicks: 1 },
        { country: 'CA', clicks: 1 },
        { country: 'FR', clicks: 1 },
        { country: 'GB', clicks: 1 },
        { country: 'MX', clicks: 1 }
      ]
    });
  });

  it('has no top Referrer when every Click is Direct', () => {
    const direct = sampleClicks(11, 13).map((click) => ({
      ...click,
      referrer: null
    }));

    expect(tallySampleClicks(direct).topReferrer).toBeNull();
  });

  it('breaks a tie by plain code order, as the server does', () => {
    const [click] = sampleClicks(11, 1);
    if (!click) throw new Error('Missing sample Click');
    const tied = [
      { ...click, country: 'es', referrer: 'x.com' },
      { ...click, country: 'US', referrer: 'X.com' }
    ];

    expect(tallySampleClicks(tied)).toMatchObject({
      topReferrer: 'X.com',
      countryClicks: [
        { country: 'US', clicks: 1 },
        { country: 'es', clicks: 1 }
      ]
    });
  });
});

describe('sampleStatistics', () => {
  it.each([
    ['24h', 14, 7, 'linkedin.com'],
    ['7d', 96, 19, 'github.com'],
    ['30d', 412, 20, 'github.com'],
    ['12m', 1018, 20, 'github.com']
  ] as const)(
    'reads out %s as %i Clicks from %i countries, %s on top',
    (range, clicks, countries, topReferrer) => {
      const statistics = sampleStatistics(range, 0);

      expect(statistics).toMatchObject({
        rangeClicks: clicks,
        clickCount: 1204,
        countries,
        topReferrer
      });
      expect(
        statistics.countryClicks.reduce((sum, entry) => sum + entry.clicks, 0)
      ).toBe(clicks);
    }
  );

  it('adds each Click that arrived to the range and to Lifetime Clicks', () => {
    expect(sampleStatistics('30d', 1)).toMatchObject({
      rangeClicks: 413,
      clickCount: 1205,
      countries: 20,
      topReferrer: 'github.com'
    });
    expect(sampleStatistics('7d', 3)).toMatchObject({
      rangeClicks: 99,
      clickCount: 1207
    });
  });
});

describe('tourFrame: Create', () => {
  const create = (time: number) => tourFrame('create', time);

  it('starts with empty fields and the Slug field focused', () => {
    expect(create(0)).toMatchObject({
      slug: '',
      redirectUrl: '',
      focus: 'slug',
      pressed: false
    });
  });

  it('types the Slug one character every 260ms', () => {
    expect(
      [399, 400, 659, 660, 920, 1180].map((time) => create(time).slug)
    ).toEqual(['', 'r', 'r', 're', 'rep', 'repo']);
  });

  it('moves focus to the Redirect URL, then types it one character every 34ms', () => {
    expect(create(1739)).toMatchObject({ focus: 'slug', redirectUrl: '' });
    expect(create(1740)).toMatchObject({
      focus: 'redirectUrl',
      redirectUrl: 'h'
    });
    expect(create(1774).redirectUrl).toBe('ht');
    expect(create(2895).redirectUrl).toBe('https://github.com/skuzow/skuz.lin');
    expect(create(2896).redirectUrl).toBe(
      'https://github.com/skuzow/skuz.link'
    );
  });

  it('presses Create link once both fields are full', () => {
    expect(create(3429).pressed).toBe(false);
    expect(create(3430)).toMatchObject({
      slug: 'repo',
      redirectUrl: 'https://github.com/skuzow/skuz.link',
      pressed: true
    });
    expect(create(3650).pressed).toBe(false);
  });

  it('finishes with both fields full and nothing focused or pressed', () => {
    const finished = {
      slug: 'repo',
      redirectUrl: 'https://github.com/skuzow/skuz.link',
      focus: null,
      pressed: false
    };

    expect(create(7600)).toMatchObject(finished);
    expect(create(60_000)).toEqual(create(7600));
  });
});

describe('tourFrame: Share', () => {
  const share = (time: number) => tourFrame('share', time);

  it('starts on the Short URL with no Clicks', () => {
    expect(share(0)).toEqual({
      pressed: false,
      toast: false,
      address: 'skuz.link/repo',
      opened: false,
      redirected: false,
      clicks: 0
    });
  });

  it('presses Copy, then shows the toast for 1.6s', () => {
    expect(share(699)).toMatchObject({ pressed: false, toast: false });
    expect(share(700)).toMatchObject({ pressed: true, toast: true });
    expect(share(920)).toMatchObject({ pressed: false, toast: true });
    expect(share(2299).toast).toBe(true);
    expect(share(2300).toast).toBe(false);
  });

  it('opens the Short URL, then redirects and counts the Click', () => {
    expect(share(2899).opened).toBe(false);
    expect(share(2900)).toMatchObject({
      address: 'skuz.link/repo',
      opened: true,
      redirected: false,
      clicks: 0
    });
    expect(share(3800)).toMatchObject({
      address: 'github.com/skuzow/skuz.link',
      opened: true,
      redirected: true,
      clicks: 1
    });
  });

  it('finishes redirected, with 1 Click and no toast', () => {
    expect(share(7200)).toEqual({
      pressed: false,
      toast: false,
      address: 'github.com/skuzow/skuz.link',
      opened: true,
      redirected: true,
      clicks: 1
    });
    expect(share(60_000)).toEqual(share(7200));
  });
});

describe('tourFrame: Watch', () => {
  const watch = (time: number) => tourFrame('watch', time);
  const feedIds = (time: number) => watch(time).feed.map(({ id }) => id);

  it("starts from the Share scene's one Click, which doesn't flash", () => {
    expect(watch(0)).toMatchObject({
      statistics: { rangeClicks: 1, clickCount: 1, countries: 1 },
      fresh: false
    });
    expect(watch(0).feed).toEqual([sampleClicks(11, 1)[0]]);
  });

  it('brings in a Click every 560ms, newest first, and flashes it', () => {
    expect(feedIds(559)).toEqual([1]);
    expect(feedIds(560)).toEqual([2, 1]);
    expect(watch(560).fresh).toBe(true);
    expect(feedIds(1120)).toEqual([3, 2, 1]);
  });

  it('lists at most the six newest Clicks', () => {
    expect(feedIds(6720)).toEqual([13, 12, 11, 10, 9, 8]);
  });

  it('stops after twelve more, and the last flash ends 1.2s later', () => {
    expect(feedIds(8000)).toEqual([13, 12, 11, 10, 9, 8]);
    expect(watch(7919).fresh).toBe(true);
    expect(watch(7920).fresh).toBe(false);
  });

  it('reads out the tally of the Clicks so far, Lifetime Clicks included', () => {
    expect(watch(1120).statistics).toMatchObject({
      rangeClicks: 3,
      clickCount: 3,
      countries: 3,
      topReferrer: 'github.com'
    });
  });

  it('finishes on 13 Clicks with no flash', () => {
    expect(watch(9000)).toMatchObject({
      statistics: {
        rangeClicks: 13,
        clickCount: 13,
        countries: 8,
        topReferrer: 'github.com',
        countryClicks: expect.arrayContaining([{ country: 'ES', clicks: 3 }])
      },
      fresh: false
    });
    expect(feedIds(9000)).toEqual([13, 12, 11, 10, 9, 8]);
    expect(watch(60_000)).toEqual(watch(9000));
  });
});

describe('tourProgress', () => {
  it.each([
    ['create', 7600],
    ['share', 7200],
    ['watch', 9000]
  ] as const)(
    "lights %s's eight cells in hard steps over %ims",
    (scene, length) => {
      const cell = length / 8;

      expect(tourProgress(scene, 0)).toBe(1);
      expect(tourProgress(scene, cell - 1)).toBe(1);
      expect(tourProgress(scene, cell)).toBe(2);
      expect(tourProgress(scene, length - 1)).toBe(8);
      expect(tourProgress(scene, length)).toBe(8);
      expect(tourProgress(scene, 60_000)).toBe(8);
    }
  );
});

const ZONE_ALREADY_ON_THE_NEXT_DAY = 'Pacific/Kiritimati';

describe('sample dates', () => {
  beforeEach(() => vi.stubEnv('TZ', ZONE_ALREADY_ON_THE_NEXT_DAY));
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['en', 'Nov 28, 2026', '1:29 PM'],
    ['es', '28 nov 2026', '13:29']
  ])('formats for %s in UTC', (locale, date, time) => {
    expect(sampleDate(SAMPLE_START, locale)).toBe(date);
    // why: ICU puts a narrow no-break space before PM
    expect(sampleTime(SAMPLE_START, locale).replace(/\s/g, ' ')).toBe(time);
  });
});

const litTiles = (lit: boolean[]) =>
  lit.flatMap((isLit, index) => (isLit ? [index] : []));

describe('slugWall', () => {
  it('lights the same sixth of the wall at rest on every run', () => {
    expect(litTiles(slugWallLit(slugWallAtRest()))).toEqual([
      4, 12, 19, 22, 25, 38, 43, 52, 56, 61, 71, 73, 75, 80, 85, 88, 90, 94, 95,
      99, 109, 111, 120, 121, 124, 136
    ]);
    expect(slugWallLit(slugWallAtRest())).toHaveLength(142);
  });

  it('lights one more tile on a tick, and puts out a tile whose ticks run out', () => {
    const ticks = [slugWallAtRest()];
    for (let tick = 1; tick <= 5; tick++)
      ticks.push(tickSlugWall(ticks.at(-1)!));
    const lit = ticks.map((wall) => litTiles(slugWallLit(wall)));

    expect(lit[3]).toEqual(lit[0]);
    expect(lit[4]).toEqual([
      4, 12, 19, 22, 25, 38, 43, 52, 56, 60, 61, 71, 73, 75, 80, 85, 88, 90, 94,
      95, 99, 109, 111, 120, 121, 124, 136
    ]);
    expect(lit[5]).toEqual([
      4, 12, 19, 22, 25, 28, 38, 43, 52, 60, 61, 71, 73, 80, 85, 88, 90, 94, 95,
      99, 109, 111, 120, 121, 124, 136
    ]);
  });

  it.each([
    ['repo', [5, 11, 24, 49, 50, 65, 74, 82, 83, 96, 113, 118, 124, 132, 137]],
    [
      'github',
      [0, 12, 25, 26, 27, 35, 41, 43, 51, 62, 66, 79, 88, 101, 116, 130, 134]
    ]
  ])("lights exactly the tiles that share %s's hue", (slug, tiles) => {
    expect(litTiles(slugWallMatches(slug))).toEqual(tiles);
  });
});
