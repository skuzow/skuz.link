// A Lighthouse runner, forked once per Chrome. Lighthouse keeps state per
// process, so each Chrome gets a process of its own. It runs the jobs it is
// sent one at a time, on the Chrome at the port each job names, and answers
// with what `pnpm lighthouse` judges and prints. The HTML report of a run
// below 100 is saved for a closer look.
import { writeFile } from 'node:fs/promises';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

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

// scored audits, and Accessibility's unscored checks too
const failingAudits = (lhr, categories) =>
  categories.flatMap((category) =>
    lhr.categories[category].auditRefs.flatMap((ref) => {
      const audit = lhr.audits[ref.id];
      const failed =
        typeof audit?.score === 'number' &&
        audit.score < 1 &&
        SCORED_MODES.has(audit.scoreDisplayMode);
      if (!failed || (ref.weight === 0 && category !== 'accessibility'))
        return [];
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

// the metrics `--performance` prints, as Lighthouse measured them
const METRICS = {
  lcp: 'largest-contentful-paint',
  tbt: 'total-blocking-time',
  cls: 'cumulative-layout-shift'
};

const MAX_COSTS = 6;

const findNode = (details) => {
  if (details?.type === 'node') return details;
  for (const item of details?.items ?? []) {
    const node = findNode(item);
    if (node) return node;
  }
};

const lcpElement = (lhr) => {
  const node = findNode(lhr.audits['lcp-breakdown-insight']?.details);
  return node && clean(node.snippet ?? node.selector ?? node.nodeLabel);
};

// what cost the Performance score: the metrics that lost points, by points
// lost, then the insights Lighthouse says would save the most
const performanceCosts = (lhr) => {
  const refs = lhr.categories.performance.auditRefs;
  const total = refs.reduce((sum, ref) => sum + ref.weight, 0);
  const metrics = refs.flatMap((ref) => {
    const audit = lhr.audits[ref.id];
    if (!ref.weight || typeof audit?.score !== 'number' || audit.score >= 1)
      return [];
    const points = (ref.weight * (1 - audit.score) * 100) / total;
    return [
      {
        title: `${audit.title}: ${audit.displayValue}`,
        cost: `−${points.toFixed(1)} points`,
        points
      }
    ];
  });
  const insights = refs.flatMap((ref) => {
    const audit = lhr.audits[ref.id];
    if (ref.weight || typeof audit?.score !== 'number' || audit.score >= 1)
      return [];
    const savings = audit.metricSavings ?? {};
    const ms = (savings.LCP ?? 0) + (savings.FCP ?? 0) + (savings.TBT ?? 0);
    const cls = savings.CLS ?? 0;
    if (!ms && !cls) return [];
    const cost = [
      ms && `saves ~${Math.round(ms)} ms`,
      cls && `saves ${cls.toFixed(3)} CLS`
    ]
      .filter(Boolean)
      .join(', ');
    return [
      {
        title: `${audit.title}${audit.displayValue ? `: ${audit.displayValue}` : ''} (${ref.id})`,
        cost,
        ms: ms + cls * 10_000
      }
    ];
  });
  return [
    ...metrics.sort((a, b) => b.points - a.points),
    ...insights.sort((a, b) => b.ms - a.ms).slice(0, MAX_COSTS)
  ].map(({ title, cost }) => ({ title, cost }));
};

const performanceDetails = (lhr) => ({
  metrics: Object.fromEntries(
    Object.entries(METRICS).map(([name, id]) => [
      name,
      lhr.audits[id]?.numericValue ?? null
    ])
  ),
  lcpElement: lcpElement(lhr),
  costs: performanceCosts(lhr),
  // the number of elements in the page
  domSize: lhr.audits['dom-size-insight']?.numericValue ?? null
});

const measure = async ({
  url,
  port,
  categories,
  reportPath,
  formFactor = 'mobile'
}) => {
  const result = await lighthouse(
    url,
    {
      port,
      output: 'html',
      logLevel: 'error',
      onlyCategories: categories,
      disableFullPageScreenshot: true,
      // Lighthouse's own list keeps cookies and local storage, so a Chrome
      // that ran `/es` before would see `/` redirect to `/es` by the locale
      // cookie. Every run starts as a first visit
      clearStorageTypes: [
        'file_systems',
        'shader_cache',
        'service_workers',
        'cache_storage',
        'cookies',
        'local_storage',
        'indexeddb'
      ]
    },
    // mobile is Lighthouse's default; desktop is its desktop preset
    formFactor === 'desktop' ? desktopConfig : undefined
  );
  const lhr = result?.lhr;
  if (!lhr) return { error: 'Lighthouse returned no result' };
  if (lhr.runtimeError)
    return { error: `${lhr.runtimeError.code}: ${lhr.runtimeError.message}` };
  if (lhr.finalDisplayedUrl !== url)
    return {
      error: `it redirected to ${lhr.finalDisplayedUrl}, so Lighthouse measured another page`
    };

  const scores = Object.fromEntries(
    categories.map((category) => {
      const score = lhr.categories[category]?.score;
      return [
        category,
        typeof score === 'number' ? Math.round(score * 100) : null
      ];
    })
  );
  const failed = Object.values(scores).some((score) => score !== 100);
  if (failed) await writeFile(reportPath, result.report);
  return {
    scores,
    ...(categories.includes('performance')
      ? performanceDetails(lhr)
      : { audits: failingAudits(lhr, categories) }),
    ...(failed && { reportPath })
  };
};

process.on('message', async (job) => {
  let answer;
  try {
    answer = await measure(job);
  } catch (error) {
    answer = { error: error.message };
  }
  process.send({ id: job.id, ...answer });
});

// the parent stops it with SIGTERM; a terminal's Ctrl+C reaches it too, and
// the parent closes the Chromes
for (const name of ['SIGINT', 'SIGTERM'])
  process.on(name, () => process.exit(0));
