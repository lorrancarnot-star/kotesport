import { reserver } from '../../lib/core.mjs';
import { d1Store, json, sansBase } from '../../lib/d1store.mjs';

// POST /api/reserver : vérifie les disponibilités et enregistre la réservation
export async function onRequestPost({ request, env }) {
  const manque = sansBase(env);
  if (manque) return manque;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'format' }, 400); }
  try {
    return json(await reserver(d1Store(env.DB), body));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
}
