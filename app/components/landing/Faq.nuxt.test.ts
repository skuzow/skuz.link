import { describe, expect, it, vi } from 'vitest';
import { regionByHeading, setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

const faq = () => regionByHeading('Questions,');

// the Accordion's row triggers, each naming its question
const questions = (region = faq()) => [
  ...region.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')
];

const openState = () =>
  questions().map((button) => button.getAttribute('aria-expanded'));

describe('landing FAQ', () => {
  it.each([
    {
      route: '/',
      headline: ['Questions,', 'answered.'],
      questions: [
        'Who can see my Links?',
        'What does a Click record?',
        'How long are Clicks kept?',
        'Do link previews count as Clicks?',
        'Can I change a Slug after I share it?',
        'Which Slugs can I use?',
        'Is skuz.link open source?'
      ]
    },
    {
      route: '/es',
      headline: ['Preguntas,', 'respondidas.'],
      questions: [
        '¿Quién puede ver mis links?',
        '¿Qué registra un clic?',
        '¿Cuánto tiempo se guardan los clics?',
        '¿Las vistas previas de enlaces cuentan como clics?',
        '¿Puedo cambiar un slug después de compartirlo?',
        '¿Qué slugs puedo usar?',
        '¿skuz.link es de código abierto?'
      ]
    }
  ])(
    'asks seven questions in order at $route',
    async ({ route, headline, questions: expected }) => {
      await mountLanding(route);
      const region = regionByHeading(headline[0]!);

      expect(region.querySelector('h2')?.textContent).toContain(headline[1]);
      expect(
        questions(region).map((button) => button.textContent?.trim())
      ).toEqual(expected);
    }
  );

  it('starts with only the first row open', async () => {
    await mountLanding();

    expect(openState()).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
      'false'
    ]);
    expect(faq().textContent).toContain(
      "Only you. A Link's Owner is the only User who can list it"
    );
  });

  it('opens each row on its own', async () => {
    await mountLanding();

    questions()[4]!.click();
    await nextTick();

    expect(openState()).toEqual([
      'true',
      'false',
      'false',
      'false',
      'true',
      'false',
      'false'
    ]);

    questions()[0]!.click();
    await nextTick();

    expect(openState()[0]).toBe('false');
    expect(openState()[4]).toBe('true');
  });

  it.each([
    [
      '/',
      'Questions,',
      4,
      'Yes. It stays the same Link, with every Click it has, and its Slug mark changes with it. The old Short URL stops working, and any User can then take the old Slug.'
    ],
    [
      '/',
      'Questions,',
      5,
      "Any free one of up to 64 characters, using a to z, 0 to 9, hyphens and underscores, that starts and ends with a letter or number. Case doesn't matter, so /GitHub and /github are the same Link. A few are kept for skuz.link's own pages."
    ],
    [
      '/es',
      'Preguntas,',
      4,
      'Sí. Sigue siendo el mismo link, con todos sus clics, y su marca cambia con él. La URL corta antigua deja de funcionar, y cualquier usuario puede quedarse con el slug antiguo.'
    ],
    [
      '/es',
      'Preguntas,',
      5,
      'Cualquiera que esté libre, de hasta 64 caracteres, con letras de la a a la z, números, guiones y guiones bajos, que empiece y acabe en letra o número. Las mayúsculas no importan, así que /GitHub y /github son el mismo link. Algunos están reservados para las páginas de skuz.link.'
    ]
  ])(
    'answers truly at %s (%s), row %i',
    async (route, heading, row, answer) => {
      await mountLanding(route);
      const region = regionByHeading(heading);

      questions(region)[row]!.click();

      await vi.waitFor(() => expect(region.textContent).toContain(answer));
    }
  );

  it.each([
    ['/', 'Questions,', 'Yes, under the GPL-3.0 license. The code is at'],
    ['/es', 'Preguntas,', 'Sí, con licencia GPL-3.0. El código está en']
  ])(
    'links the source code from its open source answer at %s',
    async (route, heading, answer) => {
      await mountLanding(route);
      const region = regionByHeading(heading);

      questions(region)[6]!.click();

      await vi.waitFor(() => expect(region.textContent).toContain(answer));
      expect(region.textContent).not.toContain('licence');
      const link = region.querySelector('a');
      expect(link?.textContent?.trim()).toBe('github.com/skuzow/skuz.link');
      expect(link?.getAttribute('href')).toBe(
        'https://github.com/skuzow/skuz.link'
      );
    }
  );
});
