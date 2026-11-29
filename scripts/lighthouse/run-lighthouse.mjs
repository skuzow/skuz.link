// One Lighthouse run, through its CLI, so that every run gets a fresh
// headless Chrome. It boils the report down to what `pnpm lighthouse` judges
// and prints. The full report stays on disk for a closer look.
import { readFile, rm } from 'node:fs/promises';
import { bin } from './paths.mjs';
import { run } from './processes.mjs';

export const CATEGORIES = [
  'performance',
  'accessibility',
  'best-practices',
  'seo'
];

// Chrome's preferred colour scheme, which the app follows on a first visit
const COLOR_SCHEMES = { dark: 0, light: 1 };

// the modes Lighthouse marks as failed when the score is below 1
const SCORED_MODES = new Set(['binary', 'numeric', 'metricSavings']);

const MAX_ELEMENT_LENGTH = 160;

const clean = (text) => {
  const line = String(text).replace(/\s+/g, ' ').trim();
  return line.length > MAX_ELEMENT_LENGTH
    ? `${line.slice(0, MAX_ELEMENT_LENGTH - 1)}…`
    : line;
};

const describeItem = (item) => {
  const node =
    item.node ?? (item.source?.type === 'node' ? item.source : undefined);
  if (node?.snippet) return node.snippet;
  if (item.description) return item.description;
  if (item.source?.type === 'source-location')
    return `${item.source.url}:${item.source.line + 1}`;
  if (typeof item.source === 'string') return item.source;
  if (item.href !== undefined)
    return item.text ? `"${item.text}" → ${item.href}` : item.href;
  return item.url;
};

// the elements, links, sources or URLs an audit's details point at
const elementsOf = (details, elements = new Set()) => {
  for (const item of details?.items ?? []) {
    if (Array.isArray(item?.items)) elementsOf(item, elements);
    else if (item?.type === 'list-section') elementsOf(item.value, elements);
    else {
      const element = item && describeItem(item);
      if (element) elements.add(clean(element));
    }
  }
  return [...elements];
};

const toScore = (score) =>
  typeof score === 'number' ? Math.round(score * 100) : null;

// Accessibility keeps its unscored checks. Elsewhere only scored audits
// count, apart from Performance's diagnostics, which say why it scored low
const failingAudits = (report, categories) =>
  categories.flatMap((category) =>
    report.categories[category].auditRefs.flatMap((ref) => {
      const audit = report.audits[ref.id];
      const failed =
        typeof audit?.score === 'number' &&
        audit.score < 1 &&
        SCORED_MODES.has(audit.scoreDisplayMode);
      const listed =
        ref.weight > 0 ||
        category === 'accessibility' ||
        category === 'performance';
      if (!failed || !listed) return [];

      return [
        {
          category,
          id: ref.id,
          title: audit.title,
          scored: ref.weight > 0,
          elements: elementsOf(audit.details)
        }
      ];
    })
  );

const summarize = (report, url, categories) => {
  if (report.runtimeError)
    return {
      error: `${report.runtimeError.code}: ${report.runtimeError.message}`
    };
  if (report.finalDisplayedUrl !== url)
    return {
      error: `it redirected to ${report.finalDisplayedUrl}, so Lighthouse measured another page`
    };

  const missing = categories.filter(
    (category) => typeof report.categories[category]?.score !== 'number'
  );
  if (missing.length) return { error: `no ${missing.join(', ')} score` };

  const display = (id) => report.audits[id]?.displayValue ?? '–';
  return {
    scores: Object.fromEntries(
      categories.map((category) => [
        category,
        toScore(report.categories[category].score)
      ])
    ),
    ...(categories.includes('performance') && {
      metrics: {
        lcp: display('largest-contentful-paint'),
        tbt: display('total-blocking-time'),
        cls: display('cumulative-layout-shift')
      }
    }),
    audits: failingAudits(report, categories)
  };
};

const lastLine = (text = '') => text.trim().split('\n').at(-1) || undefined;

// The light theme gets all four categories, and the dark one Accessibility
// `selfSigned` accepts the local site's throwaway certificate
export async function runLighthouse({
  url,
  formFactor,
  theme,
  selfSigned,
  outputPath,
  signal
}) {
  const categories = theme === 'dark' ? ['accessibility'] : CATEGORIES;
  const chromeFlags = [
    '--headless=new',
    // English, so `/` doesn't send a Spanish-speaking machine on to `/es`
    '--lang=en-US',
    '--accept-lang=en-US',
    `--blink-settings=preferredColorScheme=${COLOR_SCHEMES[theme]}`,
    ...(selfSigned ? ['--ignore-certificate-errors'] : [])
  ];
  const args = [
    url,
    '--quiet',
    '--output=json',
    `--output-path=${outputPath}`,
    `--only-categories=${categories.join(',')}`,
    '--disable-full-page-screenshot',
    `--chrome-flags=${chromeFlags.join(' ')}`,
    ...(formFactor === 'desktop' ? ['--preset=desktop'] : [])
  ];

  await rm(outputPath, { force: true });
  let failure;
  try {
    // on SIGINT, Lighthouse closes the Chrome it opened
    await run(bin('lighthouse'), args, {
      signal,
      timeout: 3 * 60_000,
      killSignal: 'SIGINT'
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    failure = lastLine(error.output) ?? error.message;
  }

  const report = await readFile(outputPath, 'utf8')
    .then(JSON.parse)
    .catch(() => undefined);
  if (!report) return { error: failure ?? 'Lighthouse wrote no report' };
  return summarize(report, url, categories);
}
