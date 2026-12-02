import * as SQLite from 'expo-sqlite';

import { MIGRATIONS } from './schema';

export type Database = SQLite.SQLiteDatabase;

let dbPromise: Promise<Database> | null = null;

/** Opens the local cache and applies pending migrations (tracked with PRAGMA user_version). */
export function getDb(): Promise<Database> {
  dbPromise ??= (async () => {
    const db = await SQLite.openDatabaseAsync('insightvault.db');
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await migrate(db);
    return db;
  })();
  return dbPromise;
}

export async function migrate(db: Database): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]!);
      // PRAGMA can't take bound parameters; version is a trusted integer.
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
