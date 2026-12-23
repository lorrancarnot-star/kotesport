// Magasin clé → JSON sur une base Cloudflare D1 (table créée automatiquement).
export function d1Store(db) {
  let pret;
  const init = () => (pret ??= db.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run());
  const fin = p => p + '\uffff';
  return {
    async get(k) {
      await init();
      const r = await db.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first();
      return r ? JSON.parse(r.v) : null;
    },
    async setJSON(k, v) {
      await init();
      await db.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();
    },
    async list({ prefix }) {
      await init();
      const { results } = await db.prepare('SELECT k FROM kv WHERE k >= ? AND k < ?').bind(prefix, fin(prefix)).all();
      return { blobs: results.map(r => ({ key: r.k })) };
    },
    async entries(prefix) {
      await init();
      const { results } = await db.prepare('SELECT k, v FROM kv WHERE k >= ? AND k < ?').bind(prefix, fin(prefix)).all();
      return results.map(r => [r.k, JSON.parse(r.v)]);
    },
    async delete(k) {
      await init();
      await db.prepare('DELETE FROM kv WHERE k = ?').bind(k).run();
    }
  };
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function sansBase(env) {
  return env.DB ? null : json({ ok: false, error: 'non-configure' }, 503);
}
