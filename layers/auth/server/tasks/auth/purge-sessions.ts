import { lt } from 'drizzle-orm';
import { session } from '#layers/auth/server/infrastructure/schema';
import { getDB } from '#layers/base/server/platform/db';

const DAY_MS = 24 * 60 * 60 * 1000;

const PROMISED_RETENTION_DAYS = 30;

const DAYS_BETWEEN_RUNS = 1;

const SESSION_RETENTION_MS =
  (PROMISED_RETENTION_DAYS - DAYS_BETWEEN_RUNS) * DAY_MS;

export default defineTask({
  meta: {
    name: 'auth:purge-sessions',
    description: 'Delete the Sessions that expired more than 29 days ago'
  },
  async run() {
    const cutoff = new Date(Date.now() - SESSION_RETENTION_MS);

    // why: the Worker's scheduled handler has no event, its bindings live on globalThis
    await getDB().delete(session).where(lt(session.expiresAt, cutoff));

    return { result: 'ok' };
  }
});
