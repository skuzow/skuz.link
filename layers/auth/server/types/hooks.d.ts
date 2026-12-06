import type { EventHandlerRequest, H3Event } from 'h3';

declare module 'nitropack/types' {
  interface NitroRuntimeHooks {
    'auth:user:deleting': (
      event: H3Event<EventHandlerRequest>,
      userId: string
    ) => void | Promise<void>;
  }
}
