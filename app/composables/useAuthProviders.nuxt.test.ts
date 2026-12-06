import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { toast } from 'vue-sonner';

import { stubBetterAuthFetch } from '#layers/auth/app/testing/betterAuthFetch';

vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() }
}));

const callbackURLs: string[] = [];
let signInFails = false;

beforeEach(() => {
  stubBetterAuthFetch({
    '/api/auth/sign-in/social': async (request) => {
      const body: { callbackURL: string } = await request.json();
      callbackURLs.push(body.callbackURL);

      return signInFails
        ? Response.json({ message: 'Provider down' }, { status: 400 })
        : Response.json({});
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  callbackURLs.length = 0;
  signInFails = false;
});

const mountUseAuthProviders = async (route = '/') => {
  let providers!: ReturnType<typeof useAuthProviders>;

  await mountSuspended(
    defineComponent({
      setup() {
        providers = useAuthProviders();

        return () => h('div');
      }
    }),
    { route }
  );

  return providers;
};

describe('useAuthProviders', () => {
  it('returns to the signed-in route after signing in with Google', async () => {
    const { loginWithGoogle } = await mountUseAuthProviders();

    await loginWithGoogle();

    expect(callbackURLs).toEqual(['/links']);
  });

  it('returns to the signed-in route in the current locale after signing in with GitHub', async () => {
    const { loginWithGithub } = await mountUseAuthProviders('/es');

    await loginWithGithub();

    expect(callbackURLs).toEqual(['/es/links']);
  });

  it('names GitHub in the toast of a failed sign-in', async () => {
    signInFails = true;
    const { loginWithGithub } = await mountUseAuthProviders();

    await loginWithGithub();

    expect(toast.error).toHaveBeenCalledWith(
      'Error signing in with GitHub',
      expect.objectContaining({ description: 'Provider down' })
    );
  });
});
