import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  session,
  user as userTable
} from '#layers/auth/server/infrastructure/schema';
import { setupTestServer } from '~~/server/testing/server';

const server = await setupTestServer();

beforeEach(() => server.reset());

const grantAdminRole = (userId: string) =>
  server.db
    .update(userTable)
    .set({ role: 'admin' })
    .where(eq(userTable.id, userId));

describe('GET /api/auth/get-session', () => {
  it('finds the Session of a request without the Cloudflare context, as Nuxt sends its error page render on the Worker', async () => {
    const { user, headers } = await server.login();

    const response = await server.fetch('/api/auth/get-session', {
      headers,
      cloudflare: false
    });

    expect(await response.json()).toMatchObject({ user: { id: user.id } });
  });
});

describe('POST /api/auth/admin/impersonate-user', () => {
  // why: impersonation is the only way to create a Session through the production auth configuration without a Provider
  it('stores the CF-Connecting-IP address, not a forged x-forwarded-for, on the new Session', async () => {
    const { user: admin, headers } = await server.login();
    const { user: target } = await server.login();
    await grantAdminRole(admin.id);

    headers.set('cf-connecting-ip', '198.51.100.7');
    headers.set('x-forwarded-for', '203.0.113.66');

    const response = await server.fetch('/api/auth/admin/impersonate-user', {
      method: 'POST',
      headers,
      json: { userId: target.id }
    });

    expect(response.status).toBe(200);
    expect(
      await server.db
        .select({ ipAddress: session.ipAddress })
        .from(session)
        .where(eq(session.impersonatedBy, admin.id))
    ).toEqual([{ ipAddress: '198.51.100.7' }]);
  });
});
