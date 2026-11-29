// Judges the runs against the rules and prints the result. Performance
// passes on the median run. Accessibility, in both themes, Best Practices
// and SEO must be 100 on every run. A run that fails to measure fails its
// address and form factor.
import { CATEGORIES } from './run-lighthouse.mjs';

const CATEGORY_NAMES = {
  performance: 'Performance',
  accessibility: 'Accessibility',
  'best-practices': 'Best Practices',
  seo: 'SEO'
};

const MAX_ELEMENTS = 10;

const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const name = key(item);
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return groups;
};

// with 5 runs the third, and the lower middle one if a run failed to measure
const medianRun = (runs) =>
  runs.toSorted((a, b) => a.scores.performance - b.scores.performance)[
    Math.floor((runs.length - 1) / 2)
  ];

// the lowest score, or none if a run is missing
const lowestOfEveryRun = (category, runs) => {
  const measured = runs.filter((run) => !run.error);
  const score =
    measured.length && measured.length === runs.length
      ? Math.min(...measured.map((run) => run.scores[category]))
      : null;
  return { score, pass: score === 100 };
};

const judgePair = (runs, performanceGated) => {
  const light = runs.filter((run) => run.theme === 'light');
  const dark = runs.filter((run) => run.theme === 'dark');
  const measuredLight = light.filter((run) => !run.error);
  const median = measuredLight.length ? medianRun(measuredLight) : undefined;
  const performanceScore = median?.scores.performance ?? null;

  const cells = {
    performance: {
      score: performanceScore,
      pass: !performanceGated || performanceScore === 100
    },
    accessibility: lowestOfEveryRun('accessibility', light),
    accessibilityDark: lowestOfEveryRun('accessibility', dark),
    bestPractices: lowestOfEveryRun('best-practices', light),
    seo: lowestOfEveryRun('seo', light)
  };
  const errors = runs.filter((run) => run.error);

  return {
    address: runs[0].address,
    formFactor: runs[0].formFactor,
    ...cells,
    metrics: median?.metrics,
    median,
    errors,
    failed:
      errors.length > 0 || !Object.values(cells).every((cell) => cell.pass)
  };
};

const collectAudits = (rows, performanceGated) => {
  const audits = new Map();
  const note = (audit, address, label) => {
    const key = `${audit.category} ${audit.id}`;
    const entry = audits.get(key) ?? {
      ...audit,
      places: new Map(),
      elements: new Set()
    };
    entry.places.set(
      address,
      new Set([...(entry.places.get(address) ?? []), label])
    );
    for (const element of audit.elements) entry.elements.add(element);
    audits.set(key, entry);
  };

  for (const row of rows) {
    for (const run of row.runs) {
      if (run.error) continue;
      const label =
        run.theme === 'dark' ? `${row.formFactor} dark` : row.formFactor;
      for (const audit of run.audits)
        if (audit.category !== 'performance') note(audit, row.address, label);
    }
    // only the median run's, and only when Performance fails the pair
    if (performanceGated && !row.performance.pass && row.median)
      for (const audit of row.median.audits)
        if (audit.category === 'performance')
          note(audit, row.address, row.formFactor);
  }

  return [...audits.values()].sort(
    (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)
  );
};

export function judge(results, { performanceGated }) {
  const rows = [
    ...groupBy(results, (run) => `${run.address} ${run.formFactor}`).values()
  ].map((runs) => ({ ...judgePair(runs, performanceGated), runs }));

  return {
    rows,
    audits: collectAudits(rows, performanceGated),
    failed: rows.filter((row) => row.failed).length
  };
}

const formatCell = ({ score, pass }) =>
  score === null ? '–' : `${score}${pass ? '' : ' ✗'}`;

// a Markdown table, so it reads in a terminal and pastes into GitHub
const table = (rows) => {
  const columns = [
    ['Address', 'left'],
    ['Form factor', 'left'],
    ['Perf', 'right'],
    ['LCP', 'right'],
    ['TBT', 'right'],
    ['CLS', 'right'],
    ['A11y', 'right'],
    ['A11y dark', 'right'],
    ['BP', 'right'],
    ['SEO', 'right']
  ];
  const body = rows.map((row) => [
    row.address,
    row.formFactor,
    formatCell(row.performance),
    row.metrics?.lcp ?? '–',
    row.metrics?.tbt ?? '–',
    row.metrics?.cls ?? '–',
    formatCell(row.accessibility),
    formatCell(row.accessibilityDark),
    formatCell(row.bestPractices),
    formatCell(row.seo)
  ]);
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

const formatPlaces = (places) =>
  [...places]
    .map(([address, labels]) => `${address} (${[...labels].join(', ')})`)
    .join(', ');

const formatAudit = (audit) => {
  const notes = [
    audit.id,
    ...(audit.scored ? [] : ['unscored']),
    ...(audit.category === 'performance' ? ['median run'] : [])
  ];
  const elements = [...audit.elements];
  return [
    `${CATEGORY_NAMES[audit.category]}: ${audit.title} (${notes.join(', ')})`,
    `  on ${formatPlaces(audit.places)}`,
    ...elements.slice(0, MAX_ELEMENTS).map((element) => `  - ${element}`),
    ...(elements.length > MAX_ELEMENTS
      ? [`  - … and ${elements.length - MAX_ELEMENTS} more`]
      : [])
  ].join('\n');
};

export function printReport(
  { rows, audits, failed },
  { log, runs, performanceGated, reportsDir }
) {
  log('');
  log(
    runs === 1
      ? 'One run per address and form factor.'
      : `Perf is the median of ${runs} runs, with that run's LCP, TBT and CLS. The other scores are the lowest of their runs.`
  );
  if (!performanceGated) log('Performance is report-only: it never fails.');
  log('');
  log(table(rows));

  const errors = rows.flatMap((row) => row.errors);
  if (errors.length) {
    log('\nRuns that failed to measure\n');
    for (const run of errors)
      log(
        `- ${run.address} ${run.formFactor} ${run.theme} run ${run.run}: ${run.error}`
      );
  }

  if (audits.length) {
    log('\nFailing audits');
    for (const audit of audits) log(`\n${formatAudit(audit)}`);
  }

  log(`\nThe Lighthouse reports are in ${reportsDir}`);
  log(
    failed
      ? `\n✗ ${failed} of ${rows.length} address and form factor pairs fail.`
      : `\n✓ All ${rows.length} address and form factor pairs pass.`
  );
}
