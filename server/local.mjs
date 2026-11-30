import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { openDatabase } from './database.mjs';
import { openRemoteDatabase } from './remote-database.mjs';
import { api, securityHeaders } from './api.mjs';
const root = resolve(fileURLToPath(new URL('../public', import.meta.url)));
const vendorDir = resolve(fileURLToPath(new URL('../data/vendor', import.meta.url)));
const motionBundle = resolve(vendorDir, 'motion.js');
let ensureMotionBundle;
async function prepareMotionBundle() {
  if (existsSync(motionBundle)) return;
  if (!ensureMotionBundle) ensureMotionBundle = (async () => {
    const { build } = await import('esbuild');
    const result = await build({
      entryPoints: [resolve(fileURLToPath(new URL('../node_modules/motion/dist/es/index.mjs', import.meta.url)))],
      bundle: true, minify: true, format: 'esm', platform: 'browser', write: false,
      external: ['react', 'react-dom', 'react/jsx-runtime']
    });
    mkdirSync(vendorDir, { recursive: true });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(motionBundle, result.outputFiles[0].contents);
  })().catch(error => { ensureMotionBundle = undefined; throw error; });
  return ensureMotionBundle;
}
const db = process.env.TURSO_DATABASE_URL ? await openRemoteDatabase() : openDatabase();
const port = Number(process.env.PORT || 8124), host = process.env.HOST || '127.0.0.1';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host || `localhost:${port}`}`);
    if (url.pathname.startsWith('/api/')) {
      const request = new Request(url, { method: req.method, headers: req.headers, ...(!['GET','HEAD'].includes(req.method) ? { body: Readable.toWeb(req), duplex: 'half' } : {}) });
      const response = await api(request, { DB: db, AUTH_MODE: 'local', CLIENT_IP: req.socket.remoteAddress });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    const path = decodeURIComponent(url.pathname);
    if (path === '/vendor/motion.js') {
      await prepareMotionBundle();
      res.writeHead(200, { ...securityHeaders, 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end(req.method === 'HEAD' ? undefined : readFileSync(motionBundle));
      return;
    }
    const file = resolve(root, '.' + path);
    if (!file.startsWith(root + sep) && file !== root) { res.writeHead(403); res.end(); return; }
    const asset = extname(file) !== '';
    const target = asset ? file : resolve(root, 'index.html');
    if (!existsSync(target) || (asset && !types[extname(target)])) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { ...securityHeaders, 'Content-Type': types[extname(target)], 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : readFileSync(target));
  } catch (error) {
    console.error('Request failed:', error.message);
    if (!res.headersSent) res.writeHead(500);
    res.end('Request could not be completed.');
  }
});
server.requestTimeout = 30000;
server.listen(port, host, async () => {
  console.log(`MedQora: http://${host}:${port}`);
  if (!await db.prepare('SELECT email FROM admins LIMIT 1').first()) console.log('Create your admin account in another terminal: npm run admin');
});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => server.close(() => { db.close(); process.exit(0); }));
