import { describe, expect, it } from 'vitest';
import { regionByHeading, setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

const steps = (region: Element) => [...region.querySelectorAll('ol > li')];

// a step holds every part, in this order
const expectParts = (step: Element, parts: string[]) => {
  const text = step.textContent?.replaceAll(/\s+/g, ' ') ?? '';
  let from = 0;
  for (const part of parts) {
    const at = text.indexOf(part, from);
    expect(at, part).toBeGreaterThanOrEqual(0);
    from = at + part.length;
  }
};

describe('landing steps', () => {
  it.each([
    {
      route: '/',
      headline: ['From sign-in to Short URL', 'in three steps.'],
      steps: [
        [
          '/ 01',
          'Sign in',
          'Use your Google or GitHub account. Connect both if you like.',
          'Continue with Google',
          'Continue with GitHub'
        ],
        [
          '/ 02',
          'Create',
          'Choose a Slug people can read out loud and paste the Redirect URL.',
          '/repo',
          'https://github.com/skuzow/skuz.link'
        ],
        [
          '/ 03',
          'Share',
          'Copy the Short URL and post it anywhere. Its Clicks start counting.',
          'skuz.link/repo'
        ]
      ]
    },
    {
      route: '/es',
      headline: ['Del inicio de sesión a la URL corta', 'en tres pasos.'],
      steps: [
        [
          '/ 01',
          'Iniciar sesión',
          'Usa tu cuenta de Google o GitHub. Conecta las dos si quieres.',
          'Continuar con Google',
          'Continuar con GitHub'
        ],
        [
          '/ 02',
          'Crear',
          'Elige un slug que se pueda leer en voz alta y pega la URL de redirección.',
          '/repo',
          'https://github.com/skuzow/skuz.link'
        ],
        [
          '/ 03',
          'Compartir',
          'Copia la URL corta y publícala donde quieras. Sus clics empiezan a contar.',
          'skuz.link/repo'
        ]
      ]
    }
  ])(
    'takes a reader from sign-in to a Short URL at $route',
    async ({ route, headline, steps: expected }) => {
      await mountLanding(route);
      const region = regionByHeading(headline[0]!);

      expect(region.querySelector('h2')?.textContent).toContain(headline[1]);
      expect(steps(region)).toHaveLength(3);
      for (const [index, step] of steps(region).entries())
        expectParts(step, expected[index]!);
    }
  );

  it('pictures the screens with nothing that takes focus', async () => {
    await mountLanding();
    const region = regionByHeading('From sign-in to Short URL');

    expect(
      region.querySelectorAll('a, button, input, [tabindex]')
    ).toHaveLength(0);
  });
});
