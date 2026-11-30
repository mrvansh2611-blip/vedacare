import { backup } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { openDatabase } from '../server/database.mjs';
const db = openDatabase();
mkdirSync('backups', { recursive: true });
const path = `backups/vedacare-${new Date().toISOString().replace(/[:.]/g,'-')}.sqlite`;
await backup(db.sqlite, path);
db.close();
console.log(`Database backup saved: ${path}`);
