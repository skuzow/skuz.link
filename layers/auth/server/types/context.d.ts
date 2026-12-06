import type { AuthSession } from '../current-user';

declare module 'h3' {
  interface H3EventContext {
    getAuthSession: () => Promise<AuthSession>;
    authSessionLookup?: Promise<AuthSession>;
  }
}
