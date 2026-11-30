import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../server/database.mjs';
import {api} from '../server/api.mjs';
const origin='https://medqora.test';
const draft={type:'blogs',slug:'section-test',status:'draft',title:'A test article',category:'General Health',author:'Test editor',summary:'Test article summary',body:'',tags:[],sources:[['Source','https://example.org']],sections:[{title:'About',text:'An example about cancer search.'},{title:'Allergies',text:'A custom allergy section.'}]};
function request(db,path,method='GET',data,admin=false){
  const headers={...(method!=='GET'?{origin,'Content-Type':'application/json'}:{}),...(admin?{'oai-authenticated-user-email':'editor@example.test','oai-authenticated-user-id':'test-editor'}:{})};
  return api(new Request(origin+path,{method,headers,...(data?{body:JSON.stringify(data)}:{})}),{DB:db,AUTH_MODE:'sites',ADMIN_EMAILS:'editor@example.test'});
}
test('sections publish, search, update, unpublish and analytics privacy',async()=>{
  const db=openDatabase(':memory:');db.sqlite.exec('DELETE FROM articles');
  try{
    let response=await request(db,'/api/admin/content','POST',draft,true);assert.equal(response.status,201);let saved=await response.json();
    assert.equal((await request(db,'/api/content?q=cancer').then(r=>r.json())).total,0);
    assert.equal((await request(db,'/api/opens','POST',{articleId:saved.id,eventId:crypto.randomUUID()})).status,404);
    response=await request(db,'/api/admin/content/'+saved.id,'PUT',{...draft,status:'published',revision:saved.revision},true);assert.equal(response.status,200);saved=await response.json();
    assert.equal(saved.sections[1].title,'Allergies');
    assert.equal((await request(db,'/api/content?q=cancer').then(r=>r.json())).total,1);
    assert.equal((await request(db,'/api/content?q=allergy').then(r=>r.json())).total,1);
    const event={articleId:saved.id,eventId:crypto.randomUUID()};
    assert.equal((await request(db,'/api/opens','POST',event)).status,200);
    await request(db,'/api/opens','POST',event);
    await request(db,'/api/opens','POST',{...event,eventId:crypto.randomUUID()},true);
    assert.equal((await request(db,'/api/admin/analytics')).status,401);
    const stats=await request(db,'/api/admin/analytics','GET',null,true).then(r=>r.json());assert.equal(stats.opens,1);assert.equal(stats.top[0].title,draft.title);
    const invalid=await request(db,'/api/admin/content','POST',{...draft,slug:'invalid',sections:[{title:'',text:'Text'}]},true);assert.equal(invalid.status,422);
    response=await request(db,'/api/admin/content/'+saved.id,'PUT',{...saved,status:'draft'},true);assert.equal(response.status,200);
    assert.equal((await request(db,'/api/content?q=cancer').then(r=>r.json())).total,0);
    assert.equal((await request(db,'/api/content/blogs/section-test')).status,404);
  }finally{db.close();}
});
test('authenticated image upload, signature validation, public serving and cover persistence',async()=>{
  const db=openDatabase(':memory:');
  const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2d1sAAAAASUVORK5CYII='),c=>c.charCodeAt(0));
  const upload=(data,admin=true,mime='image/png')=>api(new Request(origin+'/api/admin/media',{method:'POST',headers:{origin,'Content-Type':mime,...(admin?{'oai-authenticated-user-email':'editor@example.test','oai-authenticated-user-id':'test'}:{})},body:data}),{DB:db,AUTH_MODE:'sites',ADMIN_EMAILS:'editor@example.test'});
  try{
    assert.equal((await upload(bytes,false)).status,401);
    assert.equal((await upload('<svg/>',true,'image/svg+xml')).status,415);
    assert.equal((await upload('<html>bad</html>')).status,422);
    assert.equal((await upload(new Uint8Array(1500001))).status,413);
    const response=await upload(bytes);assert.equal(response.status,201);const {url}=await response.json();
    const image=await request(db,url);assert.equal(image.headers.get('content-type'),'image/png');assert.deepEqual(new Uint8Array(await image.arrayBuffer()),bytes);
    const created=await request(db,'/api/admin/content','POST',{...draft,cover:url},true);assert.equal(created.status,201);assert.equal((await created.json()).cover,url);
    assert.equal((await request(db,'/api/media/'+crypto.randomUUID())).status,404);
  }finally{db.close();}
});
