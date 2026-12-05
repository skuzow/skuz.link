// `pnpm lighthouse`: guards Accessibility, Best Practices and SEO on the
// public pages, and checks robots.txt and the sitemap. `--performance`
// measures Performance instead. See USAGE below.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkCrawlFiles } from './crawl.mjs';
import { fetchRaw } from './fetch-raw.mjs';
import { startLocalSite } from './local-site.mjs';
import { REPORTS_DIR } from './paths.mjs';
import { CATEGORIES, printPerformanceReport, printReport } from './report.mjs';
import { killChromes, runPool } from './run-pool.mjs';

// each public page as its English and its Spanish address
const PAGES = [
  { en: '/', es: '/es' },
  { en: '/login', es: '/es/login' },
  { en: '/legal-notice', es: '/es/aviso-legal' },
  { en: '/privacy', es: '/es/privacidad' },
  { en: '/terms', es: '/es/terminos' }
];

const ADDRESSES = [...PAGES.map(({ en }) => en), ...PAGES.map(({ es }) => es)];

// the light theme gets the three categories, the dark one Accessibility
const THEMES = { light: CATEGORIES, dark: ['accessibility'] };

const FORM_FACTORS = ['mobile', 'desktop'];

// a Performance run below 100 gets this many more, and passes on the median
const PERFORMANCE_RETRIES = 2;

const USAGE = `Usage: pnpm lighthouse [options]

Builds the app for production, serves it as Cloudflare does and runs
Lighthouse with its default mobile settings on the ${ADDRESSES.length} public addresses:
one run in the light theme for Accessibility, Best Practices and SEO, and
one in the dark theme for Accessibility, over up to 4 headless Chromes. Every
run must score 100. It also checks robots.txt and the sitemap.

With --performance it measures Performance only, in the light theme: one run
per address on mobile (Lighthouse's defaults) and one on desktop (its desktop
preset), one at a time in one Chrome. A run below 100 gets ${PERFORMANCE_RETRIES} more, and
the median of the 3 must be 100. CI doesn't run it.

Options:
  --performance       measure Performance instead of the guard's categories
  --only <addresses>  only these addresses, comma-separated: --only /,/es
  --url <url>         measure another server, such as https://skuz.link, with no build
  --help              show this help`;

class UsageError extends Error {}

const parseUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new UsageError('--url needs a URL, such as https://skuz.link');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.href !== `${url.origin}/`
  )
    throw new UsageError(
      '--url takes a server address with no path, such as https://skuz.link'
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
    // `pnpm lighthouse -- --only /` passes the separator on
    args: argv[0] === '--' ? argv.slice(1) : argv,
    options: {
      only: { type: 'string' },
      url: { type: 'string' },
      performance: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false }
    }
  });
  return {
    help: values.help,
    performance: values.performance,
    addresses: values.only === undefined ? ADDRESSES : parseOnly(values.only),
    url: values.url === undefined ? undefined : parseUrl(values.url)
  };
};

// Lighthouse audits neither an error page nor a redirect's target as the
// page asked for. Sent with the encodings Chrome accepts, so it gets what
// Lighthouse gets
const checkAddresses = async (origin, addresses, log) => {
  const problems = [];
  let landing;
  for (const address of addresses) {
    const response = await fetchRaw(new URL(address, origin).href, {
      headers: {
        'accept-encoding': 'gzip, deflate, br, zstd',
        'accept-language': 'en-US'
      }
    });
    landing ??= { address, ...response };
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

  log(
    `All ${addresses.length} addresses answer 200, compressed. The HTML of ${landing.address} arrives at ${(landing.bytes / 1000).toFixed(1)} KB (${landing.encoding}).`
  );
};

const reportName = ({ address, theme, formFactor }, attempt) =>
  `${address === '/' ? 'landing' : address.slice(1).replaceAll('/', '-')}-${formFactor ? `performance-${formFactor}-${attempt}` : theme}.html`;

const describeScores = (run) =>
  run.error
    ? `couldn't measure: ${run.error}`
    : run.categories
        .map((category) => `${category} ${run.scores[category]}`)
        .join(' · ');

const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const describePerformance = (job) => {
  if (job.error) return `couldn't measure: ${job.error}`;
  const scores = job.runs.map((run) => run.scores.performance);
  return job.runs.length > 1
    ? `performance ${scores.join(', ')}, median ${job.score}`
    : `performance ${job.score}`;
};

// one Chrome, one run at a time, so no run slows another's timings
const measurePerformance = async ({ origin, addresses, log, signal }) => {
  const jobs = FORM_FACTORS.flatMap((formFactor) =>
    addresses.map((address) => ({
      address,
      formFactor,
      theme: 'light',
      categories: ['performance']
    }))
  );

  let done = 0;
  const width = String(jobs.length).length;
  const measure = async (job, runOnce) => {
    const run = async (attempt) => {
      const once = () =>
        runOnce({
          url: new URL(job.address, origin).href,
          categories: job.categories,
          formFactor: job.formFactor,
          reportPath: join(REPORTS_DIR, reportName(job, attempt))
        });
      let result = await once();
      // a run that fails to measure is more often Chrome than the page
      if (result.error && !signal.aborted) {
        log(
          `${job.address} (${job.formFactor}): ${result.error}, trying once more`
        );
        result = await once();
      }
      return result;
    };

    job.runs = [];
    for (let attempt = 1; ; attempt += 1) {
      const result = await run(attempt);
      if (signal.aborted) return;
      if (result.error) {
        job.error = result.error;
        break;
      }
      job.runs.push(result);
      // a first run at 100 passes alone; a miss gets all its reruns, so the
      // median is of 3
      const passed = result.scores.performance === 100;
      if ((attempt === 1 && passed) || attempt > PERFORMANCE_RETRIES) break;
      if (attempt === 1)
        log(
          `${job.address} (${job.formFactor}): performance ${result.scores.performance}, ${PERFORMANCE_RETRIES} more runs`
        );
    }
    if (!job.error) {
      job.score = median(job.runs.map((run) => run.scores.performance));
      // the run whose score is the median stands for the address
      job.median = job.runs.find((run) => run.scores.performance === job.score);
    }
    done += 1;
    log(
      `[${String(done).padStart(width)}/${jobs.length}] ${job.address} (${job.formFactor}): ${describePerformance(job)}`
    );
  };

  await runPool(jobs, { measure, signal, maxChromes: 1 });
  signal.throwIfAborted();
  return jobs;
};

const measureAll = async ({ origin, addresses, log, signal }) => {
  const jobs = Object.entries(THEMES).flatMap(([theme, categories]) =>
    addresses.map((address) => ({ address, theme, categories }))
  );

  let done = 0;
  const width = String(jobs.length).length;
  const measure = async (job, runOnce) => {
    const run = () =>
      runOnce({
        url: new URL(job.address, origin).href,
        categories: job.categories,
        reportPath: join(REPORTS_DIR, reportName(job))
      });
    let result = await run();
    // stopped: the run was cut off, not measured
    if (signal.aborted) return;
    // a run that fails to measure is more often Chrome than the page
    if (result.error && !signal.aborted) {
      log(`${job.address} (${job.theme}): ${result.error}, trying once more`);
      result = await run();
    }
    Object.assign(job, result);
    done += 1;
    log(
      `[${String(done).padStart(width)}/${jobs.length}] ${job.address} (${job.theme}): ${describeScores(job)}`
    );
  };

  const chromes = await runPool(jobs, { measure, signal });
  log(`Ran ${jobs.length} runs over ${chromes} Chromes.`);
  signal.throwIfAborted();
  return jobs;
};

// the site being measured, stopped on the way out
let site;

const main = async (signal) => {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  const log = (line) => console.log(line);
  const started = performance.now();

  site = options.url
    ? { origin: options.url, stop: async () => {}, kill: () => {} }
    : await startLocalSite({ log, signal });
  try {
    await checkAddresses(site.origin, options.addresses, log);

    await rm(REPORTS_DIR, { recursive: true, force: true });
    await mkdir(REPORTS_DIR, { recursive: true });
    if (options.performance) {
      log(
        `Measuring Performance on ${options.addresses.length} addresses, on mobile and desktop, one run at a time.`
      );
      const jobs = await measurePerformance({
        ...options,
        origin: site.origin,
        log,
        signal
      });
      const failed = printPerformanceReport(jobs, { log });
      log(`Took ${Math.round((performance.now() - started) / 1000)} s.`);
      return failed ? 1 : 0;
    }

    log(
      `Running Lighthouse on ${options.addresses.length} addresses: the light theme for ${CATEGORIES.join(', ')}, the dark theme for accessibility.`
    );
    const runs = await measureAll({
      ...options,
      origin: site.origin,
      log,
      signal
    });
    const checks = await checkCrawlFiles(site.origin, PAGES);

    const failed = printReport({ runs, checks }, { log });
    log(`Took ${Math.round((performance.now() - started) / 1000)} s.`);
    return failed ? 1 : 0;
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
process.on('exit', () => {
  killChromes();
  site?.kill();
});

try {
  const code = await main(controller.signal);
  if (!controller.signal.aborted) process.exitCode = code;
} catch (error) {
  if (controller.signal.aborted) console.error('\nStopped.');
  else {
    if (
      error instanceof UsageError ||
      error.code?.startsWith?.('ERR_PARSE_ARGS')
    )
      console.error(`${error.message}\n\n${USAGE}`);
    else
      console.error(error.output ? `${error.message}\n${error.output}` : error);
    process.exitCode = 2;
  }
}
