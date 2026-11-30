import { api } from '../../server/api.mjs';
import { openRemoteDatabase } from '../../server/remote-database.mjs';
import migrations from '../generated/migrations.mjs';

let databasePromise;

export default async function handler(request, context) {
  const url = new URL(request.url);
  // Netlify may pass either the public path or the rewritten function path.
  const rewritten = url.pathname.match(/^\/.netlify\/functions\/api(\/.*)?$/);
  if (rewritten) url.pathname = `/api${rewritten[1] || ''}`;
  if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
  if (!databasePromise) databasePromise = openRemoteDatabase(migrations).catch(error => {
    databasePromise = undefined;
    throw error;
  });
  try {
    const db = await databasePromise;
    return await api(new Request(url, request), {
      DB: db,
      AUTH_MODE: 'local',
      CLIENT_IP: context?.ip || request.headers.get('x-nf-client-connection-ip') || 'unknown'
    });
  } catch (error) {
    console.error('API request failed:', error);
    const detail = url.pathname === '/api/health' ? String(error?.message || error).slice(0, 240) : undefined;
    return new Response(JSON.stringify({ error: 'The service is temporarily unavailable.', ...(detail ? { detail } : {}) }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
}
