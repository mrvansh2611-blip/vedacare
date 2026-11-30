import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { openDatabase } from '../server/database.mjs';
test('built Worker serves the frontend, imports and protected APIs',async()=>{
  execFileSync(process.execPath,[new URL('../scripts/build.mjs',import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1')]);
  const {default:worker}=await import('../dist/server/index.js');
  const db=openDatabase(':memory:');
  try {
    for(const [path,type] of [['/','text/html'],['/dashboard/new','text/html'],['/app.js','text/javascript'],['/journal.css','text/css'],['/assets/mark.svg','image/svg+xml'],['/starter-drafts.json','application/json']]){
      const response=await worker.fetch(new Request('https://example.test'+path),{DB:db});
      assert.equal(response.status,200);assert.ok(response.headers.get('content-type').startsWith(type));assert.ok((await response.arrayBuffer()).byteLength>0);
    }
    assert.equal((await worker.fetch(new Request('https://example.test/missing.png'),{DB:db})).status,404);
    const session=await worker.fetch(new Request('https://example.test/api/session'),{DB:db});assert.equal((await session.json()).mode,'sites');
    assert.equal((await worker.fetch(new Request('https://example.test/api/admin/content'),{DB:db})).status,401);
  }finally{db.close();}
});
