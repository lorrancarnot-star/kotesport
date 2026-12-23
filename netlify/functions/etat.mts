import type { Config } from '@netlify/functions';
import { etat } from '../lib/core.mjs';
import { store, json } from '../lib/store.mjs';

// Catalogue et périodes déjà réservées (sans noms ni contacts)
export default async () => {
  try {
    return json(await etat(store()));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
};

export const config: Config = { path: '/api/etat', method: 'GET' };
