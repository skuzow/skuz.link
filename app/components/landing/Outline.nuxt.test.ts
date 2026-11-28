import { describe, expect, it } from 'vitest';
import { setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

// the page's outline as a screen reader lists it, each heading on one line
const outline = () =>
  [...document.body.querySelectorAll('main h1, main h2')].map((heading) => [
    heading.tagName.toLowerCase(),
    heading.textContent?.replaceAll(/\s+/g, ' ').trim()
  ]);

describe('landing page outline', () => {
  it.each([
    [
      '/',
      [
        ['h1', 'Shorten your links, amplify your reach.'],
        ['h2', 'Create it, share it, watch it work.'],
        ['h2', 'A mark for every Slug. Spot it at a glance.'],
        ['h2', 'Every Click, on the map. Every referrer, by name.'],
        ['h2', 'Only what a Click needs. Nothing about who clicked.'],
        ['h2', 'From sign-in to Short URL in three steps.'],
        ['h2', 'Questions, answered.'],
        ['h2', 'Your next Link is one Slug away.']
      ]
    ],
    [
      '/es',
      [
        ['h1', 'Acorta tus enlaces, amplifica tu alcance.'],
        ['h2', 'Créalo, compártelo, míralo funcionar.'],
        ['h2', 'Una marca para cada slug. Reconócelo de un vistazo.'],
        ['h2', 'Cada clic, en el mapa. Cada referente, por su nombre.'],
        ['h2', 'Solo lo que un clic necesita. Nada sobre quién hizo clic.'],
        ['h2', 'Del inicio de sesión a la URL corta en tres pasos.'],
        ['h2', 'Preguntas, respondidas.'],
        ['h2', 'Tu próximo link está a un slug de distancia.']
      ]
    ]
  ])('has one h1, then an h2 per section, at %s', async (route, expected) => {
    await mountLanding(route);

    expect(outline()).toEqual(expected);
  });
});
