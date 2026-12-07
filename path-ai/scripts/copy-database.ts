/**
 * Copies every Path AI record from one PostgreSQL database to another — used to move off a
 * Render free database (which expires) to another provider. Works across PostgreSQL versions
 * because it copies through Prisma instead of pg_dump.
 *
 *   1. Put both addresses in .env.migrate.local (git-ignored), never in a chat or a command:
 *        OLD_DATABASE_URL="postgresql://...render.com/..."   (Render: External Database URL)
 *        NEW_DATABASE_URL="postgresql://...neon.tech/..."    (the new database, empty)
 *   2. npx tsx scripts/copy-database.ts
 *
 * It creates the tables in the new database, copies table by table (parents before children),
 * then compares row counts. It never prints either address. Safe to re-run: rows already copied
 * are skipped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Prisma, PrismaClient } from '@prisma/client';

function readSettings(): { oldUrl: string; newUrl: string } {
  const file = path.join(process.cwd(), '.env.migrate.local');
  if (!fs.existsSync(file)) throw new Error('Create .env.migrate.local with OLD_DATABASE_URL and NEW_DATABASE_URL first.');
  const vars: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m) vars[m[1]] = m[2].trim();
  }
  const oldUrl = vars.OLD_DATABASE_URL;
  const newUrl = vars.NEW_DATABASE_URL;
  if (!oldUrl || !newUrl) throw new Error('.env.migrate.local needs both OLD_DATABASE_URL and NEW_DATABASE_URL.');
  if (oldUrl === newUrl) throw new Error('OLD_DATABASE_URL and NEW_DATABASE_URL are the same database.');
  return { oldUrl, newUrl };
}

/** Models ordered so every model comes after the models it points to. */
function modelsInCopyOrder() {
  const models = Prisma.dmmf.datamodel.models;
  const dependsOn = new Map(
    models.map((m) => [
      m.name,
      new Set(m.fields.filter((f) => f.kind === 'object' && (f.relationFromFields?.length ?? 0) > 0 && f.type !== m.name).map((f) => f.type)),
    ])
  );
  const ordered: (typeof models)[number][] = [];
  const done = new Set<string>();
  while (ordered.length < models.length) {
    const ready = models.filter((m) => !done.has(m.name) && [...dependsOn.get(m.name)!].every((d) => done.has(d)));
    if (ready.length === 0) throw new Error('Could not order the tables (circular links).');
    for (const m of ready) {
      ordered.push(m);
      done.add(m.name);
    }
  }
  return ordered;
}

async function main() {
  const { oldUrl, newUrl } = readSettings();
  const from = new PrismaClient({ datasourceUrl: oldUrl });
  const to = new PrismaClient({ datasourceUrl: newUrl });

  console.log('1/3 Checking the old database is reachable...');
  await from.$queryRaw`SELECT 1`;

  console.log('2/3 Creating the tables in the new database...');
  const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: newUrl },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    encoding: 'utf8',
  });
  if (migrate.status !== 0) {
    // Prisma's own output can echo the host name but never the password; show only its last lines.
    console.error((migrate.stdout + migrate.stderr).split('\n').slice(-8).join('\n'));
    throw new Error('Creating the tables in the new database failed.');
  }

  console.log('3/3 Copying records...');
  const rows: { table: string; old: number; copied: number; now: number }[] = [];
  for (const model of modelsInCopyOrder()) {
    const delegate = model.name.charAt(0).toLowerCase() + model.name.slice(1);
    const jsonFields = model.fields.filter((f) => f.type === 'Json').map((f) => f.name);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const src = (from as any)[delegate];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dst = (to as any)[delegate];
    const records: Record<string, unknown>[] = await src.findMany();
    // A JSON column that is NULL must be written back as a database NULL, not a JSON null.
    const data = records.map((r) => {
      const copy = { ...r };
      for (const f of jsonFields) if (copy[f] === null) copy[f] = Prisma.DbNull;
      return copy;
    });
    let copied = 0;
    for (let i = 0; i < data.length; i += 500) {
      const res = await dst.createMany({ data: data.slice(i, i + 500), skipDuplicates: true });
      copied += res.count;
    }
    rows.push({ table: model.name, old: records.length, copied, now: await dst.count() });
  }

  console.table(rows);
  const short = rows.filter((r) => r.now < r.old);
  await from.$disconnect();
  await to.$disconnect();
  if (short.length) {
    console.error(`NOT COMPLETE: fewer rows in the new database for ${short.map((r) => r.table).join(', ')}.`);
    process.exit(1);
  }
  console.log('DONE: every table in the new database has all the old rows.');
}

main().catch((err) => {
  // Error messages from Prisma can include the host, never the password.
  console.error('FAILED:', err instanceof Error ? err.message.split('\n').slice(-3).join(' ') : err);
  process.exit(1);
});
