import { admin } from '../../lib/core.mjs';
import { d1Store, json, sansBase } from '../../lib/d1store.mjs';

const empreinte = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function egal(a, b) {
  const [x, y] = await Promise.all([empreinte(a), empreinte(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// POST /api/admin : Espace kot, protégé par le secret ADMIN_PASSWORD (réglé dans Cloudflare)
export async function onRequestPost({ request, env }) {
  const manque = sansBase(env);
  if (manque) return manque;
  if (!env.ADMIN_PASSWORD) return json({ ok: false, error: 'non-configure' }, 503);
  if (!(await egal(request.headers.get('x-admin-password') || '', env.ADMIN_PASSWORD))) {
    await new Promise(r => setTimeout(r, 800)); // ralentit les essais au hasard
    return json({ ok: false, error: 'mot-de-passe' }, 401);
  }
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'format' }, 400); }
  try {
    return json(await admin(d1Store(env.DB), body));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
}
