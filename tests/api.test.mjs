import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/database.mjs';
import { hashPassword, digest, token } from '../server/auth.mjs';
import { api } from '../server/api.mjs';
const origin='https://vedacare.test';
let db, cookie;
before(async()=>{db=openDatabase(':memory:');db.sqlite.exec('DELETE FROM articles');await db.prepare('INSERT INTO admins VALUES (?,?)').bind('editor@example.test',await hashPassword('correct-password-123')).run();});
after(()=>db.close());
async function call(path,method='GET',body,opts={}) {
  const headers={...(cookie?{cookie}:{}),...(!['GET','HEAD'].includes(method)?{origin,'Content-Type':'application/json'}:{}),...opts.headers};
  const response=await api(new Request(origin+path,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})}),{DB:db,AUTH_MODE:'local',CLIENT_IP:'127.0.0.1',...opts.env});
  return {status:response.status,data:await response.json(),headers:response.headers};
}
const article=(overrides={})=>({type:'blogs',slug:'understanding-health',status:'draft',title:'Understanding health',category:'General Health',author:'Editorial',summary:'A concise health guide.',body:'## Overview\nText with a symptom keyword: sneezing.',tags:['Health'],sources:[['Reference','https://example.org/reference']],...overrides});
test('public access, session authentication, drafts, publication and revision lifecycle',async()=>{
  assert.equal((await call('/api/admin/content')).status,401);
  assert.equal((await call('/api/admin/content','POST',article())).status,401);
  assert.equal((await call('/api/session')).data.user,null);
  assert.equal((await call('/api/login','POST',{email:'editor@example.test',password:'wrong'})).status,401);
  const login=await call('/api/login','POST',{email:'editor@example.test',password:'correct-password-123'});
  assert.equal(login.status,200);assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);assert.match(login.headers.get('set-cookie'),/Secure/);
  cookie=login.headers.get('set-cookie').split(';')[0];
  const created=await call('/api/admin/content','POST',article());assert.equal(created.status,201);
  assert.equal((await call('/api/content')).data.total,0);
  assert.equal((await call('/api/content/blogs/understanding-health')).status,404);
  const id=created.data.id;
  assert.equal((await call('/api/admin/content/'+id)).data.title,'Understanding health');
  const published=await call('/api/admin/content/'+id,'PUT',article({status:'published',revision:1}));
  assert.equal(published.status,200);assert.equal(published.data.revision,2);assert.ok(published.data.publishedAt);
  assert.equal((await call('/api/content?q=sneezing')).data.total,1);
  assert.equal((await call('/api/content?q=missing')).data.total,0);
  assert.equal((await call('/api/content?category=General%20Health')).data.total,1);
  assert.equal((await call('/api/content?type=diseases')).data.total,0);
  assert.equal((await call('/api/content/blogs/understanding-health')).status,200);
  assert.equal((await call('/api/admin/content/'+id,'PUT',article({revision:1}))).status,409);
  assert.equal((await call('/api/admin/content','POST',article())).status,409);
  const unpublished=await call('/api/admin/content/'+id,'PUT',article({revision:2}));assert.equal(unpublished.status,200);
  assert.equal((await call('/api/content/blogs/understanding-health')).status,404);
  assert.equal((await call('/api/admin/export')).data.articles.length,1);
  assert.equal((await call('/api/admin/content/'+id,'DELETE',{revision:1})).status,409);
  assert.equal((await call('/api/admin/content/'+id,'DELETE',{revision:3})).status,200);
  assert.equal((await call('/api/admin/content/'+id)).status,404);
});
test('validation and cross-site request protection',async()=>{
  for(const input of [article({slug:'../../bad'}),article({status:'published',sources:[]}),article({cover:'javascript:alert(1)'}),article({sources:[['Bad','javascript:alert(1)']]}),article({title:' '}),article({type:'diseases',status:'published'}),article({reviewedOn:'2026-02-31',reviewedBy:'Test'}),article({body:'x'.repeat(60001)})]) assert.equal((await call('/api/admin/content','POST',input)).status,422);
  assert.equal((await call('/api/admin/content','POST',article(),{headers:{origin:'https://evil.test'}})).status,403);
  const missing=new Request(origin+'/api/admin/content',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(article())});
  assert.equal((await api(missing,{DB:db})).status,403);
  assert.equal((await call('/api/admin/content','POST',article(),{headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await call('/api/admin/content','POST',article({body:'x'.repeat(160000)}))).status,413);
  assert.equal((await call('/api/bookings','POST',{})).status,404);
});
test('draft import shape, pagination and escaped search wildcards',async()=>{
  const starters=JSON.parse(readFileSync(new URL('../public/starter-drafts.json',import.meta.url),'utf8'));
  for(const starter of starters.articles)assert.equal((await call('/api/admin/content','POST',starter)).status,201);
  assert.equal((await call('/api/content')).data.total,0);
  const page=await call('/api/admin/content?limit=2&page=2');assert.equal(page.data.items.length,2);assert.equal(page.data.page,2);assert.equal(page.data.pages,4);
  assert.equal((await call('/api/admin/content?q=%25')).data.total,0);
  assert.equal((await call('/api/admin/content?q=%27%20OR%201=1--')).data.total,0);
});
test('Sites identity restricts editing to configured admin emails; local ignores spoofed platform headers',async()=>{
  const previous=cookie;cookie='';
  const headers={'oai-authenticated-user-email':'owner@example.test','oai-authenticated-user-id':'site-specific-user'};
  assert.equal((await call('/api/admin/content','GET',undefined,{headers})).status,401);
  assert.equal((await call('/api/admin/content','GET',undefined,{headers,env:{AUTH_MODE:'sites',ADMIN_EMAILS:'owner@example.test'}})).status,200);
  assert.equal((await call('/api/admin/content','GET',undefined,{headers,env:{AUTH_MODE:'sites',ADMIN_EMAILS:'another@example.test'}})).status,401);
  assert.equal((await call('/api/admin/content','GET',undefined,{headers,env:{AUTH_MODE:'sites'}})).status,401);
  cookie=previous;
});
test('logout revokes the session and expired sessions cannot edit',async()=>{
  assert.equal((await call('/api/logout','POST',{})).status,200);
  assert.equal((await call('/api/admin/content')).status,401);
  const expired=token();await db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(expired),'editor@example.test',Date.now()-1000).run();
  cookie='veda_session='+expired;assert.equal((await call('/api/admin/content')).status,401);cookie='';
});
test('login attempts are limited server-side',async()=>{
  for(let i=0;i<10;i++)assert.equal((await call('/api/login','POST',{email:'nobody@example.test',password:'wrong'},{env:{CLIENT_IP:'another-client'}})).status,401);
  assert.equal((await call('/api/login','POST',{email:'nobody@example.test',password:'wrong'},{env:{CLIENT_IP:'another-client'}})).status,429);
});
test('saved content survives reopening the database',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'vedacare-test-')),file=join(dir,'db.sqlite');let persistent=openDatabase(file);
  const value=article();
  persistent.sqlite.prepare('INSERT INTO articles(id,type,slug,status,title,category,search_text,data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run('persist','blogs',value.slug,'draft',value.title,value.category,'health',JSON.stringify(value),'2026-11-29','2026-11-29');
  persistent.close();persistent=openDatabase(file);
  assert.equal((await persistent.prepare('SELECT title FROM articles WHERE id=?').bind('persist').first()).title,value.title);
  persistent.close();rmSync(dir,{recursive:true});
});
