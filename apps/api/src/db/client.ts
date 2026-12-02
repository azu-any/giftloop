import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema.js';

export type AppSchema = typeof schema;
export type AppDatabase = BaseSQLiteDatabase<'async', unknown, AppSchema>;
