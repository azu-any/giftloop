import { drizzle } from 'drizzle-orm/d1';
import type { AppDatabase } from './client.js';
import * as schema from './schema.js';

export function createD1Db(binding: D1Database): AppDatabase {
  return drizzle(binding, { schema }) as unknown as AppDatabase;
}
