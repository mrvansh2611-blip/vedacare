import { identity, token, digest, verifyPassword, cookieHeader } from './auth.mjs';

export const securityHeaders = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"
};
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
});
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (code, message) => { throw new HttpError(code, message); };
async function body(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) fail(415, 'Send JSON content.');
  if (Number(request.headers.get('content-length') || 0) > 150000) fail(413, 'Content is too large.');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Content is required.');
  let size = 0, chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 150000) { await reader.cancel(); fail(413, 'Content is too large.'); }
    chunks.push(value);
  }
  let value;
  try { value = JSON.parse(await new Blob(chunks).text()); } catch { fail(400, 'Invalid JSON.'); }
  if (!value || Array.isArray(value) || typeof value !== 'object') fail(400, 'Expected a JSON object.');
  return value;
}
const safeUrl = value => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };
export function validateArticle(input) {
  const read = (name, max, required = false) => {
    if (input[name] !== undefined && typeof input[name] !== 'string') fail(422, `${name} must be text.`);
    const value = (input[name] || '').trim();
    if (value.length > max) fail(422, `${name} exceeds ${max} characters.`);
    if (required && !value) fail(422, `${name} is required.`);
    return value;
  };
  const type = read('type', 20, true), status = read('status', 20, true);
  if (!['blogs', 'diseases'].includes(type) || !['draft', 'published'].includes(status)) fail(422, 'Invalid content type or publication status.');
  const title = read('title', 160, true);
  const slug = read('slug', 160, true);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(422, 'URL must contain lowercase letters, numbers and single hyphens.');
  const article = { type, status, title, slug, category: read('category', 80, true), author: read('author', 100, true),
    summary: read('summary', 600, status === 'published'), body: read('body', 60000),
    symptoms: read('symptoms', 4000, type === 'diseases' && status === 'published'), overview: read('overview', 6000, type === 'diseases' && status === 'published'),
    causes: read('causes', 6000), diagnosis: read('diagnosis', 6000), medical: read('medical', 6000),
    prevention: read('prevention', 6000), precautions: read('precautions', 6000), traditional: read('traditional', 6000), herbal: read('herbal', 6000),
    cover: read('cover', 2000), coverAlt: read('coverAlt', 200), reviewedBy: read('reviewedBy', 100), reviewedOn: read('reviewedOn', 10) };
  if (input.sections !== undefined && (!Array.isArray(input.sections) || input.sections.length > 24)) fail(422, 'Use up to 24 sections.');
  article.sections = (input.sections || []).map(section => {
    if (!section || typeof section.title !== 'string' || !section.title.trim() || section.title.length > 120 || typeof section.text !== 'string' || section.text.length > 12000) fail(422, 'Each section needs a heading (up to 120 characters) and text (up to 12,000 characters).');
    return { title: section.title.trim(), text: section.text.trim() };
  });
  if (article.sections.reduce((n,s)=>n+s.text.length,0) > 60000) fail(422, 'Sections must total fewer than 60,000 characters.');
  if (type === 'blogs' && status === 'published' && !article.body && !article.sections.some(s=>s.text)) fail(422, 'Write at least one section before publishing.');
  if (article.reviewedOn && (!/^\d{4}-\d{2}-\d{2}$/.test(article.reviewedOn) || !Number.isFinite(Date.parse(article.reviewedOn)) || new Date(article.reviewedOn).toISOString().slice(0,10) !== article.reviewedOn)) fail(422, 'Enter a valid review date.');
  if (article.reviewedOn && !article.reviewedBy) fail(422, 'Add a reviewer name for the review date.');
  if (article.cover && !/^\/assets\/[a-z0-9-]+\.(webp|png|jpg|svg)$/.test(article.cover) && !/^\/api\/media\/[a-f0-9-]{36}$/.test(article.cover) && !safeUrl(article.cover)) fail(422, 'Use a cover preset or an HTTPS image URL.');
  if (!Array.isArray(input.tags) || input.tags.length > 20 || input.tags.some(t => typeof t !== 'string' || t.length > 60)) fail(422, 'Use up to 20 tags, each under 60 characters.');
  article.tags = [...new Set(input.tags.map(t => t.trim()).filter(Boolean))];
  if (!Array.isArray(input.sources) || input.sources.length > 20) fail(422, 'Use up to 20 reference links.');
  article.sources = input.sources.map(s => {
    if (!Array.isArray(s) || s.length !== 2 || typeof s[0] !== 'string' || !s[0].trim() || s[0].length > 160 || typeof s[1] !== 'string' || s[1].length > 2000 || !safeUrl(s[1])) fail(422, 'Each reference needs a title and an HTTPS URL.');
    return [s[0].trim(), s[1]];
  });
  if (status === 'published' && !article.sources.length) fail(422, 'Add at least one source before publishing health information.');
  return article;
}
const unpack = row => row && ({ ...JSON.parse(row.data), id: row.id, slug: row.slug, type: row.type, status: row.status, revision: row.revision, createdAt: row.created_at, updatedAt: row.updated_at, publishedAt: row.published_at });
export async function api(request, env) {
  try {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    if (!['GET', 'HEAD', 'POST', 'PUT', 'DELETE'].includes(method)) fail(405, 'Method not allowed.');
    if (!['GET', 'HEAD'].includes(method) && request.headers.get('origin') !== url.origin) fail(403, 'Request origin does not match this site.');
    const user = await identity(request, env), db = env.DB;
    if (path === '/api/session' && method === 'GET') return json({ user, mode: env.AUTH_MODE || 'local', configured: env.AUTH_MODE === 'sites' || !!await db.prepare('SELECT email FROM admins LIMIT 1').first() });
    if (path === '/api/login' && method === 'POST') {
      if (env.AUTH_MODE === 'sites') fail(400, 'Use Sign in with ChatGPT.');
      const data = await body(request);
      if (typeof data.email !== 'string' || typeof data.password !== 'string' || data.email.length > 254 || data.password.length > 256) fail(400, 'Enter your email and password.');
      const email = data.email.toLowerCase().trim();
      const key = await digest(env.CLIENT_IP || 'local');
      await db.prepare('DELETE FROM login_attempts WHERE expires_at<?').bind(Date.now()).run();
      const attempt = await db.prepare('SELECT count FROM login_attempts WHERE key=?').bind(key).first();
      if (attempt?.count >= 10) return json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' }, 429, { 'Retry-After': '900' });
      await db.prepare('INSERT INTO login_attempts(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').bind(key, Date.now() + 900000).run();
      const admin = await db.prepare('SELECT password_hash FROM admins WHERE email=?').bind(email).first();
      const valid = await verifyPassword(data.password, admin?.password_hash || `${'0'.repeat(64)}:${'0'.repeat(64)}`);
      if (!admin || !valid) fail(401, 'Email or password is incorrect.');
      const value = token();
      await db.prepare('DELETE FROM sessions WHERE expires_at<?').bind(Date.now()).run();
      await db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(value), email, Date.now() + 28800000).run();
      await db.prepare('DELETE FROM login_attempts WHERE key=?').bind(key).run();
      return json({ user: { email } }, 200, { 'Set-Cookie': cookieHeader(value, request) });
    }
    if (path === '/api/logout' && method === 'POST') {
      const value = request.headers.get('cookie')?.match(/(?:^|;\s*)veda_session=([a-f0-9]{64})/)?.[1];
      if (value) await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(value)).run();
      return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', request, true) });
    }
    const adminRoute = path.startsWith('/api/admin/');
    if (adminRoute && !user) fail(401, 'Sign in as an administrator to continue.');
    if (path === '/api/health' && method === 'GET') {
      await db.prepare('SELECT 1').first(); return json({ok:true});
    }
    if (path === '/api/admin/media' && method === 'POST') {
      const mime = request.headers.get('content-type');
      if (!['image/png','image/jpeg','image/webp'].includes(mime)) fail(415, 'Upload a PNG, JPEG or WebP image.');
      const reader=request.body?.getReader(); if(!reader) fail(400,'Choose an image.');
      const chunks=[]; let size=0;
      while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1500000){await reader.cancel();fail(413,'Choose an image smaller than 1.5 MB.');}chunks.push(value);}
      const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
      const hex=Array.from(bytes.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
      if (!(mime==='image/png' && hex.startsWith('89504e470d0a1a0a') || mime==='image/jpeg' && hex.startsWith('ffd8ff') || mime==='image/webp' && hex.startsWith('52494646') && hex.slice(16)==='57454250')) fail(422,'This file is not a valid PNG, JPEG or WebP image.');
      let binary='';for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      const id=crypto.randomUUID();
      await db.prepare('INSERT INTO media VALUES (?,?,?,?)').bind(id,mime,btoa(binary),new Date().toISOString()).run();
      return json({url:'/api/media/'+id},201);
    }
    const mediaMatch=path.match(/^\/api\/media\/([a-f0-9-]{36})$/);
    if(mediaMatch && ['GET','HEAD'].includes(method)){
      const row=await db.prepare('SELECT mime,data FROM media WHERE id=?').bind(mediaMatch[1]).first();
      if(!row)fail(404,'Image not found.');
      return new Response(method==='HEAD'?null:Uint8Array.from(atob(row.data),c=>c.charCodeAt(0)),{headers:{...securityHeaders,'Content-Type':row.mime,'Cache-Control':'public, max-age=86400'}});
    }
    if(path==='/api/opens' && method==='POST'){
      const data=await body(request);
      if(typeof data.articleId!=='string' || !/^[a-f0-9-]{36}$/.test(data.eventId || ''))fail(422,'Invalid article open.');
      const row=await db.prepare("SELECT id FROM articles WHERE id=? AND status='published'").bind(data.articleId).first();
      if(!row)fail(404,'Article not found.');
      if(!user){
        await db.prepare('INSERT OR IGNORE INTO article_opens VALUES (?,?,?)').bind(data.eventId,row.id,new Date().toISOString().slice(0,10)).run();
        await db.prepare('DELETE FROM article_opens WHERE day<?').bind(new Date(Date.now()-90*86400000).toISOString().slice(0,10)).run();
      }
      return json({ok:true});
    }
    if(path==='/api/admin/analytics' && method==='GET'){
      const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
      const daily=await db.prepare('SELECT day,COUNT(*) AS opens FROM article_opens WHERE day>=? GROUP BY day ORDER BY day').bind(since).all();
      const top=await db.prepare('SELECT a.title,a.type,a.slug,COUNT(*) AS opens FROM article_opens v JOIN articles a ON a.id=v.article_id WHERE v.day>=? GROUP BY a.id ORDER BY opens DESC LIMIT 10').bind(since).all();
      const counts=await db.prepare("SELECT SUM(CASE WHEN status='published' THEN 1 ELSE 0 END) AS published,SUM(CASE WHEN status='draft' THEN 1 ELSE 0 END) AS drafts FROM articles").first();
      return json({daily:daily.results,top:top.results,published:counts.published||0,drafts:counts.drafts||0,opens:daily.results.reduce((n,d)=>n+d.opens,0),since});
    }
    if (path === '/api/admin/export' && method === 'GET') {
      const rows = await db.prepare('SELECT * FROM articles ORDER BY created_at').all();
      return json({ version: 1, exportedAt: new Date().toISOString(), articles: rows.results.map(unpack) }, 200, { 'Content-Disposition': 'attachment; filename="vedacare-content.json"' });
    }
    if ((path === '/api/content' || path === '/api/admin/content') && method === 'GET') {
      const filters = [], params = [], type = url.searchParams.get('type'), status = url.searchParams.get('status');
      if (!adminRoute) filters.push("status='published'");
      if (type) { if (!['blogs', 'diseases'].includes(type)) fail(400, 'Invalid content type.'); filters.push('type=?'); params.push(type); }
      if (adminRoute && status) { filters.push('status=?'); params.push(status); }
      const category = url.searchParams.get('category'), q = url.searchParams.get('q');
      if (category) { filters.push('category=?'); params.push(category.slice(0,80)); }
      if (q) { filters.push("search_text LIKE ? ESCAPE '\\'"); params.push('%' + q.slice(0,180).toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'); }
      const where = filters.length ? ' WHERE ' + filters.join(' AND ') : '';
      const page = Math.min(10000, Math.max(1, Math.floor(Number(url.searchParams.get('page')) || 1)));
      const limit = Math.min(100, Math.max(1, Math.floor(Number(url.searchParams.get('limit')) || 12)));
      const count = await db.prepare('SELECT COUNT(*) AS total FROM articles' + where).bind(...params).first();
      const rows = await db.prepare('SELECT * FROM articles' + where + ' ORDER BY ' + (adminRoute ? 'updated_at' : 'published_at') + ' DESC,id LIMIT ? OFFSET ?').bind(...params, limit, (page - 1) * limit).all();
      const categories = await db.prepare('SELECT DISTINCT category FROM articles WHERE ' + (adminRoute ? '1=1' : "status='published'") + (type ? ' AND type=?' : '') + ' ORDER BY category').bind(...(type ? [type] : [])).all();
      return json({ items: rows.results.map(unpack), total: count.total, page, pages: Math.ceil(count.total / limit), categories: categories.results.map(r => r.category) });
    }
    const publicMatch = path.match(/^\/api\/content\/(blogs|diseases)\/([a-z0-9-]+)$/);
    if (publicMatch && method === 'GET') {
      const row = await db.prepare("SELECT * FROM articles WHERE type=? AND slug=? AND status='published'").bind(publicMatch[1], publicMatch[2]).first();
      if (!row) fail(404, 'This article is not available.');
      return json(unpack(row));
    }
    const adminMatch = path.match(/^\/api\/admin\/content\/([a-f0-9-]+)$/);
    if (adminMatch && method === 'GET') {
      const row = await db.prepare('SELECT * FROM articles WHERE id=?').bind(adminMatch[1]).first();
      if (!row) fail(404, 'Entry not found.');
      return json(unpack(row));
    }
    if ((path === '/api/admin/content' && method === 'POST') || (adminMatch && method === 'PUT')) {
      const data = await body(request), article = validateArticle(data);
      const existing = adminMatch ? await db.prepare('SELECT * FROM articles WHERE id=?').bind(adminMatch[1]).first() : null;
      if (adminMatch && !existing) fail(404, 'Entry not found.');
      if (existing && (data.revision !== existing.revision || article.type !== existing.type)) fail(409, 'This entry changed in another window. Reload it before saving.');
      const duplicate = await db.prepare('SELECT id FROM articles WHERE type=? AND slug=?').bind(article.type, article.slug).first();
      if (duplicate && duplicate.id !== existing?.id) fail(409, 'This URL is already used. Choose a different URL slug.');
      const id = existing?.id || crypto.randomUUID(), now = new Date().toISOString();
      const publishedAt = article.status === 'published' ? (existing?.published_at || now) : existing?.published_at || null;
      const search = [article.title, article.category, article.summary, article.body, article.symptoms, article.overview, article.causes, article.medical, ...article.tags, ...article.sections.map(s=>s.title+' '+s.text)].join(' ').toLowerCase();
      try {
        if (existing) {
          const result = await db.prepare('UPDATE articles SET slug=?,status=?,title=?,category=?,search_text=?,data=?,updated_at=?,published_at=?,revision=revision+1 WHERE id=? AND revision=?').bind(article.slug, article.status, article.title, article.category, search, JSON.stringify(article), now, publishedAt, id, data.revision).run();
          if (!result.meta.changes) fail(409, 'This entry changed in another window. Reload it before saving.');
        } else await db.prepare('INSERT INTO articles(id,type,slug,status,title,category,search_text,data,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id, article.type, article.slug, article.status, article.title, article.category, search, JSON.stringify(article), now, now, publishedAt).run();
      } catch (error) { if (/UNIQUE constraint/.test(error.message)) fail(409, 'This URL is already used.'); throw error; }
      return json(unpack(await db.prepare('SELECT * FROM articles WHERE id=?').bind(id).first()), existing ? 200 : 201);
    }
    if (adminMatch && method === 'DELETE') {
      const data = await body(request);
      if (!Number.isInteger(data.revision)) fail(422, 'A revision is required to delete an entry.');
      const result = await db.prepare('DELETE FROM articles WHERE id=? AND revision=?').bind(adminMatch[1], data.revision).run();
      if (!result.meta.changes) fail(409, 'This entry changed or was removed. Reload the dashboard.');
      return json({ ok: true });
    }
    fail(404, 'Endpoint not found.');
  } catch (error) {
    if (!error.status) console.error('API failure:', error.message);
    return json({ error: error.status ? error.message : 'The server could not complete this request. Please try again.' }, error.status || 500);
  }
}
