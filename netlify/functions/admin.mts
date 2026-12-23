import type { Config } from '@netlify/functions';
import { createHash, timingSafeEqual } from 'node:crypto';
import { admin } from '../lib/core.mjs';
import { store, json } from '../lib/store.mjs';

const empreinte = (s: string) => createHash('sha256').update(s).digest();

// Espace kot : protégé par la variable d'environnement ADMIN_PASSWORD (réglée dans Netlify)
export default async (req: Request) => {
  const mdp = Netlify.env.get('ADMIN_PASSWORD');
  if (!mdp) return json({ ok: false, error: 'non-configure' }, 503);
  const donne = req.headers.get('x-admin-password') || '';
  if (!timingSafeEqual(empreinte(donne), empreinte(mdp))) return json({ ok: false, error: 'mot-de-passe' }, 401);
  let body;
  try { body = await req.json(); } catch { return json({ ok: false, error: 'format' }, 400); }
  try {
    return json(await admin(store(), body));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
};

export const config: Config = {
  path: '/api/admin',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 30 }
};
