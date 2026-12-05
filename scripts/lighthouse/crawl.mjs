// The crawl checks: robots.txt and the sitemap, fetched from the server being
// measured. Each check answers { name, pass, detail }.
import { SITE_URL } from '../../layers/base/app/constants/site.constant.ts';

const PRIVATE = ['/links', '/es/links'];

const ALTERNATES = ['en', 'es', 'x-default'];

const get = async (url) => {
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000)
  });
  return {
    status: response.status,
    type: response.headers.get('content-type') ?? '',
    text: await response.text()
  };
};

// The rules of the group for `*`, Allow and Disallow, as RFC 9309 reads them
const parseRobots = (text) => {
  const groups = [];
  let group;
  let lastWasAgent = false;
  const sitemaps = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split('#')[0];
    const colon = line.indexOf(':');
    const name = line.slice(0, colon).trim().toLowerCase();
    if (colon < 0 || !/^[\w-]+$/.test(name)) continue;
    const value = line.slice(colon + 1).trim();

    if (name === 'sitemap') sitemaps.push(value);
    else if (name === 'user-agent') {
      if (!lastWasAgent) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    } else if ((name === 'allow' || name === 'disallow') && group)
      group.rules.push({ allow: name === 'allow', path: value });
    lastWasAgent = false;
  }

  const rules = groups
    .filter((entry) => entry.agents.includes('*'))
    .flatMap((entry) => entry.rules);
  return { rules, sitemaps };
};

const ruleMatches = (rule, path) => {
  if (!rule.path) return false;
  const anchored = rule.path.endsWith('$');
  const pattern = rule.path
    .replace(/\$$/, '')
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, String.raw`\$&`))
    .join('.*');
  return new RegExp(`^${pattern}${anchored ? '$' : ''}`).test(path);
};

// the longest matching rule wins, and Allow wins a tie
const isAllowed = (rules, path) => {
  const winner = rules
    .filter((rule) => ruleMatches(rule, path))
    .sort(
      (a, b) =>
        b.path.length - a.path.length || Number(b.allow) - Number(a.allow)
    )[0];
  return winner?.allow ?? true;
};

const list = (items) => items.join(', ');

// every build names the production address, whatever host serves it
const isOnSite = (url) => {
  try {
    return new URL(url).origin === new URL(SITE_URL).origin;
  } catch {
    return false;
  }
};

const checkRobots = ({ rules, sitemaps }, addresses) => {
  const blocked = addresses.filter((address) => !isAllowed(rules, address));
  const open = PRIVATE.filter((path) => isAllowed(rules, path));
  return [
    {
      name: `robots.txt allows the ${addresses.length} addresses`,
      pass: !blocked.length,
      detail: blocked.length ? `disallows ${list(blocked)}` : undefined
    },
    {
      name: `robots.txt keeps ${list(PRIVATE)} out`,
      pass: !open.length,
      detail: open.length ? `allows ${list(open)}` : undefined
    },
    {
      name: `robots.txt lists the sitemap on ${SITE_URL}`,
      pass: sitemaps.length > 0 && sitemaps.every(isOnSite),
      detail: sitemaps.length ? list(sitemaps) : 'no Sitemap line'
    }
  ];
};

const decode = (text) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');

const tagValues = (xml, tag) =>
  [
    ...xml.matchAll(new RegExp(String.raw`<${tag}>([\s\S]*?)</${tag}>`, 'g'))
  ].map(([, value]) => decode(value.trim()));

const attribute = (tag, name) =>
  decode(new RegExp(String.raw`\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

const pathOf = (url) => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};

// the <url> entries, with their full addresses, following a sitemap index to
// its sitemaps. `sitemaps` collects each sitemap address the index names
const readSitemap = async (url, origin, sitemaps, depth = 0) => {
  // the sitemap names the production address; fetch its path from the
  // server being measured
  const { status, type, text } = await get(new URL(pathOf(url), origin));
  if (status !== 200) throw new Error(`${pathOf(url)} answers ${status}`);
  if (!/xml/i.test(type) || !/^\s*(?:<\?xml[^>]*\?>\s*)?</.test(text))
    throw new Error(`${pathOf(url)} isn't XML (${type || 'no content type'})`);

  if (/<sitemapindex[\s>]/.test(text) && depth === 0) {
    const locs = tagValues(text, 'loc');
    sitemaps.push(...locs);
    const entries = await Promise.all(
      locs.map((loc) => readSitemap(loc, origin, sitemaps, 1))
    );
    return entries.flat();
  }
  if (!/<urlset[\s>]/.test(text))
    throw new Error(`${pathOf(url)} has no <urlset>`);

  return [...text.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
    loc: tagValues(entry, 'loc')[0] ?? '',
    alternates: Object.fromEntries(
      [...entry.matchAll(/<xhtml:link\b[^>]*>/g)]
        .filter(([tag]) => attribute(tag, 'rel') === 'alternate')
        .map(([tag]) => [attribute(tag, 'hreflang'), attribute(tag, 'href')])
    )
  }));
};

// the address each alternate of a page should name; x-default is English
const expectedAlternates = (page) => ({
  en: page.en,
  es: page.es,
  'x-default': page.en
});

const checkSitemap = (entries, sitemaps, pages) => {
  const addresses = pages.flatMap(({ en, es }) => [en, es]);
  const paths = entries.map((entry) => pathOf(entry.loc));
  const missing = addresses.filter((address) => !paths.includes(address));
  const extra = paths.filter(
    (path, index) => !addresses.includes(path) || paths.indexOf(path) !== index
  );
  const withoutAlternates = entries
    .filter((entry) => {
      const path = pathOf(entry.loc);
      const page = pages.find(({ en, es }) => en === path || es === path);
      // an address outside the list fails the check above
      if (!page) return false;
      const expected = expectedAlternates(page);
      return ALTERNATES.some(
        (language) =>
          pathOf(entry.alternates[language] ?? '') !== expected[language]
      );
    })
    .map((entry) => pathOf(entry.loc));
  const offSite = [
    ...sitemaps,
    ...entries.flatMap((entry) => [
      entry.loc,
      ...Object.values(entry.alternates)
    ])
  ].filter((url) => !isOnSite(url));

  return [
    {
      name: `The sitemap lists exactly the ${addresses.length} addresses`,
      pass: !missing.length && !extra.length,
      detail:
        [
          missing.length && `misses ${list(missing)}`,
          extra.length && `also lists ${list(extra)}`
        ]
          .filter(Boolean)
          .join('; ') || undefined
    },
    {
      name: `Each lists its own ${list(ALTERNATES)} alternates`,
      pass: !withoutAlternates.length,
      detail: withoutAlternates.length
        ? `missing or naming another page on ${list(withoutAlternates)}`
        : undefined
    },
    {
      name: `The sitemap names every address on ${SITE_URL}`,
      pass: !offSite.length,
      detail: offSite.length
        ? `names ${list([...new Set(offSite)])}`
        : undefined
    }
  ];
};

// `pages` are { en, es }: each public page's English and Spanish address
export async function checkCrawlFiles(origin, pages) {
  const addresses = pages.flatMap(({ en, es }) => [en, es]);
  const robots = await get(new URL('/robots.txt', origin)).catch((error) => ({
    error
  }));
  if (robots.error || robots.status !== 200)
    return [
      {
        name: 'robots.txt is served',
        pass: false,
        detail: robots.error?.message ?? `answers ${robots.status}`
      }
    ];

  const parsed = parseRobots(robots.text);
  const checks = [
    { name: 'robots.txt is served', pass: true },
    ...checkRobots(parsed, addresses)
  ];

  const sitemap = parsed.sitemaps[0] ?? '/sitemap.xml';
  try {
    const sitemaps = [];
    const entries = await readSitemap(sitemap, origin, sitemaps);
    checks.push(
      {
        name: 'The sitemap is served as XML',
        pass: true,
        detail: pathOf(sitemap)
      },
      ...checkSitemap(entries, sitemaps, pages)
    );
  } catch (error) {
    checks.push({
      name: 'The sitemap is served as XML',
      pass: false,
      detail: error.message
    });
  }
  return checks;
}
