// Prints the result: one table of address × theme × category, the crawl
// checks, then each failing audit with its elements. `--performance` gets a
// table of address × form factor, then what cost each miss its points.

export const CATEGORIES = ['accessibility', 'best-practices', 'seo'];

const CATEGORY_NAMES = {
  accessibility: 'Accessibility',
  'best-practices': 'Best Practices',
  seo: 'SEO'
};

const MAX_ELEMENTS = 10;

// a Markdown table, so it reads in a terminal and pastes into GitHub
const markdownTable = (columns, body) => {
  const widths = columns.map(([title], index) =>
    Math.max(title.length, 3, ...body.map((cells) => cells[index].length))
  );
  const line = (cells) =>
    `| ${cells
      .map((cell, index) =>
        columns[index][1] === 'left'
          ? cell.padEnd(widths[index])
          : cell.padStart(widths[index])
      )
      .join(' | ')} |`;
  const rule = `| ${widths
    .map((width, index) =>
      columns[index][1] === 'left'
        ? `:${'-'.repeat(width - 1)}`
        : `${'-'.repeat(width - 1)}:`
    )
    .join(' | ')} |`;
  return [line(columns.map(([title]) => title)), rule, ...body.map(line)].join(
    '\n'
  );
};

const cell = (run, category) => {
  if (!run.categories.includes(category)) return '–';
  if (run.error) return 'error ✗';
  const score = run.scores[category];
  return score === 100 ? '100' : `${score ?? '–'} ✗`;
};

export const runFailed = (run) =>
  Boolean(run.error) ||
  run.categories.some((category) => run.scores[category] !== 100);

const scoreTable = (runs) =>
  markdownTable(
    [
      ['Address', 'left'],
      ['Theme', 'left'],
      ['A11y', 'right'],
      ['BP', 'right'],
      ['SEO', 'right']
    ],
    runs.map((run) => [
      run.address,
      run.theme,
      ...CATEGORIES.map((category) => cell(run, category))
    ])
  );

const crawlTable = (checks) =>
  markdownTable(
    [
      ['Crawl check', 'left'],
      ['Result', 'left']
    ],
    checks.map((check) => [
      check.name,
      `${check.pass ? '✓' : '✗'}${check.detail ? ` ${check.detail}` : ''}`
    ])
  );

const collectAudits = (runs) => {
  const audits = new Map();
  for (const run of runs) {
    for (const audit of run.audits ?? []) {
      const key = `${audit.category} ${audit.id}`;
      const entry = audits.get(key) ?? {
        ...audit,
        places: new Set(),
        elements: new Set()
      };
      entry.places.add(`${run.address} (${run.theme})`);
      for (const element of audit.elements) entry.elements.add(element);
      audits.set(key, entry);
    }
  }
  return [...audits.values()].sort(
    (a, b) =>
      Number(b.scored) - Number(a.scored) ||
      CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)
  );
};

const formatAudit = (audit) => {
  const elements = [...audit.elements];
  return [
    `${CATEGORY_NAMES[audit.category]}: ${audit.title} (${audit.id}${audit.scored ? '' : ', unscored'})`,
    `  on ${[...audit.places].join(', ')}`,
    ...elements.slice(0, MAX_ELEMENTS).map((element) => `  - ${element}`),
    ...(elements.length > MAX_ELEMENTS
      ? [`  - … and ${elements.length - MAX_ELEMENTS} more`]
      : [])
  ].join('\n');
};

export function printReport({ runs, checks }, { log }) {
  log('');
  log(scoreTable(runs));
  log('');
  log(crawlTable(checks));

  const errors = runs.filter((run) => run.error);
  if (errors.length) {
    log('\nRuns that failed to measure\n');
    for (const run of errors)
      log(`- ${run.address} (${run.theme}): ${run.error}`);
  }

  const audits = collectAudits(runs);
  if (audits.length) {
    log('\nFailing audits');
    for (const audit of audits) log(`\n${formatAudit(audit)}`);
  }

  const reports = runs.filter((run) => run.reportPath);
  if (reports.length) {
    log('\nReports of the runs below 100\n');
    for (const run of reports) log(`- ${run.reportPath}`);
  }

  const failedRuns = runs.filter(runFailed).length;
  const failedChecks = checks.filter((check) => !check.pass).length;
  const failed = failedRuns + failedChecks;
  log(
    failed
      ? `\n✗ ${failedRuns} of ${runs.length} runs and ${failedChecks} of ${checks.length} crawl checks fail.`
      : `\n✓ All ${runs.length} runs score 100, and all ${checks.length} crawl checks pass.`
  );
  return failed > 0;
}

const formatMs = (value) =>
  value === null || value === undefined ? '–' : `${Math.round(value)} ms`;

const formatCls = (value) =>
  value === null || value === undefined ? '–' : value.toFixed(3);

const performanceTable = (jobs) =>
  markdownTable(
    [
      ['Address', 'left'],
      ['Device', 'left'],
      ['Runs', 'right'],
      ['Median', 'right'],
      ['LCP', 'right'],
      ['TBT', 'right'],
      ['CLS', 'right']
    ],
    jobs.map((job) => {
      if (job.error)
        return [job.address, job.formFactor, 'error', '✗', '–', '–', '–'];
      const { metrics } = job.median;
      return [
        job.address,
        job.formFactor,
        job.runs.map((run) => run.scores.performance).join(', '),
        // a run at 100 needs no median
        job.runs.length > 1
          ? `${job.score}${job.score === 100 ? '' : ' ✗'}`
          : '–',
        formatMs(metrics.lcp),
        formatMs(metrics.tbt),
        formatCls(metrics.cls)
      ];
    })
  );

const performanceFailed = (job) => Boolean(job.error) || job.score !== 100;

// `jobs` are { address, formFactor, runs, score, median } or { error }
export function printPerformanceReport(jobs, { log }) {
  log('');
  log(performanceTable(jobs));
  log('\nLCP, TBT and CLS are those of the median run.');

  const missed = jobs.filter((job) => !job.error && job.score !== 100);
  for (const job of missed) {
    const { lcpElement, costs, domSize } = job.median;
    log(`\n${job.address} (${job.formFactor}): Performance ${job.score}`);
    log(`  LCP element: ${lcpElement ?? 'not found'}`);
    if (domSize !== null) log(`  DOM size: ${domSize} elements`);
    for (const cost of costs) log(`  - ${cost.title} (${cost.cost})`);
  }

  const errors = jobs.filter((job) => job.error);
  if (errors.length) {
    log('\nRuns that failed to measure\n');
    for (const job of errors)
      log(`- ${job.address} (${job.formFactor}): ${job.error}`);
  }

  const reports = jobs.flatMap((job) =>
    (job.runs ?? []).flatMap((run) => (run.reportPath ? [run.reportPath] : []))
  );
  if (reports.length) {
    log('\nReports of the runs below 100\n');
    for (const report of reports) log(`- ${report}`);
  }

  const failed = jobs.filter(performanceFailed).length;
  log(
    failed
      ? `\n✗ ${failed} of ${jobs.length} addresses and devices stay below 100.`
      : `\n✓ All ${jobs.length} addresses and devices score 100 on Performance.`
  );
  return failed > 0;
}
