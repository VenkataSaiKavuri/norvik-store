// `npm run reset` — wipes the database and re-creates the sample data.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './util.js';

const file = path.join(DATA_DIR, 'norvik.db');
for (const ext of ['', '-wal', '-shm']) fs.rmSync(file + ext, { force: true });
const { seedIfEmpty } = await import('./seed.js');
seedIfEmpty();
console.log('Database reset. Demo logins: demo@norvik.com / demo123  |  admin@norvik.com / admin123');
