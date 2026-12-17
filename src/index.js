// ============================================================
// Kontrak — Worker API (/api/projects) + Static Assets
// Semua route selain /api/* dilayani otomatis dari ./public
// (lihat [assets] di wrangler.toml).
// ============================================================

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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    // ---------- API ----------
    if (path === '/api/projects' && request.method === 'GET') {
      try {
        const { results } = await env.DB
          .prepare('SELECT id, nama, updated_at FROM projects ORDER BY updated_at DESC')
          .all();
        return json(results || []);
      } catch (e) {
        return json({ error: String(e) }, 500);
      }
    }

    if (path.startsWith('/api/projects/')) {
      const id = decodeURIComponent(path.split('/')[3] || '');

      // GET /api/projects/:id  -> muat satu proyek
      if (request.method === 'GET') {
        try {
          if (!id) return json({ error: 'id_required' }, 400);
          const row = await env.DB
            .prepare('SELECT id, nama, data, updated_at FROM projects WHERE id = ?1')
            .bind(id)
            .first();
          if (!row) return json({ error: 'not_found' }, 404);
          return json(row);
        } catch (e) {
          return json({ error: String(e) }, 500);
        }
      }

      // PUT/POST /api/projects/:id -> simpan/perbarui
      if (request.method === 'PUT' || request.method === 'POST') {
        try {
          const body = await request.json().catch(() => ({}));
          const pid = body.id || id;
          if (!pid) return json({ error: 'id_required' }, 400);
          const nama = String(body.nama || 'Proyek').slice(0, 200);
          const data = typeof body.data === 'string' ? body.data : JSON.stringify(body.data ?? {});
          await env.DB
            .prepare(
              `INSERT INTO projects (id, nama, data, updated_at)
               VALUES (?1, ?2, ?3, datetime('now'))
               ON CONFLICT(id) DO UPDATE SET
                 nama = excluded.nama, data = excluded.data, updated_at = datetime('now')`
            )
            .bind(pid, nama, data)
            .run();
          return json({ ok: true, id: pid });
        } catch (e) {
          return json({ error: String(e) }, 500);
        }
      }

      // DELETE /api/projects/:id
      if (request.method === 'DELETE') {
        try {
          if (!id) return json({ error: 'id_required' }, 400);
          await env.DB.prepare('DELETE FROM projects WHERE id = ?1').bind(id).run();
          return json({ ok: true });
        } catch (e) {
          return json({ error: String(e) }, 500);
        }
      }
    }

    // ---------- selain /api/* : file statis dari ./public ----------
    if (!path.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    return json({ error: 'not_found' }, 404);
  },
};
