import { lt } from 'drizzle-orm';
import { getDB } from '#layers/base/server/platform/db';
import { clicks } from '#layers/links/server/infrastructure/schema';

const DAY_MS = 24 * 60 * 60 * 1000;
const PROMISED_RETENTION_DAYS = 365;
const DAYS_BETWEEN_RUNS = 1;
const CLICK_RETENTION_MS =
  (PROMISED_RETENTION_DAYS - DAYS_BETWEEN_RUNS) * DAY_MS;

export default defineTask({
  meta: {
    name: 'links:purge-clicks',
    description: 'Delete the Clicks older than 364 days'
  },
  async run() {
    const cutoff = new Date(Date.now() - CLICK_RETENTION_MS);

    // why: the Worker's scheduled handler has no request event, and keeps the bindings on globalThis
    await getDB().delete(clicks).where(lt(clicks.createdAt, cutoff));

    return { result: 'ok' };
  }
});
