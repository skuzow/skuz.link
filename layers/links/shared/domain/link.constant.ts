export const LINK_SLUG_MIN: number = 1;
export const LINK_SLUG_MAX: number = 64;
export const LINK_REDIRECT_URL_MAX: number = 2048;
export const LINK_REDIRECT_URL_PROTOCOLS: ReadonlySet<string> = new Set([
  'http:',
  'https:'
]);

export const LINK_SLUG_REGEX: RegExp = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/;
export const LINK_SLUG_FOREIGN_CHARS: RegExp = /[^a-z0-9_-]/g;

const APP_SLUGS = [
  'login',
  'logout',
  'signup',
  'signin',
  'sign-up',
  'sign-in',
  'register',
  'auth',
  'account',
  'settings',
  'profile',
  'links',
  'link',
  'api',
  'admin',
  'dashboard',
  'en',
  'es'
];

const LEGAL_SLUGS = [
  'legal',
  'legal-notice',
  'privacy',
  'privacy-policy',
  'terms',
  'terms-of-service',
  'terms-and-conditions',
  'tos',
  'cookies',
  'cookie-policy',
  'cookie-settings',
  'imprint',
  'impressum',
  'disclaimer',
  'gdpr',
  'rgpd',
  'dmca',
  'license',
  'licenses',
  'copyright',
  'security',
  'accessibility',
  'aviso-legal',
  'privacidad',
  'politica-de-privacidad',
  'terminos',
  'terminos-y-condiciones',
  'condiciones',
  'politica-de-cookies',
  'accesibilidad'
];

const SITE_SLUGS = [
  'about',
  'contact',
  'help',
  'support',
  'faq',
  'status',
  'pricing',
  'blog',
  'docs',
  'changelog',
  'trust',
  'sitemap',
  'robots',
  'health'
];

export const RESERVED_LINK_SLUGS: ReadonlySet<string> = new Set([
  ...APP_SLUGS,
  ...LEGAL_SLUGS,
  ...SITE_SLUGS
]);
