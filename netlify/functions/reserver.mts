import type { Config } from '@netlify/functions';
import { reserver } from '../lib/core.mjs';
import { store, json } from '../lib/store.mjs';

export default async (req: Request) => {
  let body;
  try { body = await req.json(); } catch { return json({ ok: false, error: 'format' }, 400); }
  try {
    return json(await reserver(store(), body));
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: 'serveur' }, 500);
  }
};

export const config: Config = {
  path: '/api/reserver',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 10 }
};
