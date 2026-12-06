import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

// why: Nuxt's watcher skips `.cache`, so a running `nuxt dev` never notices this build
export const WORK_DIR = join(ROOT, '.cache/lighthouse');

export const REPORTS_DIR = join(WORK_DIR, 'reports');

export const bin = (name) => join(ROOT, 'node_modules/.bin', name);
