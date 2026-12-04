// The processes `pnpm lighthouse` starts. It stops only those: each server
// runs in a process group of its own, so stopping it also ends what it
// spawned, such as wrangler's workerd, and nothing else on the machine.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';

export class CommandError extends Error {
  constructor(message, output) {
    super(message);
    this.output = output;
  }
}

// Runs a command to its end and resolves with what it printed
export function run(
  command,
  args,
  { cwd, env, signal, timeout, killSignal = 'SIGTERM' } = {}
) {
  signal?.throwIfAborted();

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let output = '';
    const collect = (chunk) => {
      output += chunk;
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);

    let failure;
    let forceTimer;
    const stop = (reason) => {
      failure ??= reason;
      child.kill(killSignal);
      // a child that ignores the polite signal doesn't hold everything up
      forceTimer ??= setTimeout(() => child.kill('SIGKILL'), 10_000);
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

  const signalGroup = (name) => {
    try {
      process.kill(-child.pid, name);
    } catch {
      // the group has already gone
    }
  };

  return {
    running,
    async stop() {
      if (running()) {
        signalGroup('SIGTERM');
        const timer = setTimeout(() => signalGroup('SIGKILL'), 10_000);
        await exited;
        clearTimeout(timer);
      }
      // anything of the group that outlived its leader
      signalGroup('SIGKILL');
    },
    // for process exit, where nothing can be awaited
    kill() {
      if (child.pid) signalGroup('SIGKILL');
    }
  };
}
