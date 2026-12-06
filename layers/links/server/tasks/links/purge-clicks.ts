import { lt } from 'drizzle-orm';
import { getDB } from '#layers/base/server/platform/db';
import { clicks } from '#layers/links/server/infrastructure/schema';

const DAY_MS = 24 * 60 * 60 * 1000;
const CLICK_RETENTION_MS = 364 * DAY_MS;

export default defineTask({
  meta: {
    name: 'links:purge-clicks',
    description: 'Delete the Clicks older than 364 days'
  },
  async run() {
    const cutoff = new Date(Date.now() - CLICK_RETENTION_MS);

    await getDB().delete(clicks).where(lt(clicks.createdAt, cutoff));

    return { result: 'ok' };
  }
});
