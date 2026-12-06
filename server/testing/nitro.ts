import type {
  NitroApp,
  NitroAppPlugin,
  NitroRuntimeHooks,
  Task
} from 'nitropack/types';

type HookName = keyof NitroRuntimeHooks;
type HookCallback = (...args: never[]) => unknown;

const registeredHooks = new Map<HookName, HookCallback[]>();

const testNitroApp = {
  hooks: {
    hook: (name: HookName, callback: HookCallback) => {
      registeredHooks.set(name, [
        ...(registeredHooks.get(name) ?? []),
        callback
      ]);
    },
    callHook: async (name: HookName, ...args: never[]) => {
      for (const callback of registeredHooks.get(name) ?? [])
        await callback(...args);
    },
    removeAllHooks: () => registeredHooks.clear()
  }
} as unknown as NitroApp;

export const useNitroApp = (): NitroApp => testNitroApp;

export const defineNitroPlugin = (plugin: NitroAppPlugin): NitroAppPlugin =>
  plugin;

export const defineTask = <RT = unknown>(task: Task<RT>): Task<RT> => task;
