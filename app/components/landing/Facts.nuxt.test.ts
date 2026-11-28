import { describe, expect, it } from 'vitest';
import { setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

// the list that holds a fact, found by that fact's text
const factsWith = (text: string) => {
  const list = [...document.body.querySelectorAll('main ul')].find((element) =>
    [...element.children].some((item) => item.textContent?.trim() === text)
  );
  if (!list) throw new Error(`Missing facts row with ${text}`);

  return list;
};

const facts = (list: Element) =>
  [...list.children].map((item) => item.textContent?.trim());

describe('landing facts row', () => {
  it.each([
    [
      '/',
      [
        'Sign in with Google or GitHub',
        'Clicks keep no IP address',
        'Clicks kept for 12 months',
        'Bots hidden unless you ask',
        'English and Español',
        'Open source, GPL-3.0'
      ]
    ],
    [
      '/es',
      [
        'Inicia sesión con Google o GitHub',
        'Los clics no guardan la IP',
        'Clics guardados 12 meses',
        'Bots ocultos salvo que los pidas',
        'English y Español',
        'Código abierto, GPL-3.0'
      ]
    ]
  ])('lists six true facts at %s', async (route, expected) => {
    await mountLanding(route);

    const list = factsWith(expected[1]!);
    expect(facts(list)).toEqual(expected);
  });

  it('is a plain list, with no landmark name', async () => {
    await mountLanding();

    const list = factsWith('Clicks keep no IP address');
    expect(list.closest('section, nav, aside, [role=region]')).toBeNull();
    expect(list.getAttribute('aria-label')).toBeNull();
  });
});
