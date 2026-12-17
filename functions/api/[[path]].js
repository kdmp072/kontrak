// Cloudflare Pages Functions — REST API kecil untuk simpan/muat state aplikasi.
// File ini otomatis aktif di route /api/* setelah di-deploy ke Cloudflare Pages
// dengan binding D1 bernama `DB` (lihat wrangler.toml).

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });
}

function idFrom(params, body) {
  const p = Array.isArray(params.path) ? params.path : (params.path ? [params.path] : []);
  return (body && body.id) || p[0] || null;
}

// GET /api/projects            -> daftar proyek
// GET /api/projects/:id        -> satu proyek (JSON state)
export async function onRequestGet({ env, params }) {
  try {
    const db = env.DB;
    const p = Array.isArray(params.path) ? params.path : (params.path ? [params.path] : []);
    if (p.length === 0) {
      const { results } = await db
        .prepare('SELECT id, nama, updated_at FROM projects ORDER BY updated_at DESC')
        .all();
      return json(results || []);
    }
    const row = await db
      .prepare('SELECT id, nama, data, updated_at FROM projects WHERE id = ?1')
      .bind(p[0])
      .first();
    if (!row) return json({ error: 'not_found' }, 404);
    return json(row);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
}

// PUT /api/projects/:id   (body: { id, nama, data })  -> simpan / perbarui
async function upsert({ env, params, request }) {
  try {
    const body = await request.json().catch(() => ({}));
    const id = idFrom(params, body);
    if (!id) return json({ error: 'id_required' }, 400);
    const nama = (body.nama || 'Proyek').slice(0, 200);
    const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
    await env.DB
      .prepare(
        `INSERT INTO projects (id, nama, data, updated_at)
         VALUES (?1, ?2, ?3, datetime('now'))
         ON CONFLICT(id) DO UPDATE SET nama = excluded.nama, data = excluded.data, updated_at = datetime('now')`
      )
      .bind(id, nama, data)
      .run();
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
}
export const onRequestPut = upsert;
export const onRequestPost = upsert;

// DELETE /api/projects/:id
export async function onRequestDelete({ env, params }) {
  try {
    const p = Array.isArray(params.path) ? params.path : (params.path ? [params.path] : []);
    if (!p[0]) return json({ error: 'id_required' }, 400);
    await env.DB.prepare('DELETE FROM projects WHERE id = ?1').bind(p[0]).run();
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
}

// OPTIONS untuk preflight CORS
export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}
