import { createDb, migrateDb } from './db/client.js';
import { buildApp } from './app.js';

const dataDir = process.env.PGLITE_DIR ?? './data/ally-pg';
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '0.0.0.0';

const { db } = createDb(dataDir);
await migrateDb(db);

const app = buildApp({ db });
await app.listen({ port, host });
console.log(`Ally API listening on http://localhost:${port} (data: ${dataDir})`);
