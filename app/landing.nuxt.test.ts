import { describe, expect, it } from 'vitest';
import { setupLandingPage } from '@/testing/landing';

const { mountLanding } = setupLandingPage();

// an entrance fade holds back LCP until it ends, so nothing on the landing has one
const ENTRANCE_ANIMATION = /\b(animate-in|fade-in|slide-in-from-\S+)\b/;

describe('landing', () => {
  it.each(['/', '/es'])('paints its content at once on %s', async (route) => {
    await mountLanding(route);

    const main = document.body.querySelector('main');
    if (!main) throw new Error('Missing main');
    expect(main.querySelector('h1')).not.toBeNull();

    const animated = [main, ...main.querySelectorAll('*')]
      .map((element) => element.getAttribute('class') ?? '')
      .filter((classes) => ENTRANCE_ANIMATION.test(classes));
    expect(animated).toEqual([]);
  });
});
