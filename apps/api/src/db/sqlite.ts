import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AppDatabase, AppSchema } from './client.js';
import * as schema from './schema.js';

export interface SqliteConnection {
  client: Client;
  db: AppDatabase;
  rawDb: LibSQLDatabase<AppSchema>;
  close: () => void;
}

export async function createSqliteDb(url: string): Promise<SqliteConnection> {
  const client = createClient({ url });
  await client.execute('PRAGMA foreign_keys = ON;');
  if (url.startsWith('file:')) {
    await client.execute('PRAGMA journal_mode = WAL;');
  }

  const rawDb = drizzle(client, { schema });

  return {
    client,
    db: rawDb as unknown as AppDatabase,
    rawDb,
    close: () => client.close(),
  };
}

export async function runSqliteMigrations(
  conn: SqliteConnection,
  migrationsFolder?: string,
): Promise<void> {
  const defaultFolder = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../drizzle',
  );
  await migrate(conn.rawDb, {
    migrationsFolder: migrationsFolder ?? defaultFolder,
  });
}
