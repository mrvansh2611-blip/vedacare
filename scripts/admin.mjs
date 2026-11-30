import { createInterface } from 'node:readline/promises';
import { emitKeypressEvents } from 'node:readline';
import { openDatabase } from '../server/database.mjs';
import { openRemoteDatabase } from '../server/remote-database.mjs';
import { hashPassword } from '../server/auth.mjs';
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = (await rl.question('Admin email: ')).trim().toLowerCase();
rl.close();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
async function secret(prompt) {
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive terminal.');
  process.stdout.write(prompt);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true); process.stdin.resume();
  return new Promise(resolve => {
    let value = '';
    const listener = (str, key) => {
      if (key?.ctrl && key.name === 'c') process.exit(1);
      if (key?.name === 'return') {
        process.stdin.off('keypress', listener); process.stdin.setRawMode(false); process.stdin.pause();
        process.stdout.write('\n'); resolve(value);
      } else if (key?.name === 'backspace') value = value.slice(0,-1);
      else if (str && !key?.ctrl && !key?.meta && !/[\x00-\x1f\x7f]/.test(str)) value += str;
    };
    process.stdin.on('keypress', listener);
  });
}
const password = await secret('Password (12+ characters; hidden): ');
if (password.length < 12 || password.length > 256) throw new Error('Use a password between 12 and 256 characters.');
if (await secret('Confirm password: ') !== password) throw new Error('Passwords do not match.');
const db = process.env.TURSO_DATABASE_URL ? await openRemoteDatabase() : openDatabase();
await db.prepare('INSERT INTO admins(email,password_hash) VALUES (?,?) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash').bind(email, await hashPassword(password)).run();
await db.prepare('DELETE FROM sessions WHERE email=?').bind(email).run();
db.close();
console.log('Admin account saved. Sign in at /login. Existing sessions for this account were revoked.');
