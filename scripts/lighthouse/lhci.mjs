// Runs Lighthouse through Lighthouse CI, which starts a fresh headless Chrome
// for every run and judges the runs against the rules. Each form factor and
// theme gets a folder and a config of its own, because LHCI judges all the
// runs of an address together, whatever their settings.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPORTS_DIR, bin } from './paths.mjs';
import { CommandError, run } from './processes.mjs';
import { CATEGORIES, summarize } from './summarize.mjs';

// Chrome's preferred colour scheme, which the app follows on a first visit
const COLOR_SCHEMES = { dark: 0, light: 1 };

// LHCI keeps its runs here, under the folder it runs in
const LHCI_DIR = '.lighthouseci';

const categoriesOf = (theme) =>
  theme === 'dark' ? ['accessibility'] : CATEGORIES;

// Performance passes on the median run, which with one score per run is the
// median score. The rest must pass on every run. Report-only Performance
// only warns, which never fails
const assertions = (categories, performanceGated) =>
  Object.fromEntries(
    categories.map((category) => [
      `categories:${category}`,
      category === 'performance'
        ? [
            performanceGated ? 'error' : 'warn',
            { minScore: 1, aggregationMethod: 'median' }
          ]
        : ['error', { minScore: 1, aggregationMethod: 'pessimistic' }]
    ])
  );

// The LHCI config for one form factor and theme. `selfSigned` accepts the
// local site's throwaway certificate
const lhciConfig = ({
  formFactor,
  theme,
  runs,
  selfSigned,
  performanceGated
}) => {
  const categories = categoriesOf(theme);
  const chromeFlags = [
    // English, so `/` doesn't send a Spanish-speaking machine on to `/es`
    '--lang=en-US',
    '--accept-lang=en-US',
    `--blink-settings=preferredColorScheme=${COLOR_SCHEMES[theme]}`,
    ...(selfSigned ? ['--ignore-certificate-errors'] : [])
  ];
  return {
    ci: {
      collect: {
        numberOfRuns: theme === 'dark' ? 1 : runs,
        // LHCI adds --headless=new
        settings: {
          ...(formFactor === 'desktop' && { preset: 'desktop' }),
          onlyCategories: categories,
          disableFullPageScreenshot: true,
          chromeFlags: chromeFlags.join(' ')
        }
      },
      assert: { assertions: assertions(categories, performanceGated) }
    }
  };
};

const lastLine = (text = '') => text.trim().split('\n').at(-1) || undefined;

const addressOf = (url) => new URL(url).pathname;

// The runs of one form factor and theme. `collect` runs one address at a
// time, so an address that fails to measure, after LHCI's 3 tries, leaves
// the others
export function lhciRunner({ formFactor, theme, origin, signal, ...options }) {
  const dir = join(REPORTS_DIR, `${formFactor}-${theme}`);
  const configPath = join(dir, 'lighthouserc.json');
  const categories = categoriesOf(theme);
  const lhci = (command, args, extra) =>
    run(bin('lhci'), [command, `--config=${configPath}`, ...args], {
      cwd: dir,
      signal,
      // on SIGINT, Lighthouse closes the Chrome it opened
      killSignal: 'SIGINT',
      group: true,
      ...extra
    });

  const readRuns = async () => {
    const files = await readdir(join(dir, LHCI_DIR)).catch(() => []);
    const reports = await Promise.all(
      files
        .filter((file) => /^lhr-[\d-]+\.json$/.test(file))
        .sort()
        .map((file) =>
          readFile(join(dir, LHCI_DIR, file), 'utf8').then(JSON.parse)
        )
    );
    return reports.map((report) => ({
      address: addressOf(report.requestedUrl),
      formFactor,
      theme,
      ...summarize(report, categories)
    }));
  };

  const config = lhciConfig({ formFactor, theme, ...options });

  return {
    formFactor,
    theme,
    runsPerAddress: config.ci.collect.numberOfRuns,

    async prepare() {
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });
      await writeFile(configPath, JSON.stringify(config, null, 2));
    },

    // resolves with this address's runs, or the reason it couldn't measure
    async collect(address, { onOutput }) {
      const url = new URL(address, origin).href;
      try {
        await lhci('collect', ['--additive', `--url=${url}`], {
          timeout: 15 * 60_000,
          onOutput
        });
      } catch (error) {
        if (signal.aborted) throw error;
        return {
          error:
            (error instanceof CommandError && lastLine(error.output)) ||
            error.message
        };
      }
      const runs = (await readRuns()).filter((run) => run.address === address);
      return { runs };
    },

    // the assertions LHCI failed, each with its address, form factor,
    // theme, category and level
    async assert() {
      const resultsPath = join(dir, LHCI_DIR, 'assertion-results.json');
      await rm(resultsPath, { force: true });
      // it exits with 1 when an assertion fails, after it saved the results
      const failure = await lhci('assert', [], { timeout: 2 * 60_000 }).then(
        () => undefined,
        (error) => error
      );
      if (signal.aborted) throw failure ?? signal.reason;
      const saved = await readFile(resultsPath, 'utf8').catch(() => undefined);
      if (saved === undefined)
        throw failure ?? new Error('lhci assert saved no results');
      const results = JSON.parse(saved);
      return results
        .filter((result) => !result.passed && result.auditId === 'categories')
        .map((result) => ({
          address: addressOf(result.url),
          formFactor,
          theme,
          category: [result.auditProperty].flat()[0],
          level: result.level
        }));
    }
  };
}
