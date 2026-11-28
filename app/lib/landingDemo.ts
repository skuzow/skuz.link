import { slugMark } from '#layers/links/app/lib/slugMark';
import type {
  Click,
  ClickRange,
  LinkStatistics
} from '#layers/links/shared/domain/click.type';
import {
  LANDING_EXAMPLE_LINKS,
  LANDING_PLATE_SLUG,
  LANDING_TOUR_LINK
} from '../constants/landing.constant';

// the landing page's demos: their sample data and timing. Pure: no Vue, no
// clock, and no randomness but its own seeded stream

// sample Clicks start here, fixed so every render shows the same ones
export const SAMPLE_START: Date = new Date(Date.UTC(2026, 10, 28, 13, 29));

// sample dates are always shown in UTC, so the Worker and the browser render
// the same text: "Nov 28, 2026" and "28 nov 2026"
export const sampleDate = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC'
  }).format(date);

// "1:29 PM" and "13:29"
export const sampleTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(date);

// "Nov 28, 1:29 PM" and "28 nov, 13:29"
export const sampleDayTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(date);

// the one Click the Click row lays out field by field. Its region and client
// are what Cloudflare and the user agent give, so they aren't translated
export const SAMPLE_LEDGER_CLICK = {
  createdAt: SAMPLE_START,
  country: 'ES',
  city: 'Madrid',
  region: 'Community of Madrid',
  referrer: 'github.com',
  browser: 'Chrome',
  os: 'macOS',
  device: 'Desktop'
} as const satisfies Pick<
  Click,
  'createdAt' | 'city' | 'region' | 'referrer' | 'browser' | 'os' | 'device'
> & { country: string };

// what Statistics would show for some sample Clicks, with how many there are
export type SampleTally = Pick<
  LinkStatistics,
  'countries' | 'topReferrer' | 'countryClicks'
> & { clicks: number };

// what a sample Click shows: a Click's Where and From, always known, without
// the client; its id is its place in the stream, from 1
export type SampleClick = Pick<Click, 'id' | 'createdAt' | 'referrer'> & {
  country: string;
  city: string;
};

type Weighted<T> = [weight: number, value: T][];

// weighted as in the artifact's preview, with about a third of Clicks Direct
const PLACES: Weighted<[country: string, cities: string[]]> = [
  [26, ['ES', ['Madrid', 'Barcelona', 'Valencia', 'Seville']]],
  [20, ['US', ['Austin', 'San Francisco', 'New York', 'Seattle']]],
  [7, ['DE', ['Berlin', 'Munich']]],
  [6, ['MX', ['Mexico City', 'Guadalajara']]],
  [6, ['GB', ['London', 'Manchester']]],
  [4, ['FR', ['Paris', 'Lyon']]],
  [4, ['AR', ['Buenos Aires']]],
  [3, ['NL', ['Amsterdam']]],
  [3, ['PT', ['Lisbon']]],
  [3, ['BR', ['São Paulo']]],
  [3, ['CA', ['Toronto']]],
  [3, ['IN', ['Bengaluru']]],
  [2, ['IT', ['Milan']]],
  [2, ['CO', ['Bogotá']]],
  [2, ['CL', ['Santiago']]],
  [2, ['JP', ['Tokyo']]],
  [1, ['SG', ['Singapore']]],
  [1, ['AU', ['Sydney']]],
  [1, ['PL', ['Warsaw']]],
  [1, ['SE', ['Stockholm']]]
];

const REFERRERS: Weighted<string | null> = [
  [34, null],
  [18, 'github.com'],
  [16, 'x.com'],
  [10, 'linkedin.com'],
  [6, 'google.com'],
  [4, 'reddit.com'],
  [2, 't.me']
];

// one step of mulberry32: the next state, and its number in [0, 1)
const mulberry32 = (seed: number): [seed: number, value: number] => {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let mixed = Math.imul(next ^ (next >>> 15), 1 | next);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

  return [next, ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296];
};

// the same numbers in [0, 1) from the same seed, as the preview's. state()
// gives the state reached, so a stream can pick up where it stopped
const seededRandom = (seed: number) => {
  const random = () => {
    const [next, value] = mulberry32(seed);
    seed = next;

    return value;
  };
  random.state = () => seed;

  return random;
};

const pick = <T>(random: () => number, list: Weighted<T>): T => {
  const total = list.reduce((sum, [weight]) => sum + weight, 0);
  let left = random() * total;

  for (const [weight, value] of list) {
    left -= weight;
    if (left < 0) return value;
  }

  return list[0]![1];
};

// the first count Clicks of a seed's stream, oldest first, 4 to 54 seconds
// apart from SAMPLE_START on
export const sampleClicks = (seed: number, count: number): SampleClick[] => {
  const random = seededRandom(seed);
  const clicks: SampleClick[] = [];
  let time = SAMPLE_START.getTime();

  for (let id = 1; id <= count; id++) {
    // the draws keep the preview's order: the gap, the place, the city, the Referrer
    time += 4000 + Math.floor(random() * 50000);
    const [country, cities] = pick(random, PLACES);
    const city = cities[Math.floor(random() * cities.length)]!;

    clicks.push({
      id,
      createdAt: new Date(time),
      country,
      city,
      referrer: pick(random, REFERRERS)
    });
  }

  return clicks;
};

const byKey = (keyA: string, keyB: string) => {
  if (keyA < keyB) return -1;
  if (keyA > keyB) return 1;

  return 0;
};

// counts as the server does: ties go to the first code or host, in SQL's
// plain code order
const byCountThenKey = (
  [keyA, countA]: [string, number],
  [keyB, countB]: [string, number]
) => countB - countA || byKey(keyA, keyB);

const countBy = (keys: (string | null)[]): [string, number][] => {
  const counts = new Map<string, number>();
  for (const key of keys)
    if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1);

  return [...counts].sort(byCountThenKey);
};

export const tallySampleClicks = (clicks: SampleClick[]): SampleTally => {
  const countries = countBy(clicks.map(({ country }) => country));
  const [topReferrer] = countBy(clicks.map(({ referrer }) => referrer));

  return {
    clicks: clicks.length,
    countries: countries.length,
    topReferrer: topReferrer?.[0] ?? null,
    countryClicks: countries.map(([country, count]) => ({
      country,
      clicks: count
    }))
  };
};

// the Statistics panel's Clicks in each range, for the Hero's github, before
// any sample Click arrives
const STATISTICS_RANGE_CLICKS: Readonly<Record<ClickRange, number>> = {
  '24h': 14,
  '7d': 96,
  '30d': 412,
  '12m': 1018
};

// github's Lifetime Clicks, as on the Hero's Example panel
const STATISTICS_LIFETIME_CLICKS = LANDING_EXAMPLE_LINKS.find(
  ({ slug }) => slug === LANDING_PLATE_SLUG
)!.clicks;

// a sample Click arrives this often, in ms, while the panel may run
export const STATISTICS_CLICK_EVERY = 3000;

// what the Statistics panel reads out for a range once some sample Clicks
// have arrived: each one adds to the range and to Lifetime Clicks, and the
// countries and the top Referrer are the tally of that many sample Clicks
export const sampleStatistics = (
  range: ClickRange,
  arrived: number
): LinkStatistics => {
  const { clicks, ...tally } = tallySampleClicks(
    sampleClicks(3, STATISTICS_RANGE_CLICKS[range] + arrived)
  );

  return {
    rangeClicks: clicks,
    clickCount: STATISTICS_LIFETIME_CLICKS + arrived,
    ...tally
  };
};

export const TOUR_SCENES = ['create', 'share', 'watch'] as const;

export type TourScene = (typeof TOUR_SCENES)[number];

// how long each scene plays, in ms
export const TOUR_SCENE_LENGTH: Readonly<Record<TourScene, number>> = {
  create: 7600,
  share: 7200,
  watch: 9000
};

// each tab's progress bar
export const TOUR_PROGRESS_CELLS = 8;

// the cells a scene's progress bar lights at a time since it started: one
// from the start, and all of them from its end
export const tourProgress = (scene: TourScene, time: number): number =>
  Math.min(
    TOUR_PROGRESS_CELLS,
    Math.floor((TOUR_PROGRESS_CELLS * time) / TOUR_SCENE_LENGTH[scene]) + 1
  );

// a pictured Button stays down this long, like a key
const PRESS_FOR = 220;

export interface TourCreateFrame {
  slug: string;
  redirectUrl: string;
  // the field that carries the ring and the caret
  focus: 'slug' | 'redirectUrl' | null;
  // Create link is down
  pressed: boolean;
}

const { slug: SLUG, redirectUrl: REDIRECT_URL } = LANDING_TOUR_LINK;
const SLUG_AT = 400;
const SLUG_STEP = 260;
const REDIRECT_URL_AT = SLUG_AT + SLUG.length * SLUG_STEP + 300;
const REDIRECT_URL_STEP = 34;
const CREATE_AT =
  REDIRECT_URL_AT + REDIRECT_URL.length * REDIRECT_URL_STEP + 500;
const BLUR_AT = CREATE_AT + 300;

// what has been typed of text by time: its first character at start, then
// one more every step
const typed = (text: string, start: number, step: number, time: number) =>
  time < start ? '' : text.slice(0, Math.floor((time - start) / step) + 1);

const isBetween = (time: number, start: number, length: number) =>
  time >= start && time < start + length;

const createFocus = (time: number): TourCreateFrame['focus'] => {
  if (time < REDIRECT_URL_AT) return 'slug';
  if (time < BLUR_AT) return 'redirectUrl';

  return null;
};

const createFrame = (time: number): TourCreateFrame => ({
  slug: typed(SLUG, SLUG_AT, SLUG_STEP, time),
  redirectUrl: typed(REDIRECT_URL, REDIRECT_URL_AT, REDIRECT_URL_STEP, time),
  focus: createFocus(time),
  pressed: isBetween(time, CREATE_AT, PRESS_FOR)
});

export interface TourShareFrame {
  // Copy is down
  pressed: boolean;
  // the copy toast shows, and the card's three dots light
  toast: boolean;
  // the address bar: the Short URL until the Redirect, then the Redirect URL
  address: string;
  // a Visitor has opened the Short URL
  opened: boolean;
  redirected: boolean;
  // the card's Clicks
  clicks: number;
}

const COPY_AT = 700;
const TOAST_FOR = 1600;
const OPEN_AT = COPY_AT + TOAST_FOR + 600;
const REDIRECT_AT = OPEN_AT + 900;
// as a browser's address bar shows them
const SHORT_ADDRESS = `skuz.link/${SLUG}`;
const REDIRECT_ADDRESS = REDIRECT_URL.replace(/^https?:\/\//, '');

const shareFrame = (time: number): TourShareFrame => {
  const redirected = time >= REDIRECT_AT;

  return {
    pressed: isBetween(time, COPY_AT, PRESS_FOR),
    toast: isBetween(time, COPY_AT, TOAST_FOR),
    address: redirected ? REDIRECT_ADDRESS : SHORT_ADDRESS,
    opened: time >= OPEN_AT,
    redirected,
    clicks: redirected ? 1 : 0
  };
};

export interface TourWatchFrame {
  // the readout: the Link is new, so Lifetime Clicks match the range's
  statistics: LinkStatistics;
  // the newest Clicks, newest first
  feed: SampleClick[];
  // the newest Click in the feed flashes
  fresh: boolean;
}

const MORE_CLICKS = 12;
const CLICK_EVERY = 560;
const FLASH_FOR = 1200;
const FEED_SIZE = 6;
// the Share scene's one Click, then the twelve that follow it
const TOUR_CLICKS = sampleClicks(11, 1 + MORE_CLICKS);

const watchFrame = (time: number): TourWatchFrame => {
  const arrived = Math.min(MORE_CLICKS, Math.floor(time / CLICK_EVERY));
  const clicks = TOUR_CLICKS.slice(0, 1 + arrived);
  const { clicks: count, ...tally } = tallySampleClicks(clicks);

  return {
    statistics: { rangeClicks: count, clickCount: count, ...tally },
    feed: clicks.slice(-FEED_SIZE).reverse(),
    fresh: arrived > 0 && time - arrived * CLICK_EVERY < FLASH_FOR
  };
};

interface TourFrames {
  create: TourCreateFrame;
  share: TourShareFrame;
  watch: TourWatchFrame;
}

const FRAMES: {
  [Scene in keyof TourFrames]: (time: number) => TourFrames[Scene];
} = { create: createFrame, share: shareFrame, watch: watchFrame };

// a scene's frame at a time since it started; any time at or past its length
// gives its finished frame
export const tourFrame = <Scene extends keyof TourFrames>(
  scene: Scene,
  time: number
): TourFrames[Scene] => FRAMES[scene](Math.min(time, TOUR_SCENE_LENGTH[scene]));

// LandingClose's wall: one tile for each of these example Slugs, the
// preview's fixed list. They're only drawn, never linked to
export const SLUG_WALL_SLUGS: readonly string[] = [
  'github',
  'cv',
  'talk',
  'docs',
  'demo',
  'repo',
  'portfolio',
  'menu',
  'launch',
  'wedding',
  'meetup',
  'slides',
  'blog',
  'shop',
  'jobs',
  'press',
  'podcast',
  'event',
  'rsvp',
  'store',
  'resume',
  'notes',
  'course',
  'join',
  'faq',
  'beta',
  'video',
  'map',
  'tickets',
  'book',
  'app',
  'news',
  'contact',
  'promo',
  'deck',
  'form',
  'survey',
  'gallery',
  'release',
  'changelog',
  'status',
  'help',
  'live',
  'merch',
  'zine',
  'class',
  'team',
  'roadmap',
  'paper',
  'invite',
  'donate',
  'hire',
  'stream',
  'recipe',
  'playlist',
  'trip',
  'party',
  'design',
  'ebook',
  'webinar',
  'newsletter',
  'apply',
  'grant',
  'lab',
  'studio',
  'garden',
  'club',
  'radio',
  'game',
  'wiki',
  'guide',
  'pitch',
  'hack',
  'workshop',
  'office',
  'cafe',
  'gig',
  'tour',
  'film',
  'art',
  'photos',
  'code',
  'api',
  'sdk',
  'docs-v2',
  'spec',
  'issue',
  'pr',
  'sale',
  'coupon',
  'q4',
  'retro',
  'agenda',
  'minutes',
  'board',
  'vote',
  'poll',
  'quiz',
  'cards',
  'swag',
  'brand',
  'kit',
  'press-kit',
  'logo',
  'icons',
  'fonts',
  'colors',
  'about',
  'home',
  'links',
  'bio',
  'me',
  'hello',
  'now',
  'uses',
  'til',
  'log',
  'feed',
  'rss',
  'mail',
  'chat',
  'call',
  'meet',
  'cal',
  'book-a-call',
  'office-hours',
  'ama',
  'sprint',
  'okr',
  'plan',
  'brief',
  'mock',
  'proto',
  'figma',
  'notion',
  'drive',
  'sheet',
  'pdf',
  'zip',
  'build',
  'nightly',
  'stable'
];

// the wall ticks this often, in ms, while it may run
export const SLUG_WALL_TICK = 160;

export interface SlugWall {
  // the ticks each tile stays lit for, 0 when it's out
  lives: readonly number[];
  // where the wall's seeded stream has got to
  seed: number;
}

// at rest about a sixth of the tiles are lit, from the preview's seed
export const slugWallAtRest = (): SlugWall => {
  const random = seededRandom(5);
  const lives = SLUG_WALL_SLUGS.map(() =>
    random() < 0.16 ? 4 + Math.floor(random() * 24) : 0
  );

  return { lives, seed: random.state() };
};

export const slugWallLit = ({ lives }: SlugWall): boolean[] =>
  lives.map((life) => life > 0);

// a tick ages every lit tile by one, then may light one more, for 10 to 33
// ticks, as the preview's; the pick misses when it lands on a lit tile
export const tickSlugWall = ({ lives, seed }: SlugWall): SlugWall => {
  const random = seededRandom(seed);
  const aged = lives.map((life) => Math.max(0, life - 1));
  const picked = Math.floor(random() * aged.length);
  if (!aged[picked]) aged[picked] = 10 + Math.floor(random() * 24);

  return { lives: aged, seed: random.state() };
};

// the hue of each tile's mark, in the wall's order
export const SLUG_WALL_HUES: readonly string[] = SLUG_WALL_SLUGS.map(
  (slug) => slugMark(slug).hue
);

// the tiles a typed Slug lights: those whose mark shares its hue
export const slugWallMatches = (slug: string): boolean[] => {
  const { hue } = slugMark(slug);

  return SLUG_WALL_HUES.map((tileHue) => tileHue === hue);
};
