import { getStore } from '@netlify/blobs';

// Données stockées en Europe (Francfort), lecture toujours à jour.
// Garder la même région sur chaque appel, sinon le magasin paraît vide.
export const store = () => getStore({ name: 'kotesport', region: 'eu-central-1', consistency: 'strong' });

export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
