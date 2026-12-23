// Logique des réservations du kotésport, indépendante de Netlify (testable seule).
// « store » : get(key), setJSON(key, valeur), list({prefix}), delete(key), et en option entries(prefix).

export const STATUTS = ['À retirer', 'Retiré', 'Rendu', 'Annulé'];
export const ICONES = ['foot', 'volley', 'filet', 'pingpong', 'arc', 'basket', 'frisbee', 'badminton', 'autre'];
export const DUREE_MAX = 14;

// Catalogue de départ, utilisé tant que l'Espace kot n'a rien enregistré
export const DEFAUT = [
  { id: 'foot', nom: 'Ballon de foot', categorie: 'Ballons', description: 'Taille 5, pour jouer sur herbe ou sur synthétique.', qty: 4, caution: 10, icone: 'foot', actif: true },
  { id: 'volley', nom: 'Ballon de volley', categorie: 'Ballons', description: 'Ballon souple, en salle ou en beach.', qty: 3, caution: 10, icone: 'volley', actif: true },
  { id: 'filet', nom: 'Filet de volley', categorie: 'Terrain', description: 'Filet complet à installer dehors ou en salle.', qty: 1, caution: 30, icone: 'filet', actif: true },
  { id: 'pingpong', nom: 'Set de ping-pong', categorie: 'Raquettes', description: 'Deux raquettes et trois balles.', qty: 3, caution: 10, icone: 'pingpong', actif: true },
  { id: 'arc', nom: "Kit tir à l'arc", categorie: 'Tir', description: 'Arc, flèches et cible en mousse.', qty: 2, caution: 40, icone: 'arc', actif: true }
];

const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RE_MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function aujourdhui() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function ajouter(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const dateValide = s => RE_DATE.test(s) && ajouter(s, 0) === s;
const texte = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const actif = statut => !/^(rendu|annul)/i.test(String(statut || '').trim());
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

const cle = r => `resa/${r.fin}/${r.code}`;
function lireCle(k) {
  const m = /^resa\/(\d{4}-\d{2}-\d{2})\/([A-Z0-9-]+)$/.exec(k);
  return m ? { fin: m[1], code: m[2] } : null;
}

export async function lireCatalogue(store) {
  const c = await store.get('catalogue', { type: 'json' });
  return Array.isArray(c) ? c : DEFAUT;
}

async function cles(store) {
  const { blobs } = await store.list({ prefix: 'resa/' });
  return blobs.map(b => b.key).filter(k => lireCle(k));
}

// Réservations dont le retour est à partir de « depuis » (toutes si null)
export async function lireResas(store, depuis) {
  if (store.entries) {
    const all = await store.entries('resa/');
    return all.filter(([k, v]) => v && lireCle(k) && (!depuis || lireCle(k).fin >= depuis)).map(([, v]) => v);
  }
  const ks = (await cles(store)).filter(k => !depuis || lireCle(k).fin >= depuis);
  const rs = await Promise.all(ks.map(k => store.get(k, { type: 'json' })));
  return rs.filter(Boolean);
}

function pris(id, resas, jour) {
  let n = 0;
  for (const r of resas) {
    if (!actif(r.statut) || jour < r.debut || jour > r.fin) continue;
    for (const it of r.items) if (it.id === id) n += it.qty;
  }
  return n;
}
export function librePeriode(item, resas, debut, jours) {
  let min = item.qty;
  for (let k = 0; k <= jours; k++) min = Math.min(min, item.qty - pris(item.id, resas, ajouter(debut, k)));
  return min; // peut être négatif en cas de surréservation
}

const itemPublic = i => ({ id: i.id, nom: i.nom, categorie: i.categorie, description: i.description, qty: i.qty, caution: i.caution, icone: i.icone });

export async function etat(store) {
  const t = aujourdhui();
  const [cat, resas] = await Promise.all([lireCatalogue(store), lireResas(store, t)]);
  return {
    ok: true,
    catalogue: cat.filter(i => i.actif !== false).map(itemPublic),
    reservations: resas.filter(r => actif(r.statut)).map(r => ({ statut: r.statut, debut: r.debut, fin: r.fin, items: r.items }))
  };
}

function nouveauCode(pris) {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (;;) {
    let s = 'KS-';
    for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)];
    if (!pris.has(s)) return s;
  }
}

export async function reserver(store, d) {
  const t = aujourdhui();
  const jours = Math.round(Number(d.jours));
  if (!(jours >= 0 && jours <= DUREE_MAX)) return { ok: false, error: 'duree' };
  const debut = String(d.date || '');
  if (!dateValide(debut) || debut < t || debut > ajouter(t, 365)) return { ok: false, error: 'date' };
  const nom = texte(d.nom, 80), email = texte(d.email, 120), gsm = texte(d.gsm, 30);
  const message = texte(d.message, 500), heure = texte(d.heure, 5);
  if (nom.length < 2 || !RE_MAIL.test(email) || gsm.replace(/\D/g, '').length < 8) return { ok: false, error: 'coordonnees' };

  const cat = (await lireCatalogue(store)).filter(i => i.actif !== false);
  const parId = Object.fromEntries(cat.map(i => [i.id, i]));
  const vus = new Set();
  const items = (Array.isArray(d.items) ? d.items : [])
    .map(x => ({ id: String(x.id), qty: Math.round(Number(x.qty)) }))
    .filter(x => parId[x.id] && x.qty > 0 && x.qty <= 99 && !vus.has(x.id) && vus.add(x.id));
  if (!items.length) return { ok: false, error: 'materiel' };

  const manquants = resas => items
    .map(it => ({ id: it.id, nom: parId[it.id].nom, libre: Math.max(0, librePeriode(parId[it.id], resas, debut, jours)), qty: it.qty }))
    .filter(x => x.qty > x.libre)
    .map(({ id, nom, libre }) => ({ id, nom, libre }));

  const actives = (await lireResas(store, t)).filter(r => actif(r.statut));
  let manque = manquants(actives);
  if (manque.length) return { ok: false, error: 'indisponible', manque };

  const codes = new Set((await cles(store)).map(k => lireCle(k).code));
  const r = {
    code: nouveauCode(codes), statut: STATUTS[0], debut, heure, fin: ajouter(debut, jours), jours, items,
    caution: items.reduce((s, it) => s + it.qty * parId[it.id].caution, 0),
    materiel: items.map(it => it.qty + ' × ' + parId[it.id].nom).join(', '),
    nom, email, gsm, message, recueLe: new Date().toISOString()
  };
  await store.setJSON(cle(r), r);

  // Deux personnes ont pu réserver le dernier objet au même moment : on revérifie.
  // La réservation arrivée la première garde sa place, l'autre est retirée.
  const apres = (await lireResas(store, t)).filter(x => actif(x.statut));
  const avant = x => x.recueLe < r.recueLe || (x.recueLe === r.recueLe && x.code <= r.code);
  if (items.some(it => librePeriode(parId[it.id], apres.filter(avant), debut, jours) < 0)) {
    await store.delete(cle(r));
    manque = manquants(apres.filter(x => x.code !== r.code));
    return { ok: false, error: 'indisponible', manque };
  }
  return { ok: true, code: r.code, fin: r.fin, caution: r.caution };
}

// ---------- Espace kot ----------

async function trouver(store, code) {
  const k = (await cles(store)).find(x => lireCle(x).code === code);
  return k ? { k, r: await store.get(k, { type: 'json' }) } : null;
}

function nettoyerCatalogue(liste) {
  if (!Array.isArray(liste) || liste.length > 300) return null;
  const ids = new Set();
  const out = [];
  for (const x of liste) {
    const nom = texte(x && x.nom, 80);
    if (!nom) continue;
    let id = slug(texte(x.id, 40) || nom) || 'objet';
    while (ids.has(id)) id += '-2';
    ids.add(id);
    out.push({
      id, nom,
      categorie: texte(x.categorie, 40) || 'Divers',
      description: texte(x.description, 300),
      qty: Math.max(0, Math.min(999, Math.floor(Number(x.qty) || 0))),
      caution: Math.max(0, Math.min(9999, Math.round((Number(x.caution) || 0) * 100) / 100)),
      icone: ICONES.includes(x.icone) ? x.icone : 'autre',
      actif: x.actif !== false
    });
  }
  return out;
}

export async function admin(store, b) {
  switch (b && b.action) {
    case 'liste': {
      const depuis = b.tout ? null : ajouter(aujourdhui(), -60);
      const [reservations, catalogue] = await Promise.all([lireResas(store, depuis), lireCatalogue(store)]);
      reservations.sort((x, y) => (x.debut + x.heure).localeCompare(y.debut + y.heure));
      return { ok: true, reservations, catalogue };
    }
    case 'modifier': {
      const f = await trouver(store, String(b.code || ''));
      if (!f || !f.r) return { ok: false, error: 'introuvable' };
      const r = { ...f.r };
      if (b.statut !== undefined) {
        if (!STATUTS.includes(b.statut)) return { ok: false, error: 'statut' };
        r.statut = b.statut;
      }
      if (b.fin !== undefined) {
        if (!dateValide(b.fin) || b.fin < r.debut) return { ok: false, error: 'date' };
        r.fin = b.fin;
      }
      await store.setJSON(cle(r), r);
      if (cle(r) !== f.k) await store.delete(f.k);
      return { ok: true, reservation: r };
    }
    case 'supprimer': {
      const f = await trouver(store, String(b.code || ''));
      if (f) await store.delete(f.k);
      return { ok: true };
    }
    case 'catalogue': {
      const c = nettoyerCatalogue(b.catalogue);
      if (!c) return { ok: false, error: 'catalogue' };
      await store.setJSON('catalogue', c);
      return { ok: true, catalogue: c };
    }
    default:
      return { ok: false, error: 'action' };
  }
}
