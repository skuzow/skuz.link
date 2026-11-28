import { describe, expect, it } from 'vitest';
import { regionByHeading, setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

// the ledger's rows as their term and their value
const ledger = (row: Element) =>
  [...row.querySelectorAll('dl > div')].map((entry) => [
    entry.querySelector('dt')?.textContent?.trim(),
    entry.querySelector('dd')?.textContent?.replaceAll(/\s+/g, ' ').trim()
  ]);

describe('landing Click row', () => {
  it.each([
    {
      route: '/',
      headline: ['Only what a Click needs.', 'Nothing about who clicked.'],
      bullets: [
        'No outside scripts or fonts. Pages load nothing from other sites, apart from your own Avatar once you sign in.',
        'Nothing hidden in the browser. It keeps only what the Privacy policy lists.'
      ],
      strip: ['Example', 'Kept 12 months'],
      rows: [
        ['Time', 'Nov 28, 1:29 PM'],
        ['Where', 'ES Madrid Community of Madrid'],
        ['From', 'github.com'],
        ['Client', 'Chrome · macOS · Desktop'],
        ['Bot', 'No'],
        ['IP address', 'Never stored']
      ]
    },
    {
      route: '/es',
      headline: [
        'Solo lo que un clic necesita.',
        'Nada sobre quién hizo clic.'
      ],
      bullets: [
        'Sin scripts ni fuentes externas. Las páginas no cargan nada de otros sitios, salvo tu propio avatar cuando inicias sesión.',
        'Nada oculto en el navegador. Solo guarda lo que indica la Política de privacidad.'
      ],
      strip: ['Ejemplo', 'Se guarda 12 meses'],
      rows: [
        ['Hora', '28 nov, 13:29'],
        ['Dónde', 'ES Madrid Community of Madrid'],
        ['Desde', 'github.com'],
        ['Cliente', 'Chrome · macOS · Escritorio'],
        ['Bot', 'No'],
        ['Dirección IP', 'Nunca se guarda']
      ]
    }
  ])(
    'lays one sample Click out as a ledger at $route',
    async ({ route, headline, bullets, strip, rows }) => {
      await mountLanding(route);
      const row = regionByHeading(headline[0]!);

      expect(row.querySelector('h2')?.textContent).toContain(headline[1]);
      expect(
        [...row.querySelectorAll('li')].map((item) =>
          item.textContent?.replaceAll(/\s+/g, ' ').trim()
        )
      ).toEqual(bullets);
      for (const text of strip) expect(row.textContent).toContain(text);
      expect(ledger(row)).toEqual(rows);
    }
  );

  it('holds nothing that takes focus', async () => {
    await mountLanding();
    const row = regionByHeading('Only what a Click needs.');

    expect(row.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(
      0
    );
  });
});
