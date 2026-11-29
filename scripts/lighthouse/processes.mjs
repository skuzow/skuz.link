// The processes `pnpm lighthouse` starts. It stops only those: each server,
// and each command run with `group`, runs in a process group of its own, so
// stopping it also ends what it spawned, such as wrangler's workerd or
// Lighthouse CI's Lighthouse, and nothing else on the machine.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';

// the process groups of the commands still running, for process exit
const runningGroups = new Set();

const signalGroup = (pid, name) => {
  try {
    process.kill(-pid, name);
  } catch {
    // the group has already gone
  }
};

// for process exit, where nothing can be awaited
export const killRunningGroups = () => {
  for (const pid of runningGroups) signalGroup(pid, 'SIGKILL');
};

export class CommandError extends Error {
  constructor(message, output) {
    super(message);
    this.output = output;
  }
}

// Runs a command to its end and resolves with what it printed. `onOutput`
// sees the output as it comes. With `group`, the command runs in a process
// group of its own, and stopping it also stops what it started
export function run(
  command,
  args,
  { cwd, env, signal, timeout, killSignal = 'SIGTERM', group, onOutput } = {}
) {
  signal?.throwIfAborted();

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      detached: Boolean(group),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    if (group && child.pid) runningGroups.add(child.pid);
    const kill = (name) =>
      group ? signalGroup(child.pid, name) : child.kill(name);

    let output = '';
    const collect = (chunk) => {
      output += chunk;
      onOutput?.(String(chunk));
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);

    let failure;
    let forceTimer;
    const stop = (reason) => {
      failure ??= reason;
      kill(killSignal);
      // a child that ignores the polite signal doesn't hold everything up
      forceTimer ??= setTimeout(() => kill('SIGKILL'), 10_000);
    };
    const onAbort = () => stop(signal.reason);
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer =
      timeout &&
      setTimeout(
        () =>
          stop(
            new CommandError(
              `${command} took longer than ${timeout / 1000} s`,
              output
            )
          ),
        timeout
      );

    child.once('error', (error) => {
      failure ??= error;
    });
    child.once('close', (code) => {
      runningGroups.delete(child.pid);
      clearTimeout(timer);
      clearTimeout(forceTimer);
      signal?.removeEventListener('abort', onAbort);

      if (failure) reject(failure);
      else if (code === 0) resolve(output);
      else
        reject(
          new CommandError(`${command} ${args[0]} exited with ${code}`, output)
        );
    });
  });
}

// Starts a server in a process group of its own, logging to `logFile`
export function startServer(command, args, { cwd, env, logFile }) {
  const log = openSync(logFile, 'w');
  const child = spawn(command, args, {
    cwd,
    env,
    detached: true,
    stdio: ['ignore', log, log]
  });
  closeSync(log);

  let spawnError;
  child.once('error', (error) => {
    spawnError = error;
  });
  // rejects when the spawn fails, which `running()` already reports
  const exited = once(child, 'close').catch(() => {});

  const running = () =>
    !spawnError && child.exitCode === null && child.signalCode === null;

  return {
    running,
    async stop() {
      if (running()) {
        signalGroup(child.pid, 'SIGTERM');
        const timer = setTimeout(
          () => signalGroup(child.pid, 'SIGKILL'),
          10_000
        );
        await exited;
        clearTimeout(timer);
      }
      // anything of the group that outlived its leader
      signalGroup(child.pid, 'SIGKILL');
    },
    // for process exit, where nothing can be awaited
    kill() {
      if (child.pid) signalGroup(child.pid, 'SIGKILL');
    }
  };
}
