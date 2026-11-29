// Boils a Lighthouse report down to what `pnpm lighthouse` prints: the
// scores, LCP, TBT and CLS, and the failing audits with the elements they
// point at. The full report stays on disk for a closer look.
export const CATEGORIES = [
  'performance',
  'accessibility',
  'best-practices',
  'seo'
];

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

// `categories` are the ones the run measured
export const summarize = (report, categories) => {
  if (report.runtimeError)
    return {
      error: `${report.runtimeError.code}: ${report.runtimeError.message}`
    };
  if (report.finalDisplayedUrl !== report.requestedUrl)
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
