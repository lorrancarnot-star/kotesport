import { etat } from '../../lib/core.mjs';
import { d1Store, json, sansBase } from '../../lib/d1store.mjs';

// GET /api/etat : catalogue et périodes déjà réservées (sans noms ni contacts)
export async function onRequestGet({ env }) {
  const manque = sansBase(env);
  if (manque) return manque;
  try {
    return json(await etat(d1Store(env.DB)));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
}
