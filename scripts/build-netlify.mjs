import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const output = join(root, 'netlify-dist');
rmSync(output, { recursive: true, force: true });
cpSync(join(root, 'public'), output, { recursive: true });
mkdirSync(join(output, 'vendor'), { recursive: true });
await build({
  entryPoints: [join(root, 'node_modules/motion/dist/es/index.mjs')],
  outfile: join(output, 'vendor/motion.js'),
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  external: ['react', 'react-dom', 'react/jsx-runtime']
});
const entries = JSON.parse(readFileSync(join(root, 'drizzle/meta/_journal.json'), 'utf8')).entries;
const migrations = entries.map(({ tag }) => ({
  tag,
  commands: readFileSync(join(root, `drizzle/${tag}.sql`), 'utf8')
    .split('--> statement-breakpoint').map(sql => sql.trim()).filter(Boolean)
}));
const generated = join(root, 'netlify/generated');
mkdirSync(generated, { recursive: true });
writeFileSync(join(generated, 'migrations.mjs'), `export default ${JSON.stringify(migrations)};\n`);
console.log('Built Netlify static assets.');
