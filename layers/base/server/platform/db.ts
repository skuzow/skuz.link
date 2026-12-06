import type { EventHandlerRequest, H3Event } from 'h3';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { drizzle } from 'drizzle-orm/d1';
// why: the global __env__ declaration loads only through a module import, and lint bans triple-slash references
import type {} from '../types/bindings';

export type Database = DrizzleD1Database<Record<string, unknown>>;

export const getDB = (event?: H3Event<EventHandlerRequest>): Database => {
  // why: the Worker's scheduled handler has no request event, and keeps the bindings on globalThis
  const d1 = (event?.context.cloudflare?.env ?? globalThis.__env__)?.db;

  return drizzle((d1 ?? {}) as Parameters<typeof drizzle>[0]);
};

export const useDB = async (
  event: H3Event<EventHandlerRequest>
): Promise<Database> => {
  if (event.context.db) return event.context.db;

  const dbInstance = getDB(event);
  event.context.db = dbInstance;

  return dbInstance;
};
