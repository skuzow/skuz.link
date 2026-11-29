import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

// Everything `pnpm lighthouse` writes lives here: `.cache` is gitignored, and
// Nuxt's watcher skips it, so a running `nuxt dev` never notices the build
export const WORK_DIR = join(ROOT, '.cache/lighthouse');

export const REPORTS_DIR = join(WORK_DIR, 'reports');

export const bin = (name) => join(ROOT, 'node_modules/.bin', name);
