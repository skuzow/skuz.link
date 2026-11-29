// One `pnpm lighthouse` at a time per checkout: every run rebuilds into the
// same work folder and clears the same reports, so a second run would pull
// the build and the reports out from under the first.
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORK_DIR } from './paths.mjs';

const LOCK_FILE = join(WORK_DIR, 'run.lock');

const isRunning = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // it exists, but belongs to another user
    return error.code === 'EPERM';
  }
};

// Throws when another run holds the lock. A lock left by a run that died is
// taken over
export function takeLock() {
  mkdirSync(WORK_DIR, { recursive: true });
  try {
    writeFileSync(LOCK_FILE, String(process.pid), { flag: 'wx' });
    return;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const holder = Number(readFileSync(LOCK_FILE, 'utf8'));
  if (holder && holder !== process.pid && isRunning(holder))
    throw new Error(
      `Another pnpm lighthouse is running in this checkout (process ${holder}). Wait for it to end, or stop it, and run this again.`
    );
  writeFileSync(LOCK_FILE, String(process.pid));
}

// Synchronous, for process exit. Leaves a lock another run holds
export function releaseLock() {
  try {
    if (Number(readFileSync(LOCK_FILE, 'utf8')) === process.pid)
      unlinkSync(LOCK_FILE);
  } catch {
    // never taken, or already gone
  }
}
