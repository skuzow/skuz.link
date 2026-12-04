import { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { regionByHeading, setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

const HEADINGS = {
  '/': 'Your next Link',
  '/es': 'Tu próximo link'
} as const;

const close = (route: keyof typeof HEADINGS = '/') =>
  regionByHeading(HEADINGS[route]);

const field = (route: keyof typeof HEADINGS = '/') => {
  const input = close(route).querySelector('input');
  if (!input) throw new Error('Missing closing plate');

  return input;
};

// the browser puts the text in the field, then reports the input
const type = (text: string) => new DOMWrapper(field()).setValue(text);

// the marks drawn in the plate, beside the typed Slug
const plateMarks = () =>
  field().closest('label')?.querySelectorAll('svg').length ?? 0;

describe('closing plate', () => {
  it.each([
    ['/', 'your-slug'],
    ['/es', 'tu-slug']
  ] as const)(
    'is an empty field named Slug, inside its plate, at %s',
    async (route, placeholder) => {
      await mountLanding(route);

      expect(field(route).value).toBe('');
      expect(field(route).getAttribute('aria-label')).toBe('Slug');
      expect(field(route).placeholder).toBe(placeholder);
      expect(field(route).closest('label')?.textContent).toContain(
        'skuz.link/'
      );
    }
  );

  it('keeps only the characters a Slug can hold', async () => {
    await mountLanding();

    await type('My Talk!');

    expect(field().value).toBe('mytalk');
  });

  it.each([
    ['capitals', 'GitHub', 'github'],
    ['a leading slash', '/repo', 'repo'],
    ['70 characters', 'a'.repeat(70), 'a'.repeat(64)]
  ])('turns %s into what a Slug holds', async (_, text, kept) => {
    await mountLanding();

    await type(text);

    expect(field().value).toBe(kept);
  });

  it('draws the typed Slug its mark, and none while empty', async () => {
    await mountLanding();
    expect(plateMarks()).toBe(0);

    await type('repo');
    expect(plateMarks()).toBe(1);

    await type('');
    expect(plateMarks()).toBe(0);
  });

  it('makes no request while typing', async () => {
    await mountLanding();
    const fetchSpy = vi.mocked(globalThis.fetch);
    fetchSpy.mockClear();

    await type('my-talk');

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('Slug wall', () => {
  it('is hidden from screen readers, with a tile for each of its 142 Slugs', async () => {
    await mountLanding();

    // the plate's mark is hidden too, but it stands alone
    const wall = [...close().querySelectorAll('[aria-hidden="true"]')].find(
      (element) => element.querySelectorAll('svg').length > 1
    );
    expect(wall?.querySelectorAll('svg')).toHaveLength(142);
  });
});

describe('closing Get started', () => {
  const getStartedHref = (route: keyof typeof HEADINGS, label: string) =>
    [...close(route).querySelectorAll('a')]
      .find((element) => element.textContent?.trim() === label)
      ?.getAttribute('href');

  it.each([
    ['/', 'Get started', '/login'],
    ['/es', 'Comenzar', '/es/login']
  ] as const)(
    'goes to login when signed out at %s',
    async (route, label, href) => {
      await mountLanding(route);

      expect(getStartedHref(route, label)).toBe(href);
    }
  );

  it.each([
    ['/', 'Get started', '/links'],
    ['/es', 'Comenzar', '/es/links']
  ] as const)(
    'goes to Links when signed in at %s',
    async (route, label, href) => {
      useState('auth:session').value = { token: 'session-token' };
      useState('auth:user').value = { name: 'Ada Lovelace', image: null };

      await mountLanding(route);

      expect(getStartedHref(route, label)).toBe(href);
    }
  );

  it("doesn't carry the typed Slug", async () => {
    await mountLanding();

    await type('my-talk');

    expect(getStartedHref('/', 'Get started')).toBe('/login');
  });
});
