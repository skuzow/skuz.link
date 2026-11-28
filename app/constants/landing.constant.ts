import type { Link } from '#layers/links/shared/domain/link.type';

export const LANDING_PLATE_SLUG: string = 'github';

// skuz.link's own source code, which the FAQ links to
export const LANDING_REPOSITORY_URL: string =
  'https://github.com/skuzow/skuz.link';

// the Link LandingTour plays through, from its first keystroke
export const LANDING_TOUR_LINK: Pick<Link, 'slug' | 'redirectUrl'> = {
  slug: 'repo',
  redirectUrl: LANDING_REPOSITORY_URL
};

// these must exist as Links in production, owned by the person who runs
// skuz.link: Copy hands out their Short URLs. Their clicks are samples
export const LANDING_EXAMPLE_LINKS: Pick<
  Link,
  'slug' | 'redirectUrl' | 'clicks'
>[] = [
  {
    slug: LANDING_PLATE_SLUG,
    redirectUrl: 'https://github.com/skuzow',
    clicks: 1204
  },
  { ...LANDING_TOUR_LINK, clicks: 86 },
  { slug: 'x', redirectUrl: 'https://x.com/skuzow', clicks: 3 }
];
