// Site du kotésport : catalogue, disponibilités et réservations.
// Les réglages sont dans config.js : normalement, pas besoin de modifier ce fichier.
{
const C = window.KOT || {};
const ICONES = ['foot', 'volley', 'filet', 'pingpong', 'arc', 'basket', 'frisbee', 'badminton', 'autre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fLong = d => cap(new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }).format(d));
const fShort = d => new Intl.DateTimeFormat('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
const eur = n => (Math.round(n * 100) / 100).toLocaleString('fr-BE') + ' €';
const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const store = {
  get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
};

const durees = Array.isArray(C.durees) && C.durees.length ? C.durees : [{ jours: 0, label: 'Même jour' }, { jours: 1, label: '1 jour' }, { jours: 2, label: '2 jours' }, { jours: 3, label: '3 jours' }, { jours: 7, label: '1 semaine' }];
const creneaux = Array.isArray(C.creneaux) && C.creneaux.length ? C.creneaux : ['18:00', '18:30', '19:00', '19:30', '20:00'];
const joursRetrait = Array.isArray(C.joursRetrait) && C.joursRetrait.length ? C.joursRetrait : [0, 1, 2, 3, 4, 5, 6];
// L'ancienne adresse GitHub Pages renvoie vers le vrai site (Netlify)
const surGithub = location.hostname.endsWith('github.io');
if (C.siteUrl && surGithub) location.replace(C.siteUrl + location.hash);
const API = C.apiUrl || '/api';
// Mode démo : fichier ouvert sur l'ordinateur, page GitHub Pages, ou demandé dans config.js
const demo = C.demo === true || location.protocol === 'file:' || surGithub;
document.body.classList.toggle('demo', demo);

let cat = [], resas = [], etat = 'loading', filtre = 'Tout', recherche = '';
const sel = new Map();
const f = { date: '', heure: creneaux[0], jours: durees[Math.min(1, durees.length - 1)].jours };

function prochainJour() {
  let d = today();
  for (let i = 0; i < 14; i++) { if (joursRetrait.includes(d.getDay())) return d; d = add(d, 1); }
  return today();
}
f.date = iso(prochainJour());

// ---------- Disponibilités ----------
const actif = r => !/^(rendu|annul)/i.test(String(r.statut || '').trim());
function pris(id, jour) {
  let n = 0;
  for (const r of resas) {
    if (!actif(r) || jour < r.debut || jour > r.fin) continue;
    for (const it of r.items) if (it.id === id) n += it.qty;
  }
  return n;
}
const libreLe = (it, jour) => Math.max(0, it.qty - pris(it.id, jour));
function librePeriode(it, debut, jours) {
  let m = it.qty;
  const d0 = parse(debut);
  for (let i = 0; i <= jours; i++) m = Math.min(m, libreLe(it, iso(add(d0, i))));
  return m;
}
const byId = id => cat.find(i => i.id === id);

const norm = i => ({
  id: String(i.id ?? '').trim(),
  nom: String(i.nom || i.id || ''),
  categorie: String(i.categorie || 'Divers'),
  description: String(i.description || ''),
  qty: Math.max(0, Math.floor(Number(i.qty) || 0)),
  caution: Math.max(0, Number(i.caution) || 0),
  icone: ICONES.includes(i.icone) ? i.icone : 'autre'
});

// Réservations d'exemple, seulement en mode démo
function demoResas() {
  const t = today();
  const r = (o, j, items) => ({ statut: 'À retirer', debut: iso(add(t, o)), fin: iso(add(t, o + j)), items });
  return [
    r(0, 2, [{ id: 'foot', qty: 2 }]),
    r(1, 0, [{ id: 'pingpong', qty: 1 }]),
    r(3, 1, [{ id: 'filet', qty: 1 }, { id: 'volley', qty: 2 }]),
    r(6, 7, [{ id: 'arc', qty: 2 }]),
    r(9, 2, [{ id: 'foot', qty: 4 }])
  ];
}

async function load() {
  etat = 'loading';
  render();
  if (demo) {
    cat = (C.catalogueDemo || []).map(norm).filter(i => i.id);
    resas = [...demoResas(), ...store.get('ks-demo-resas', [])];
    etat = 'ok';
    render();
    return;
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const rep = await fetch(API + '/etat', { signal: ctl.signal, cache: 'no-store' });
    const j = await rep.json();
    if (!j.ok) throw new Error(j.error || 'erreur');
    cat = (j.catalogue || []).map(norm).filter(i => i.id);
    resas = (j.reservations || [])
      .filter(x => x && x.debut && x.fin && Array.isArray(x.items))
      .map(x => ({ statut: String(x.statut || ''), debut: String(x.debut), fin: String(x.fin), items: x.items.map(it => ({ id: String(it.id), qty: Number(it.qty) || 0 })) }));
    etat = 'ok';
  } catch (e) {
    etat = 'erreur';
  } finally {
    clearTimeout(timer);
  }
  render();
}

// ---------- Affichage ----------
function render() {
  for (const id of [...sel.keys()]) if (etat === 'ok' && !byId(id)) sel.delete(id);
  renderStats();
  renderChips();
  renderGrid();
  renderSel();
}

function renderStats() {
  if (etat !== 'ok') { $('#st-types').textContent = '–'; $('#st-libres').textContent = '–'; return; }
  const t = iso(today());
  $('#st-types').textContent = cat.length;
  $('#st-libres').textContent = cat.reduce((s, i) => s + libreLe(i, t), 0);
}

function renderChips() {
  const cats = ['Tout', ...new Set(cat.map(i => i.categorie))];
  if (!cats.includes(filtre)) filtre = 'Tout';
  $('#chips').innerHTML = cats.length > 2
    ? cats.map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === filtre}">${esc(c)}</button>`).join('')
    : '';
}

function renderGrid() {
  const g = $('#grid');
  if (etat === 'loading') { g.innerHTML = '<p class="state">Chargement du matériel et des disponibilités…</p>'; return; }
  if (etat === 'erreur') { g.innerHTML = '<div class="state"><p>Impossible de charger le catalogue pour l’instant. Vérifie ta connexion et réessaie.</p><button class="btn" type="button" data-act="reload">Réessayer</button></div>'; return; }
  const t = today();
  const list = cat.filter(i => (filtre === 'Tout' || i.categorie === filtre) &&
    (!recherche || (i.nom + ' ' + i.description + ' ' + i.categorie).toLowerCase().includes(recherche)));
  if (!list.length) { g.innerHTML = `<p class="state">${cat.length ? 'Aucun matériel ne correspond à ta recherche.' : 'Le catalogue est vide pour le moment.'}</p>`; return; }
  g.innerHTML = list.map(i => {
    const libre = libreLe(i, iso(t));
    const cases = Array.from({ length: 14 }, (_, k) => {
      const d = add(t, k), l = libreLe(i, iso(d));
      const c = l <= 0 ? 'full' : l < i.qty ? 'part' : '';
      return `<li class="${c}" title="${esc(fShort(d))} : ${l} libre${l > 1 ? 's' : ''} sur ${i.qty}"><b>${'dlmmjvs'[d.getDay()]}</b>${d.getDate()}</li>`;
    }).join('');
    return `<article class="card">
      <div class="pic"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${i.icone}"/></svg></div>
      <div class="body">
        <p class="kind">${esc(i.categorie)}</p>
        <h3>${esc(i.nom)}</h3>
        <p class="desc">${esc(i.description)}</p>
        <p class="dispo${libre <= 0 ? ' no' : ''}"><strong>${libre} sur ${i.qty}</strong> libre${libre > 1 ? 's' : ''} aujourd’hui</p>
        <ol class="strip" aria-label="Disponibilités des 14 prochains jours">${cases}</ol>
        <div class="cf"><span>Caution ${eur(i.caution)}</span><button type="button" class="btn" data-add="${esc(i.id)}"${i.qty ? '' : ' disabled'}>Réserver</button></div>
      </div>
    </article>`;
  }).join('');
}

function renderSel() {
  const box = $('#sel');
  const focus = document.activeElement && box.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  if (!sel.size) {
    box.innerHTML = '<p class="empty">Rien pour l’instant. Clique sur « Réserver » dans le catalogue ou ajoute du matériel ci-dessous.</p>';
  } else {
    box.innerHTML = [...sel].map(([id, n]) => {
      const it = byId(id);
      if (!it) return '';
      const l = librePeriode(it, f.date, f.jours);
      const info = l <= 0 ? 'Complet sur cette période' : `${l} libre${l > 1 ? 's' : ''} sur cette période`;
      return `<div class="line${n > l ? ' bad' : ''}">
        <svg viewBox="0 0 120 120" aria-hidden="true"><use href="#i-${it.icone}"/></svg>
        <div class="ln"><strong>${esc(it.nom)}</strong><span>${info}</span></div>
        <button type="button" class="x" data-rm="${esc(id)}" aria-label="Retirer ${esc(it.nom)}">×</button>
        <div class="qty"><button type="button" data-q="-1" data-id="${esc(id)}" aria-label="Un ${esc(it.nom)} de moins">−</button><output aria-live="polite">${n}</output><button type="button" data-q="1" data-id="${esc(id)}" aria-label="Un ${esc(it.nom)} de plus"${n >= l ? ' disabled' : ''}>+</button></div>
      </div>`;
    }).join('');
  }
  if (focus && focus.q && focus.id) {
    const b = [...box.querySelectorAll('[data-q]')].find(x => x.dataset.q === focus.q && x.dataset.id === focus.id);
    if (b && !b.disabled) b.focus();
  }
  const opts = cat.filter(i => !sel.has(i.id) && i.qty > 0);
  const addSel = $('#f-add');
  addSel.innerHTML = `<option value="">${etat === 'ok' ? (opts.length ? 'Choisir…' : 'Tout le matériel est déjà sélectionné') : 'Chargement…'}</option>` +
    opts.map(i => `<option value="${esc(i.id)}">${esc(i.nom)} · caution ${eur(i.caution)}</option>`).join('');
  addSel.disabled = !opts.length;
  renderRetour();
  renderCaution();
}

function texteJours() {
  if (joursRetrait.length >= 7) return '';
  const noms = joursRetrait.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(j => JOURS[j]);
  return 'Le retrait se fait le ' + (noms.length > 1 ? noms.slice(0, -1).join(', ') + ' et ' + noms.at(-1) : noms[0]) + '.';
}

function renderRetour() {
  const el = $('#f-retour');
  if (!f.date) { el.textContent = 'Choisis un jour de retrait.'; el.className = 'retour warn'; return; }
  const d = parse(f.date);
  if (!joursRetrait.includes(d.getDay())) { el.textContent = 'Pas de retrait ce jour-là. ' + texteJours(); el.className = 'retour warn'; return; }
  el.className = 'retour';
  el.textContent = f.jours === 0
    ? `À rendre le jour même : ${fLong(d).toLowerCase()}.`
    : `Retour prévu : ${fLong(add(d, f.jours)).toLowerCase()}.`;
}

function totalCaution() {
  let s = 0;
  for (const [id, n] of sel) { const it = byId(id); if (it) s += it.caution * n; }
  return s;
}
function renderCaution() {
  const t = totalCaution();
  $('#f-caution').innerHTML = `<span>Caution à prévoir au retrait</span><b>${eur(t)}</b><p>${esc(C.cautionInfo || 'Prêt gratuit. La caution t’est rendue quand tu ramènes le matériel.')}</p>`;
}

// ---------- Formulaire ----------
function initForm() {
  const dIn = $('#f-date');
  dIn.min = iso(today());
  dIn.max = iso(add(today(), 120));
  dIn.value = f.date;
  $('#f-heure').innerHTML = creneaux.map(h => `<option>${esc(h)}</option>`).join('');
  $('#f-duree').innerHTML = durees.map((d, k) => `<label class="chip"><input type="radio" name="jours" id="dur-${k}" value="${Number(d.jours) || 0}"${Number(d.jours) === f.jours ? ' checked' : ''}><span>${esc(d.label)}</span></label>`).join('');
  const max = Math.max(...durees.map(d => Number(d.jours) || 0));
  $('#dmax').textContent = max === 7 ? '1 semaine' : max === 0 ? 'La journée' : pl(max, 'jour');
  const moi = store.get('ks-moi', {});
  $('#f-nom').value = moi.nom || '';
  $('#f-email').value = moi.email || '';
  $('#f-gsm').value = moi.gsm || '';
  // Infos pratiques
  $('#i-lieu').textContent = C.lieuRetrait || 'Au kot';
  $('#i-horaires').textContent = C.horaires || texteJours();
  const mail = $('#i-mail');
  if (C.contactEmail) { mail.textContent = C.contactEmail; mail.href = 'mailto:' + C.contactEmail; }
  else mail.parentElement.parentElement.hidden = true;
  $('#f-contact').textContent = C.contactEmail ? 'Contact : ' + C.contactEmail : '';
}

function marquer(id) {
  const el = $('#' + id);
  el.setAttribute('aria-invalid', 'true');
  el.focus();
}
function valider() {
  for (const el of document.querySelectorAll('#f [aria-invalid]')) el.removeAttribute('aria-invalid');
  if (etat !== 'ok') return 'Le catalogue n’est pas encore chargé.';
  if (!sel.size) { $('#f-add').focus(); return 'Choisis au moins un objet.'; }
  if (!f.date || f.date < iso(today())) { marquer('f-date'); return 'Choisis un jour de retrait à partir d’aujourd’hui.'; }
  if (!joursRetrait.includes(parse(f.date).getDay())) { marquer('f-date'); return 'Pas de retrait ce jour-là. ' + texteJours(); }
  for (const [id, n] of sel) {
    const it = byId(id);
    const l = librePeriode(it, f.date, f.jours);
    if (n > l) return l <= 0 ? `${it.nom} : déjà complet sur cette période. Change de date ou retire-le.` : `${it.nom} : il n’en reste que ${l} sur cette période.`;
  }
  const nom = $('#f-nom').value.trim(), email = $('#f-email').value.trim(), gsm = $('#f-gsm').value.trim();
  if (nom.length < 2) { marquer('f-nom'); return 'Indique ton nom et ton prénom.'; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { marquer('f-email'); return 'Ton adresse e-mail n’a pas l’air correcte.'; }
  if (gsm.replace(/\D/g, '').length < 8) { marquer('f-gsm'); return 'Indique un numéro de GSM pour qu’on puisse te joindre.'; }
  if (!$('#f-ok').checked) { $('#f-ok').focus(); return 'Coche l’engagement à rendre le matériel à temps.'; }
  return '';
}

function code() {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = 'KS-';
  for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

async function envoyer(e) {
  e.preventDefault();
  const err = $('#f-err');
  const msg = valider();
  err.textContent = msg;
  if (msg) return;
  const items = [...sel].map(([id, qty]) => ({ id, qty }));
  const body = {
    action: 'reserver', date: f.date, heure: $('#f-heure').value, jours: f.jours, items,
    nom: $('#f-nom').value.trim(), email: $('#f-email').value.trim(), gsm: $('#f-gsm').value.trim(), message: $('#f-msg').value.trim()
  };
  store.set('ks-moi', { nom: body.nom, email: body.email, gsm: body.gsm });
  const go = $('#f-go');
  go.disabled = true;
  go.textContent = 'Envoi en cours…';
  try {
    let res;
    if (demo) {
      res = { ok: true, code: code(), mail: false };
      const saved = store.get('ks-demo-resas', []);
      saved.push({ statut: 'À retirer', debut: f.date, fin: iso(add(parse(f.date), f.jours)), items, code: res.code });
      store.set('ks-demo-resas', saved);
    } else {
      const rep = await fetch(API + '/reserver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      res = rep.status === 429 ? { ok: false, error: 'limite' } : await rep.json();
    }
    if (res.ok) {
      succes(res.code, body);
      load();
    } else if (res.error === 'limite') {
      err.textContent = 'Trop de tentatives d’un coup. Attends une minute puis réessaie.';
    } else if (res.error === 'indisponible') {
      const m = (res.manque || []).map(x => `${x.nom} (${x.libre} libre${x.libre > 1 ? 's' : ''})`).join(', ');
      err.textContent = 'Quelqu’un vient de réserver avant toi : ' + (m || 'un objet n’est plus disponible') + '. Les disponibilités ont été mises à jour.';
      load();
    } else {
      err.textContent = 'La réservation n’a pas pu être enregistrée. Réessaie dans un instant.';
    }
  } catch (x) {
    err.textContent = 'Connexion impossible : la réservation n’est pas partie. Vérifie ta connexion et réessaie.';
  } finally {
    go.disabled = false;
    go.textContent = 'Envoyer ma réservation';
  }
}

function succes(c, b) {
  const d = parse(b.date), r = add(d, b.jours);
  const lignes = b.items.map(x => { const it = byId(x.id); return `<li>${x.qty} × ${esc(it ? it.nom : x.id)}</li>`; }).join('');
  const total = totalCaution();
  $('#f').hidden = true;
  const box = $('#done');
  box.hidden = false;
  box.innerHTML = `<p class="k">Réservation enregistrée</p>
    <h3>Ton code : <span>${esc(c)}</span></h3>
    <ul>${lignes}</ul>
    <dl>
      <div><dt>Retrait</dt><dd>${esc(fLong(d))} à ${esc(b.heure)}</dd></div>
      <div><dt>Retour</dt><dd>${esc(b.jours === 0 ? 'Le jour même' : fLong(r))}</dd></div>
      <div><dt>Caution à prévoir</dt><dd>${eur(total)}</dd></div>
      <div><dt>Où</dt><dd>${esc(C.lieuRetrait || 'Au kot')}</dd></div>
    </dl>
    <p>${demo ? 'Mode démo : cette réservation est gardée seulement dans ton navigateur.' : 'Note bien ce code (fais une capture d’écran) et montre-le au kot au moment du retrait.'}</p>
    <button type="button" class="btn" data-act="new">Faire une autre réservation</button>`;
  box.focus();
  box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function nouvelle() {
  sel.clear();
  $('#f-msg').value = '';
  $('#f-ok').checked = false;
  $('#f-err').textContent = '';
  $('#done').hidden = true;
  $('#f').hidden = false;
  renderSel();
  $('#f-add').focus();
}

// ---------- Événements ----------
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.add) {
    const id = t.dataset.add;
    if (!sel.has(id)) sel.set(id, 1);
    if ($('#f').hidden) nouvelle(); else renderSel();
    $('#reserver').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#reserver');
  } else if (t.dataset.cat) {
    filtre = t.dataset.cat;
    renderChips();
    renderGrid();
  } else if (t.dataset.q) {
    const id = t.dataset.id, n = (sel.get(id) || 0) + Number(t.dataset.q);
    if (n <= 0) sel.delete(id); else sel.set(id, n);
    renderSel();
  } else if (t.dataset.rm) {
    sel.delete(t.dataset.rm);
    renderSel();
    $('#f-add').focus();
  } else if (t.dataset.act === 'reload') {
    load();
  } else if (t.dataset.act === 'new') {
    nouvelle();
  }
});
$('#f-add').addEventListener('change', e => {
  const id = e.target.value;
  if (id) { sel.set(id, 1); renderSel(); $('#f-add').focus(); }
});
$('#f-date').addEventListener('change', e => { f.date = e.target.value; e.target.removeAttribute('aria-invalid'); renderSel(); });
$('#f-duree').addEventListener('change', e => { if (e.target.name === 'jours') { f.jours = Number(e.target.value); renderSel(); } });
$('#q').addEventListener('input', e => { recherche = e.target.value.trim().toLowerCase(); renderGrid(); });
for (const id of ['f-nom', 'f-email', 'f-gsm']) $('#' + id).addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
$('#f').addEventListener('submit', envoyer);

initForm();
load();
}
