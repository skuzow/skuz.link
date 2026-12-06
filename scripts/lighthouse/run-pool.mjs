import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { launch } from 'chrome-launcher';
import { ROOT } from './paths.mjs';
import { signalGroupIfAlive } from './processes.mjs';

const MAX_CHROMES = 4;

const WORKER = join(ROOT, 'scripts/lighthouse/worker.mjs');

const RUN_TIMEOUT = 3 * 60_000;

const BLINK_PREFERRED_COLOR_SCHEME = { dark: 0, light: 1 };

const openChromes = new Set();

const chromeFlags = (theme) => [
  '--headless=new',
  // why: @nuxtjs/i18n sends `/` on to `/es` when the browser's language is Spanish
  '--lang=en-US',
  `--blink-settings=preferredColorScheme=${BLINK_PREFERRED_COLOR_SCHEME[theme]}`,
  // why: CI runners don't let Chrome build its sandbox
  ...(process.env.CI ? ['--no-sandbox'] : [])
];

const openChrome = async (theme) => {
  const chrome = await launch({
    chromeFlags: chromeFlags(theme),
    // why: chrome-launcher otherwise exits the process on Ctrl+C before the local site stops
    handleSIGINT: false,
    logLevel: 'silent'
  });
  openChromes.add(chrome);
  return chrome;
};

const closeChrome = async (chrome) => {
  if (!openChromes.delete(chrome)) return;
  await chrome.kill();
};

export function killChromes() {
  for (const chrome of openChromes) signalGroupIfAlive(chrome.pid, 'SIGKILL');
  openChromes.clear();
}

const startRunner = () => {
  let child;
  let current;
  let stopped = false;

  const spawn = () => {
    const worker = fork(WORKER, [], {
      stdio: ['ignore', 'inherit', 'inherit', 'ipc']
    });
    const isStillThisRunners = () => worker === child;
    worker.on('message', (answer) => {
      if (isStillThisRunners()) current?.(answer);
    });
    worker.once('exit', () => {
      if (!isStillThisRunners()) return;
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

export async function runPool(
  jobs,
  { measure, signal, maxChromes = MAX_CHROMES }
) {
  const queues = {
    light: jobs.filter((job) => job.theme === 'light'),
    dark: jobs.filter((job) => job.theme === 'dark')
  };
  const count = Math.min(maxChromes, availableParallelism(), jobs.length);
  const halfLightHalfDark = Array.from({ length: count }, (_, index) =>
    index % 2 === 0 || !queues.dark.length ? 'light' : 'dark'
  );

  const slot = async (startTheme) => {
    const runner = startRunner();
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

  const ends = await Promise.allSettled(halfLightHalfDark.map(slot));
  const failure = ends.find((end) => end.status === 'rejected');
  if (failure) throw failure.reason;
  return count;
}
