import { createClient } from '@tursodatabase/serverless/compat';
import { readFileSync } from 'node:fs';

const splitSqlStatements = sql => sql
  .split('--> statement-breakpoint')
  .flatMap(part => part.split(/;\s*(?=(?:CREATE|INSERT|ALTER|UPDATE|DELETE|DROP)\b)/i))
  .map(statement => statement.trim())
  .filter(Boolean);

export async function openRemoteDatabase(migrationsOverride) {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.');
  // The serverless client accepts the libsql:// URL copied from Turso.
  const client = createClient({ url, authToken });
  try {
    await client.execute('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
    const migrations = migrationsOverride || JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8')).entries.map(({ tag }) => ({
      tag,
      commands: splitSqlStatements(readFileSync(new URL(`../drizzle/${tag}.sql`, import.meta.url), 'utf8'))
    }));
    for (const { tag, commands } of migrations) {
      const applied = await client.execute({ sql: 'SELECT name FROM schema_migrations WHERE name=?', args: [tag] });
      if (applied.rows.length) continue;
      const transaction = await client.transaction('write');
      try {
        for (const sql of commands) await transaction.execute(sql);
        await transaction.execute({ sql: 'INSERT INTO schema_migrations VALUES (?)', args: [tag] });
        await transaction.commit();
      } catch (error) { await transaction.rollback(); throw error; }
    }
    return {
      prepare(sql) {
        let args = [];
        return {
          bind(...values) { args = values.map(value => value === undefined ? null : value); return this; },
          async first() { const result = await client.execute({ sql, args }); return result.rows[0] || null; },
          async all() { const result = await client.execute({ sql, args }); return { results: result.rows }; },
          async run() { const result = await client.execute({ sql, args }); return { meta: { changes: result.rowsAffected } }; }
        };
      },
      close: () => client.close()
    };
  } catch (error) { client.close(); throw error; }
}
