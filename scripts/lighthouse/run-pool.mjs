// Spreads the runs over up to 4 headless Chromes, one per CPU. Lighthouse
// can't run twice at once in one Chrome, so each Chrome runs its jobs one at
// a time, through a Lighthouse process of its own. The theme is a Chrome
// flag, so a Chrome that runs out of jobs in its theme is relaunched in the
// other one.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { launch } from 'chrome-launcher';
import { ROOT } from './paths.mjs';

const MAX_CHROMES = 4;

const WORKER = join(ROOT, 'scripts/lighthouse/worker.mjs');

const RUN_TIMEOUT = 3 * 60_000;

// Chrome's preferred colour scheme, which the app follows on a first visit
const COLOR_SCHEMES = { dark: 0, light: 1 };

// every Chrome open right now, closed on the way out
const chromes = new Set();

const chromeFlags = (theme) => [
  '--headless=new',
  // English, so `/` doesn't send a Spanish-speaking machine on to `/es`
  '--lang=en-US',
  `--blink-settings=preferredColorScheme=${COLOR_SCHEMES[theme]}`,
  // CI runners don't let Chrome build its sandbox
  ...(process.env.CI ? ['--no-sandbox'] : [])
];

const openChrome = async (theme) => {
  const chrome = await launch({
    chromeFlags: chromeFlags(theme),
    // the caller closes it, after stopping what else it started
    handleSIGINT: false,
    logLevel: 'silent'
  });
  chromes.add(chrome);
  return chrome;
};

const closeChrome = async (chrome) => {
  if (!chromes.delete(chrome)) return;
  await chrome.kill();
};

// for process exit, where nothing can be awaited. Chrome runs in a process
// group of its own, so this ends its helpers too
export function killChromes() {
  for (const chrome of chromes) {
    try {
      process.kill(-chrome.pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
  chromes.clear();
}

// A Lighthouse process that answers one job at a time. A job that runs out of
// time can't be cancelled inside Lighthouse, so its process is killed and the
// next job starts a fresh one; a late answer can't overlap a later run
const startRunner = () => {
  let child;
  let current;
  let stopped = false;

  const spawn = () => {
    const worker = fork(WORKER, [], {
      stdio: ['ignore', 'inherit', 'inherit', 'ipc']
    });
    // a killed process's late answer or exit is no longer this runner's
    worker.on('message', (answer) => {
      if (worker === child) current?.(answer);
    });
    worker.once('exit', () => {
      if (worker !== child) return;
      child = undefined;
      current?.({ error: 'the Lighthouse process stopped' });
    });
    return worker;
  };

  const kill = (signal) => {
    const running = child;
    child = undefined;
    running?.kill(signal);
  };

  return {
    measure: (job) =>
      new Promise((resolve) => {
        if (stopped)
          return resolve({ error: 'the Lighthouse process stopped' });
        child ??= spawn();
        let timer;
        const finish = (answer) => {
          clearTimeout(timer);
          current = undefined;
          resolve(answer);
        };
        timer = setTimeout(() => {
          kill('SIGKILL');
          finish({ error: `no result within ${RUN_TIMEOUT / 1000} s` });
        }, RUN_TIMEOUT);
        current = finish;
        child.send(job);
      }),
    stop: () => {
      stopped = true;
      kill('SIGTERM');
      current?.({ error: 'the Lighthouse process stopped' });
    }
  };
};

// `jobs` are { theme, ... }; `measure(job, runOnce)` runs one. `maxChromes`
// caps the Chromes, so 1 runs every job one at a time
export async function runPool(
  jobs,
  { measure, signal, maxChromes = MAX_CHROMES }
) {
  const queues = {
    light: jobs.filter((job) => job.theme === 'light'),
    dark: jobs.filter((job) => job.theme === 'dark')
  };
  const count = Math.min(maxChromes, availableParallelism(), jobs.length);
  // half the Chromes start on each theme; the lighter dark runs end first
  // and those Chromes move on to what's left of the light ones
  const themes = Array.from({ length: count }, (_, index) =>
    index % 2 === 0 || !queues.dark.length ? 'light' : 'dark'
  );

  const slot = async (startTheme) => {
    const runner = startRunner();
    // a run in progress ends at once, and the loop below stops
    signal.addEventListener('abort', runner.stop, { once: true });
    let theme = startTheme;
    let chrome;
    try {
      for (;;) {
        signal.throwIfAborted();
        if (!queues[theme].length) theme = theme === 'light' ? 'dark' : 'light';
        const job = queues[theme].shift();
        if (!job) return;
        if (chrome?.theme !== theme) {
          if (chrome) await closeChrome(chrome.instance);
          chrome = { theme, instance: await openChrome(theme) };
        }
        await measure(job, (run) =>
          runner.measure({ ...run, port: chrome.instance.port })
        );
      }
    } finally {
      signal.removeEventListener('abort', runner.stop);
      runner.stop();
      if (chrome) await closeChrome(chrome.instance);
    }
  };

  // every slot closes its Chrome before this returns, even when one fails
  const ends = await Promise.allSettled(themes.map(slot));
  const failure = ends.find((end) => end.status === 'rejected');
  if (failure) throw failure.reason;
  return count;
}
