// `pnpm lighthouse`: measures the public pages with Lighthouse, which must
// score 100 on each of them. See USAGE below for what it runs and the rules
// it applies.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { fetchRaw } from './fetch-raw.mjs';
import { startLocalSite } from './local-site.mjs';
import { REPORTS_DIR } from './paths.mjs';
import { CommandError } from './processes.mjs';
import { judge, printReport } from './report.mjs';
import { runLighthouse } from './run-lighthouse.mjs';

const ADDRESSES = [
  '/',
  '/login',
  '/legal-notice',
  '/privacy',
  '/terms',
  '/es',
  '/es/login',
  '/es/aviso-legal',
  '/es/privacidad',
  '/es/terminos'
];

const FORM_FACTORS = ['mobile', 'desktop'];

const RUNS = 5;

// the site being measured, stopped on the way out
let site;

const USAGE = `Usage: pnpm lighthouse [options]

Builds the app for production, serves it as Cloudflare does and runs
Lighthouse in headless Chrome on the ${ADDRESSES.length} public addresses, on mobile and
desktop. The light theme gets all four categories, ${RUNS} runs each, and the
dark theme one Accessibility run. Performance passes on the median run.
Accessibility, Best Practices and SEO must be 100 on every run.

Options:
  --quick                    one run per address and form factor, not ${RUNS}
  --only <addresses>         only these addresses, comma-separated: --only /,/es/login
  --site <url>               measure another site, such as https://skuz.link, with no build
  --performance-report-only  print Performance, but never fail on it
  --help                     show this help`;

class UsageError extends Error {}

const parseSite = (site) => {
  let url;
  try {
    url = new URL(site);
  } catch {
    throw new UsageError(`--site needs a URL, such as https://skuz.link`);
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.href !== `${url.origin}/`
  )
    throw new UsageError(
      `--site takes a site's address with no path, such as https://skuz.link`
    );
  return url.origin;
};

const parseOnly = (only) => {
  const addresses = only
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  const unknown = addresses.filter((address) => !ADDRESSES.includes(address));
  if (unknown.length || !addresses.length)
    throw new UsageError(
      `--only takes some of the public addresses: ${ADDRESSES.join(', ')}`
    );
  return ADDRESSES.filter((address) => addresses.includes(address));
};

const parseOptions = (argv) => {
  const { values } = parseArgs({
    // `pnpm lighthouse -- --quick` passes the separator on
    args: argv[0] === '--' ? argv.slice(1) : argv,
    options: {
      quick: { type: 'boolean', default: false },
      only: { type: 'string' },
      site: { type: 'string' },
      'performance-report-only': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false }
    }
  });

  return {
    help: values.help,
    runs: values.quick ? 1 : RUNS,
    addresses: values.only === undefined ? ADDRESSES : parseOnly(values.only),
    site: values.site === undefined ? undefined : parseSite(values.site),
    performanceGated: !values['performance-report-only']
  };
};

// Lighthouse audits neither an error page nor a redirect's target as the
// page asked for, and an uncompressed page sinks mobile Performance. Sent
// with the encodings Chrome accepts, so it gets what Lighthouse gets
const checkAddresses = async ({ origin, selfSigned }, addresses, log) => {
  const problems = [];
  let first;
  for (const address of addresses) {
    const response = await fetchRaw(new URL(address, origin).href, {
      headers: {
        'accept-encoding': 'gzip, deflate, br, zstd',
        'accept-language': 'en-US'
      },
      selfSigned
    });
    first ??= { address, ...response };
    if (response.status >= 300 && response.status < 400)
      problems.push(`${address} redirects to ${response.location}`);
    else if (response.status !== 200)
      problems.push(`${address} answers ${response.status}`);
    else if (!response.encoding)
      problems.push(`${address} arrives uncompressed`);
  }
  if (problems.length)
    throw new Error(
      `Lighthouse can't measure these addresses as they are served: ${problems.join('; ')}.`
    );

  const page = first.address === '/' ? 'the landing' : first.address;
  log(
    `All ${addresses.length} addresses answer 200, compressed. The HTML of ${page} arrives at ${(first.bytes / 1000).toFixed(1)} KB (${first.encoding}).`
  );
};

const reportName = ({ address, formFactor, theme, run }) =>
  `${address === '/' ? 'landing' : address.slice(1).replaceAll('/', '-')}-${formFactor}-${theme}-${run}.json`;

const describeRun = (step, runs) =>
  `${step.address} ${step.formFactor} ${step.theme}${step.theme === 'light' && runs > 1 ? ` ${step.run}/${runs}` : ''}`;

const describeScores = ({ scores }) =>
  [
    ['Perf', 'performance'],
    ['A11y', 'accessibility'],
    ['BP', 'best-practices'],
    ['SEO', 'seo']
  ]
    .filter(([, category]) => category in scores)
    .map(([name, category]) => `${name} ${scores[category]}`)
    .join(' · ');

const measure = async ({ site, addresses, runs, log, signal }) => {
  const plan = addresses.flatMap((address) =>
    FORM_FACTORS.flatMap((formFactor) => [
      ...Array.from({ length: runs }, (_, index) => ({
        address,
        formFactor,
        theme: 'light',
        run: index + 1
      })),
      { address, formFactor, theme: 'dark', run: 1 }
    ])
  );
  log(
    `Running Lighthouse on ${addresses.length} addresses, mobile and desktop: ${runs} ${runs === 1 ? 'run' : 'runs'} in the light theme and 1 Accessibility run in the dark one, ${plan.length} runs in all.`
  );

  const width = String(plan.length).length;
  const results = [];
  for (const [index, step] of plan.entries()) {
    const prefix = `[${String(index + 1).padStart(width)}/${plan.length}] ${describeRun(step, runs)}`;
    const measureOnce = () =>
      runLighthouse({
        ...step,
        url: new URL(step.address, site.origin).href,
        selfSigned: site.selfSigned,
        outputPath: join(REPORTS_DIR, reportName(step)),
        signal
      });

    let summary = await measureOnce();
    // a run that fails to measure is more often Chrome than the page
    if (summary.error) {
      log(`${prefix}: couldn't measure (${summary.error}), trying once more`);
      summary = await measureOnce();
    }

    results.push({ ...step, ...summary });
    log(
      `${prefix}: ${summary.error ? `couldn't measure: ${summary.error}` : describeScores(summary)}`
    );
  }
  return results;
};

const main = async (signal) => {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  const log = (line) => console.log(line);

  site = options.site
    ? { origin: options.site, stop: async () => {}, kill: () => {} }
    : await startLocalSite({ log, signal });
  try {
    await checkAddresses(site, options.addresses, log);

    await rm(REPORTS_DIR, { recursive: true, force: true });
    await mkdir(REPORTS_DIR, { recursive: true });
    const results = await measure({ ...options, site, log, signal });

    const verdict = judge(results, options);
    printReport(verdict, { ...options, log, reportsDir: REPORTS_DIR });
    return verdict.failed ? 1 : 0;
  } finally {
    await site.stop();
  }
};

const controller = new AbortController();
let stopping = false;
const stopOn = (code) => () => {
  // a second Ctrl+C doesn't wait for the cleanup
  if (stopping) process.exit(code);
  stopping = true;
  process.exitCode = code;
  controller.abort(new Error('Stopped'));
};
process.on('SIGINT', stopOn(130));
process.on('SIGTERM', stopOn(143));
// nothing it started outlives it, even when it crashes
process.on('exit', () => site?.kill());

try {
  process.exitCode = await main(controller.signal);
} catch (error) {
  if (controller.signal.aborted) console.error('\nStopped.');
  else {
    if (
      error instanceof UsageError ||
      error.code?.startsWith?.('ERR_PARSE_ARGS')
    )
      console.error(`${error.message}\n\n${USAGE}`);
    else {
      console.error(`\n${error.message}`);
      if (error instanceof CommandError && error.output)
        console.error(error.output.trim().split('\n').slice(-30).join('\n'));
    }
    process.exitCode = 1;
  }
}
