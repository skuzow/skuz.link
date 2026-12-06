import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';

export const signalGroupIfAlive = (pid, name) => {
  try {
    process.kill(-pid, name);
    return true;
  } catch {
    return false;
  }
};

export class CommandError extends Error {
  constructor(message, output) {
    super(message);
    this.output = output;
  }
}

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
    let killIfIgnoredTimer;
    const stop = (reason) => {
      failure ??= reason;
      child.kill(killSignal);
      killIfIgnoredTimer ??= setTimeout(() => child.kill('SIGKILL'), 10_000);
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
      clearTimeout(killIfIgnoredTimer);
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
  const exitedOrFailedToSpawn = once(child, 'close').catch(() => {});

  const running = () =>
    !spawnError && child.exitCode === null && child.signalCode === null;

  const signalGroup = (name) => signalGroupIfAlive(child.pid, name);

  return {
    running,
    async stop() {
      if (running()) {
        signalGroup('SIGTERM');
        const timer = setTimeout(() => signalGroup('SIGKILL'), 10_000);
        await exitedOrFailedToSpawn;
        clearTimeout(timer);
      }
      signalGroup('SIGKILL');
    },
    kill() {
      if (child.pid) signalGroup('SIGKILL');
    }
  };
}
