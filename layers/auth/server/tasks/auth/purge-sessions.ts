import { lt } from 'drizzle-orm';
import { session } from '#layers/auth/server/infrastructure/schema';
import { getDB } from '#layers/base/server/platform/db';

const DAY_MS = 24 * 60 * 60 * 1000;

const SESSION_RETENTION_MS = 29 * DAY_MS;

export default defineTask({
  meta: {
    name: 'auth:purge-sessions',
    description: 'Delete the Sessions that expired more than 29 days ago'
  },
  async run() {
    const cutoff = new Date(Date.now() - SESSION_RETENTION_MS);

    await getDB().delete(session).where(lt(session.expiresAt, cutoff));

    return { result: 'ok' };
  }
});
