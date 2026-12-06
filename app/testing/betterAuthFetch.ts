import { vi } from 'vitest';

// why: better-auth calls fetch on an absolute URL, which registerEndpoint misses
export const stubBetterAuthFetch = () =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({}));
