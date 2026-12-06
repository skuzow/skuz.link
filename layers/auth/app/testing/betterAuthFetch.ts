import { vi } from 'vitest';

type BetterAuthRoute = (request: Request) => Response | Promise<Response>;

// why: better-auth calls fetch on an absolute URL, which registerEndpoint misses
export const stubBetterAuthFetch = (
  routes: Record<string, BetterAuthRoute> = {}
) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const route = routes[new URL(request.url).pathname];

    return route ? route(request) : Response.json({});
  });
