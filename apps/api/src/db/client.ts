import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { sql } from 'drizzle-orm';
import * as schema from './schema.js';

export function createDb(dataDir?: string) {
  // PGlite is an embedded Postgres (WASM): zero setup locally/tests.
  // ponytail: swap to node-postgres + DATABASE_URL when multi-instance prod needs it.
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  return { db, client };
}

export type Db = ReturnType<typeof createDb>['db'];

const DDL = [
  `CREATE TABLE IF NOT EXISTS projects (
    id text PRIMARY KEY,
    name text NOT NULL,
    api_key_hash text NOT NULL UNIQUE,
    ingest_key_hash text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE projects ADD COLUMN IF NOT EXISTS ingest_key_hash text`,
  `CREATE UNIQUE INDEX IF NOT EXISTS projects_ingest_key_hash_idx ON projects (ingest_key_hash)`,
  `CREATE TABLE IF NOT EXISTS scans (
    id text PRIMARY KEY,
    project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    surface text NOT NULL,
    started_at timestamptz NOT NULL,
    finished_at timestamptz NOT NULL,
    pages jsonb NOT NULL,
    summary jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS issues (
    scan_id text NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
    id text NOT NULL,
    project_id text NOT NULL,
    rule_id text NOT NULL,
    wcag jsonb NOT NULL,
    level text NOT NULL,
    impact text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    help_url text NOT NULL,
    selector text NOT NULL,
    html text NOT NULL,
    failure_summary text NOT NULL,
    surface text NOT NULL,
    page_url text NOT NULL,
    fingerprint text NOT NULL,
    status text NOT NULL,
    source jsonb,
    PRIMARY KEY (scan_id, id)
  )`,
  `ALTER TABLE issues ADD COLUMN IF NOT EXISTS source jsonb`,
  `CREATE TABLE IF NOT EXISTS issue_history (
    scan_id text NOT NULL,
    fingerprint text NOT NULL,
    rule_id text NOT NULL,
    page_url text NOT NULL,
    status text NOT NULL,
    PRIMARY KEY (scan_id, fingerprint)
  )`,
  `CREATE TABLE IF NOT EXISTS manual_checks (
    scan_id text NOT NULL,
    criterion text NOT NULL,
    name text NOT NULL,
    level text NOT NULL,
    prompt text NOT NULL,
    status text NOT NULL,
    notes text,
    reviewer text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (scan_id, criterion)
  )`,
  `ALTER TABLE manual_checks ADD COLUMN IF NOT EXISTS notes text`,
  `ALTER TABLE manual_checks ADD COLUMN IF NOT EXISTS reviewer text`,
  `ALTER TABLE manual_checks ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()`,
];

export async function migrateDb(db: Db): Promise<void> {
  for (const statement of DDL) {
    await db.execute(sql.raw(statement));
  }
}
