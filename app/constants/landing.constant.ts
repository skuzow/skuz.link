import type { Link } from '#layers/links/shared/domain/link.type';

export const LANDING_PLATE_SLUG: string = 'github';

export const LANDING_REPOSITORY_URL: string =
  'https://github.com/skuzow/skuz.link';

export const LANDING_TOUR_LINK: Pick<Link, 'slug' | 'redirectUrl'> = {
  slug: 'repo',
  redirectUrl: LANDING_REPOSITORY_URL
};

// why: these must exist as Links in production, owned by whoever runs skuz.link, because Copy hands out their Short URLs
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
