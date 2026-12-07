/**
 * Applies pending database migrations (prisma/migrations) over Node's pg driver — the same job as
 * `prisma migrate deploy`, for hosts where Prisma's own connector can't reach the database (it
 * tries only IPv6 for dual-stack hosts such as Neon; Render has no IPv6). Records each migration in
 * Prisma's `_prisma_migrations` table exactly as Prisma does, so both tools stay interchangeable.
 *
 *   npx tsx scripts/migrate.ts      (reads DATABASE_URL)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

// Prisma's own advisory-lock key, so this never runs at the same time as `prisma migrate deploy`.
const PRISMA_MIGRATE_LOCK = 72707369;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const dir = path.join(process.cwd(), 'prisma', 'migrations');
  const names = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'migration.sql')))
    .map((d) => d.name)
    .sort();

  const db = new Client({ connectionString, connectionTimeoutMillis: 15_000 });
  await db.connect();
  try {
    await db.query('SELECT pg_advisory_lock($1)', [PRISMA_MIGRATE_LOCK]);
    await db.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY NOT NULL,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )`);
    const { rows } = await db.query<{ migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }>(
      'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"'
    );
    const failed = rows.filter((r) => !r.finished_at && !r.rolled_back_at).map((r) => r.migration_name);
    if (failed.length) throw new Error(`A previous migration did not finish: ${failed.join(', ')}. Fix it before deploying.`);
    const applied = new Set(rows.filter((r) => r.finished_at).map((r) => r.migration_name));

    const pending = names.filter((n) => !applied.has(n));
    console.log(`${names.length} migrations found, ${pending.length} to apply.`);
    for (const name of pending) {
      const sql = fs.readFileSync(path.join(dir, name, 'migration.sql'));
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');
      const id = crypto.randomUUID();
      await db.query('BEGIN');
      try {
        await db.query(sql.toString('utf8'));
        await db.query(
          `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
           VALUES ($1, $2, now(), $3, now(), 1)`,
          [id, checksum, name]
        );
        await db.query('COMMIT');
        console.log(`Applied ${name}`);
      } catch (err) {
        await db.query('ROLLBACK');
        throw new Error(`Migration ${name} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    console.log(pending.length ? 'All migrations applied.' : 'No pending migrations to apply.');
  } finally {
    await db.query('SELECT pg_advisory_unlock($1)', [PRISMA_MIGRATE_LOCK]).catch(() => undefined);
    await db.end();
  }
}

main().catch((err) => {
  // pg error messages carry no password; the connection string is never printed.
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
