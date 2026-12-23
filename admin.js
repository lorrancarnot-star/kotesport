// Espace kot : réservations et catalogue, via /api/admin (mot de passe ADMIN_PASSWORD dans Cloudflare)
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUTS = ['À retirer', 'Retiré', 'Rendu', 'Annulé'];
const ICONES = ['foot', 'volley', 'filet', 'pingpong', 'arc', 'basket', 'frisbee', 'badminton', 'autre'];
const joli = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Intl.DateTimeFormat('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d)); };
const actif = s => !/^(rendu|annul)/i.test(String(s || ''));
const KEY = 'ks-admin';
let mdp = '';
try { mdp = sessionStorage.getItem(KEY) || ''; } catch (e) { /* rien */ }
let resas = [], cat = [], timer;

function msg(t, ok = true) {
  const m = $('#msg');
  m.textContent = t;
  m.className = 'msg ' + (ok ? 'ok' : 'ko');
  clearTimeout(timer);
  if (ok) timer = setTimeout(() => { m.textContent = ''; }, 2500);
}

async function api(body) {
  const utilise = mdp;
  const rep = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-password': utilise }, body: JSON.stringify(body) });
  if (rep.status === 429) return { ok: false, error: 'limite' };
  const j = await rep.json().catch(() => ({ ok: false, error: 'serveur' }));
  if (rep.status === 401 && utilise === mdp) { deconnecter(); $('#login-msg').textContent = 'Mot de passe incorrect.'; }
  return j;
}

function deconnecter() {
  mdp = '';
  try { sessionStorage.removeItem(KEY); } catch (e) { /* rien */ }
  $('#app').hidden = true;
  $('#logout').hidden = true;
  $('#login').hidden = false;
}

async function charger() {
  const j = await api({ action: 'liste', tout: $('#tout').checked });
  if (!j.ok) {
    if (j.error === 'non-configure') { deconnecter(); $('#login-msg').textContent = 'Le mot de passe du kot n’est pas encore réglé dans Cloudflare.'; }
    else if (j.error !== 'mot-de-passe') msg('Chargement impossible, réessaie.', false);
    return false;
  }
  resas = j.reservations;
  cat = j.catalogue;
  renderResas();
  renderCat();
  return true;
}

// ---------- Réservations ----------
function renderResas() {
  const q = $('#q2').value.trim().toLowerCase();
  const fs = $('#fs').value;
  const list = resas.filter(r =>
    (fs === '' || (fs === 'actives' ? actif(r.statut) : r.statut === fs)) &&
    (!q || [r.code, r.nom, r.email, r.gsm, r.materiel, r.message].join(' ').toLowerCase().includes(q)));
  $('#nb').textContent = list.length + ' réservation' + (list.length > 1 ? 's' : '');
  if (!list.length) { $('#rlist').innerHTML = '<p class="empty2">Aucune réservation à afficher.</p>'; return; }
  $('#rlist').innerHTML = list.map(r => `
    <article class="r${actif(r.statut) ? '' : ' off'}" data-code="${esc(r.code)}">
      <div>
        <h3>${esc(r.nom)} <span class="code">${esc(r.code)}</span></h3>
        <p>${esc(r.materiel)}</p>
        <p class="m"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a> · ${esc(r.gsm)}</p>
        ${r.message ? `<p class="m">« ${esc(r.message)} »</p>` : ''}
      </div>
      <div>
        <p><strong>Retrait</strong> ${esc(joli(r.debut))} à ${esc(r.heure)}</p>
        <label for="fin-${esc(r.code)}">Retour prévu</label>
        <input type="date" id="fin-${esc(r.code)}" data-fin value="${esc(r.fin)}" min="${esc(r.debut)}">
        <p class="m">Caution : ${esc(r.caution)} €</p>
      </div>
      <div>
        <label for="st-${esc(r.code)}">Statut</label>
        <select id="st-${esc(r.code)}" data-statut>${STATUTS.map(s => `<option${s === r.statut ? ' selected' : ''}>${s}</option>`).join('')}</select>
        <button type="button" class="del" data-del>Supprimer</button>
      </div>
    </article>`).join('');
}

async function modifier(code, champ, valeur) {
  const j = await api({ action: 'modifier', code, [champ]: valeur });
  if (j.ok) {
    const i = resas.findIndex(r => r.code === code);
    if (i >= 0) resas[i] = j.reservation;
    msg('Enregistré');
    if (champ === 'statut') renderResas();
  } else {
    msg('Pas enregistré : ' + (j.error === 'date' ? 'date de retour invalide.' : 'réessaie.'), false);
    renderResas();
  }
}

// ---------- Catalogue ----------
function renderCat() {
  $('#ctable').innerHTML = cat.map((i, k) => `
    <div class="crow" data-k="${k}">
      <div><label for="n-${k}">Nom</label><input id="n-${k}" data-f="nom" value="${esc(i.nom)}"></div>
      <div><label for="c-${k}">Catégorie</label><input id="c-${k}" data-f="categorie" value="${esc(i.categorie)}"></div>
      <div class="wide"><label for="d-${k}">Description</label><input id="d-${k}" data-f="description" value="${esc(i.description)}"></div>
      <div><label for="q-${k}">Quantité</label><input id="q-${k}" data-f="qty" type="number" min="0" value="${esc(i.qty)}"></div>
      <div><label for="ca-${k}">Caution €</label><input id="ca-${k}" data-f="caution" type="number" min="0" step="1" value="${esc(i.caution)}"></div>
      <div><label for="i-${k}">Icône</label><select id="i-${k}" data-f="icone">${ICONES.map(x => `<option${x === i.icone ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
      <label class="act"><input type="checkbox" data-f="actif"${i.actif !== false ? ' checked' : ''}> Visible</label>
      <button type="button" class="x" data-rmc aria-label="Supprimer ${esc(i.nom)}">×</button>
    </div>`).join('') || '<p class="empty2">Aucun objet. Clique sur « Ajouter un objet ».</p>';
}

function lireCat() {
  return [...document.querySelectorAll('.crow')].map(row => {
    const k = Number(row.dataset.k), o = { ...cat[k] };
    for (const el of row.querySelectorAll('[data-f]')) {
      const f = el.dataset.f;
      o[f] = f === 'actif' ? el.checked : (f === 'qty' || f === 'caution') ? Number(el.value) : el.value;
    }
    return o;
  });
}

// ---------- Événements ----------
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  mdp = $('#pw').value;
  $('#login-msg').textContent = '';
  if (!mdp) { $('#login-msg').textContent = 'Entre le mot de passe.'; return; }
  if (await charger()) {
    try { sessionStorage.setItem(KEY, mdp); } catch (x) { /* rien */ }
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#logout').hidden = false;
    $('#pw').value = '';
  }
});
$('#logout').addEventListener('click', e => { e.preventDefault(); deconnecter(); });
for (const [t, p] of [['#t-res', '#p-res'], ['#t-cat', '#p-cat']]) {
  $(t).addEventListener('click', () => {
    for (const [t2, p2] of [['#t-res', '#p-res'], ['#t-cat', '#p-cat']]) { $(t2).setAttribute('aria-selected', String(t2 === t)); $(p2).hidden = p2 !== p; }
  });
}
$('#q2').addEventListener('input', renderResas);
$('#fs').addEventListener('change', renderResas);
$('#tout').addEventListener('change', charger);
$('#refresh').addEventListener('click', async () => { if (await charger()) msg('À jour'); });
$('#rlist').addEventListener('change', e => {
  const code = e.target.closest('[data-code]')?.dataset.code;
  if (!code) return;
  if (e.target.matches('[data-statut]')) modifier(code, 'statut', e.target.value);
  if (e.target.matches('[data-fin]')) modifier(code, 'fin', e.target.value);
});
$('#rlist').addEventListener('click', async e => {
  if (!e.target.matches('[data-del]')) return;
  const art = e.target.closest('[data-code]');
  const code = art.dataset.code;
  if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = 'Confirmer la suppression'; return; }
  const j = await api({ action: 'supprimer', code });
  if (j.ok) { resas = resas.filter(r => r.code !== code); renderResas(); msg('Réservation supprimée'); }
  else msg('Suppression impossible, réessaie.', false);
});
$('#add').addEventListener('click', () => {
  cat = lireCat();
  cat.push({ id: '', nom: '', categorie: '', description: '', qty: 1, caution: 10, icone: 'autre', actif: true });
  renderCat();
  $(`#n-${cat.length - 1}`).focus();
});
$('#ctable').addEventListener('click', e => {
  if (!e.target.matches('[data-rmc]')) return;
  const k = Number(e.target.closest('.crow').dataset.k);
  cat = lireCat();
  cat.splice(k, 1);
  renderCat();
  msg('Objet retiré : pense à enregistrer le catalogue', false);
});
$('#save').addEventListener('click', async () => {
  const j = await api({ action: 'catalogue', catalogue: lireCat() });
  if (j.ok) { cat = j.catalogue; renderCat(); msg('Catalogue enregistré'); }
  else msg('Catalogue non enregistré, réessaie.', false);
});

// Session déjà ouverte dans cet onglet
if (mdp) charger().then(ok => { if (ok) { $('#login').hidden = true; $('#app').hidden = false; $('#logout').hidden = false; } });
}
