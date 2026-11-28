import { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { regionByHeading, setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

const markRow = () => regionByHeading('A mark for every Slug.');

const field = () => {
  const input = markRow().querySelector('input');
  if (!input) throw new Error('Missing Try a Slug field');

  return input;
};

// the browser puts the text in the field, then reports the input
const type = (text: string) => new DOMWrapper(field()).setValue(text);

// what the panel names: the Slug it draws, then its hue and cell count
const named = () => markRow().textContent ?? '';

describe('Try a Slug', () => {
  it('starts with github, pink and 9 cells', async () => {
    await mountLanding();

    expect(field().value).toBe('github');
    expect(field().getAttribute('aria-label')).toBe('Slug');
    expect(named()).toContain('/github');
    expect(named()).toContain('pink · 9 cells');
  });

  it('keeps only the characters a Slug can hold', async () => {
    await mountLanding();

    await type('My Talk!');

    expect(field().value).toBe('mytalk');
    expect(named()).toContain('/mytalk');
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

  it('shows github while the field is empty', async () => {
    await mountLanding();

    await type('');

    expect(field().value).toBe('');
    expect(named()).toContain('/github');
    expect(named()).toContain('pink · 9 cells');
  });

  it('names the hue in Spanish at /es', async () => {
    await mountLanding('/es');

    expect(regionByHeading('Una marca para cada slug.').textContent).toContain(
      'rosa · 9 celdas'
    );
  });

  it('makes no request while typing', async () => {
    await mountLanding();
    const fetchSpy = vi.mocked(globalThis.fetch);
    fetchSpy.mockClear();

    await type('my-talk');

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
