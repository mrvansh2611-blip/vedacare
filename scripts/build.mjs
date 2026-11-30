import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { resolve, extname, relative, join } from 'node:path';
const root = resolve(import.meta.dirname,'..');
const publicDir = join(root,'public');
const types = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg' };
const assets = {};
function walk(dir) { for(const entry of readdirSync(dir,{withFileTypes:true})) { const path=join(dir,entry.name);if(entry.isDirectory())walk(path);else assets['/'+relative(publicDir,path).replaceAll('\\','/')]=[types[extname(path)]||'application/octet-stream',readFileSync(path).toString('base64')]; } }
walk(publicDir);
const motion = await build({ entryPoints:[join(root,'node_modules/motion/dist/es/index.mjs')],bundle:true,minify:true,format:'esm',platform:'browser',write:false,external:['react','react-dom','react/jsx-runtime'] });
assets['/vendor/motion.js']=['text/javascript; charset=utf-8',Buffer.from(motion.outputFiles[0].contents).toString('base64')];
const modules = ['auth.mjs','api.mjs'].map(file=>readFileSync(join(root,'server',file),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,''));
const worker = `${modules.join('\n')}\nconst assets=${JSON.stringify(assets)};\nexport default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname.startsWith('/api/')) return api(request,{...env,AUTH_MODE:'sites'});
    if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
    const asset=assets[url.pathname] || (!url.pathname.split('/').pop().includes('.')?assets['/index.html']:null);
    if(!asset)return new Response('Not found',{status:404});
    const bytes=Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0));
    return new Response(request.method==='HEAD'?null:bytes,{headers:{...securityHeaders,'Content-Type':asset[0],'Cache-Control':url.pathname.startsWith('/assets/')?'public, max-age=86400':'no-cache'}});
  }
};\n`;
mkdirSync(join(root,'dist/server'),{recursive:true});
mkdirSync(join(root,'dist/.openai'),{recursive:true});
writeFileSync(join(root,'dist/server/index.js'),worker);
const manifest=JSON.parse(readFileSync(join(root,'.openai/hosting.json'),'utf8'));
delete manifest.static;manifest.d1='DB';manifest.r2=null;
writeFileSync(join(root,'dist/.openai/hosting.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Built server Worker with ${Object.keys(assets).length} assets (${Math.round(worker.length/1024)} KB).`);
