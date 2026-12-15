/**
 * Kotésport : réservations de matériel enregistrées dans ce Google Sheet.
 *
 * Installation (détails dans README.md) :
 *  1. Dans le Google Sheet : Extensions > Apps Script, colle tout ce fichier.
 *  2. Choisis la fonction « installer » en haut, clique sur Exécuter et accepte les autorisations.
 *  3. Déployer > Nouveau déploiement > type « Application Web »
 *     Exécuter en tant que : Moi   |   Qui a accès : Tout le monde
 *  4. Copie l'URL obtenue dans config.js (scriptUrl).
 *
 * Après une modification de ce code : Déployer > Gérer les déploiements > crayon > Version : Nouvelle version.
 */

const REGLAGES = {
  emailKot: '',          // adresse qui reçoit un mail à chaque réservation ('' = pas de mail)
  mailEtudiant: true,    // envoie un récapitulatif à la personne qui réserve
  dureeMax: 14,          // nombre de jours maximum accepté
  fuseau: 'Europe/Brussels',
  nomKot: 'kotésport',
  lieuRetrait: 'Au kot (adresse à compléter)'
};

const ONGLET_CATALOGUE = 'Catalogue';
const ONGLET_RESAS = 'Réservations';
const ENTETES_CAT = ['ID', 'Nom', 'Catégorie', 'Description', 'Quantité', 'Caution (€)', 'Icône', 'Actif'];
const ENTETES_RES = ['Code', 'Statut', 'Retrait le', 'Heure', 'Retour le', 'Matériel', 'Caution (€)', 'Nom', 'E-mail', 'GSM', 'Message', 'Reçue le'];
const STATUTS = ['À retirer', 'Retiré', 'Rendu', 'Annulé'];
const ICONES = ['foot', 'volley', 'filet', 'pingpong', 'arc', 'basket', 'frisbee', 'badminton', 'autre'];
const EXEMPLES = [
  ['foot', 'Ballon de foot', 'Ballons', 'Taille 5, pour jouer sur herbe ou sur synthétique.', 4, 10, 'foot', 'oui'],
  ['volley', 'Ballon de volley', 'Ballons', 'Ballon souple, en salle ou en beach.', 3, 10, 'volley', 'oui'],
  ['filet', 'Filet de volley', 'Terrain', 'Filet complet à installer dehors ou en salle.', 1, 30, 'filet', 'oui'],
  ['pingpong', 'Set de ping-pong', 'Raquettes', 'Deux raquettes et trois balles.', 3, 10, 'pingpong', 'oui'],
  ['arc', "Kit tir à l'arc", 'Tir', 'Arc, flèches et cible en mousse.', 2, 40, 'arc', 'oui']
];

/** À lancer une fois depuis l'éditeur : crée les onglets et demande les autorisations. */
function installer() {
  onglet_(ONGLET_CATALOGUE);
  onglet_(ONGLET_RESAS);
  if (REGLAGES.mailEtudiant || REGLAGES.emailKot) MailApp.getRemainingDailyQuota();
}

/** Le site lit le catalogue et les périodes déjà réservées (sans les noms ni les contacts). */
function doGet() {
  const cat = lireCatalogue_();
  const resas = lireResas_(cat).filter(r => actif_(r.statut)).map(r => ({ statut: r.statut, debut: r.debut, fin: r.fin, items: r.items }));
  return sortie_({ ok: true, catalogue: cat, reservations: resas });
}

/** Le site envoie une réservation. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action !== 'reserver') return sortie_({ ok: false, error: 'action' });

    const cat = lireCatalogue_();
    const parId = {};
    cat.forEach(i => { parId[i.id] = i; });

    const jours = Math.round(Number(d.jours));
    if (!(jours >= 0 && jours <= REGLAGES.dureeMax)) return sortie_({ ok: false, error: 'duree' });
    const debut = String(d.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(debut) || debut < aujourdhui_()) return sortie_({ ok: false, error: 'date' });
    const nom = texte_(d.nom, 80), email = texte_(d.email, 120), gsm = texte_(d.gsm, 30);
    const message = texte_(d.message, 500), heure = texte_(d.heure, 5);
    if (nom.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || gsm.replace(/\D/g, '').length < 8) {
      return sortie_({ ok: false, error: 'coordonnees' });
    }

    const vus = {};
    const items = (Array.isArray(d.items) ? d.items : [])
      .map(x => ({ id: String(x.id), qty: Math.round(Number(x.qty)) }))
      .filter(x => parId[x.id] && x.qty > 0 && !vus[x.id] && (vus[x.id] = true));
    if (!items.length) return sortie_({ ok: false, error: 'materiel' });

    const toutes = lireResas_(cat);
    const actives = toutes.filter(r => actif_(r.statut));
    const manque = [];
    items.forEach(it => {
      const libre = librePeriode_(parId[it.id], actives, debut, jours);
      if (it.qty > libre) manque.push({ id: it.id, nom: parId[it.id].nom, libre: libre });
    });
    if (manque.length) return sortie_({ ok: false, error: 'indisponible', manque: manque });

    const codes = {};
    toutes.forEach(r => { codes[r.code] = true; });
    let code;
    do { code = nouveauCode_(); } while (codes[code]);

    const fin = ajouterJours_(debut, jours);
    const materiel = items.map(it => it.qty + ' × ' + parId[it.id].nom).join(' + ');
    const caution = items.reduce((s, it) => s + it.qty * parId[it.id].caution, 0);
    onglet_(ONGLET_RESAS).appendRow([code, STATUTS[0], debut, heure, fin, materiel, caution, nom, email, gsm, message, new Date()]);

    let mail = false;
    try {
      const resume = 'Code : ' + code + '\nMatériel : ' + materiel.split(' + ').join(', ') +
        '\nRetrait : ' + joli_(debut) + ' à ' + heure + '\nRetour : ' + joli_(fin) +
        '\nCaution à prévoir : ' + caution + ' €\nOù : ' + REGLAGES.lieuRetrait;
      if (REGLAGES.mailEtudiant) {
        MailApp.sendEmail(email, 'Ta réservation au ' + REGLAGES.nomKot + ' (' + code + ')',
          'Salut ' + nom + ',\n\nTa réservation est bien enregistrée.\n\n' + resume +
          '\n\nLe prêt est gratuit : la caution t\'est rendue quand tu ramènes le matériel.\n\nÀ bientôt,\nLe ' + REGLAGES.nomKot);
        mail = true;
      }
      if (REGLAGES.emailKot) {
        MailApp.sendEmail(REGLAGES.emailKot, 'Nouvelle réservation ' + code + ' : ' + nom,
          resume + '\n\nNom : ' + nom + '\nE-mail : ' + email + '\nGSM : ' + gsm + (message ? '\nMessage : ' + message : ''));
      }
    } catch (x) { /* un mail raté n'annule pas la réservation */ }

    return sortie_({ ok: true, code: code, fin: fin, caution: caution, mail: mail });
  } catch (x) {
    return sortie_({ ok: false, error: 'serveur', message: String(x) });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* rien */ }
  }
}

// ---------- Lecture du Sheet ----------

function lireCatalogue_() {
  const v = onglet_(ONGLET_CATALOGUE).getDataRange().getValues().slice(1);
  return v.filter(r => r[1] !== '' && !/^non$/i.test(String(r[7]).trim())).map(r => {
    const nom = String(r[1]).trim();
    const icone = String(r[6]).trim().toLowerCase();
    return {
      id: String(r[0]).trim() || slug_(nom),
      nom: nom,
      categorie: String(r[2]).trim() || 'Divers',
      description: String(r[3]).trim(),
      qty: Math.max(0, Math.floor(Number(r[4]) || 0)),
      caution: Math.max(0, Number(r[5]) || 0),
      icone: ICONES.indexOf(icone) >= 0 ? icone : 'autre'
    };
  });
}

/** La colonne « Matériel » fait foi : tu peux la corriger à la main, ex. « 2 × Ballon de foot + 1 × Filet de volley ». */
function lireResas_(cat) {
  const parNom = {};
  cat.forEach(i => { parNom[i.nom.toLowerCase()] = i.id; parNom[i.id.toLowerCase()] = i.id; });
  const v = onglet_(ONGLET_RESAS).getDataRange().getValues().slice(1);
  return v.filter(r => r[0] !== '' || r[5] !== '').map(r => {
    const debut = date_(r[2]);
    const fin = date_(r[4]) || debut;
    const items = String(r[5]).split('+').map(p => {
      const m = p.trim().match(/^(\d+)\s*[×x*]\s*(.+)$/i);
      const qty = m ? Number(m[1]) : 1;
      const id = parNom[(m ? m[2] : p).trim().toLowerCase()];
      return id ? { id: id, qty: qty } : null;
    }).filter(Boolean);
    return { code: String(r[0]), statut: String(r[1]), debut: debut, fin: fin, items: items };
  }).filter(r => r.debut);
}

function actif_(statut) {
  return !/^(rendu|annul)/i.test(String(statut || '').trim());
}

function librePeriode_(item, resas, debut, jours) {
  let min = item.qty;
  for (let k = 0; k <= jours; k++) {
    const jour = ajouterJours_(debut, k);
    let pris = 0;
    resas.forEach(r => {
      if (jour < r.debut || jour > r.fin) return;
      r.items.forEach(it => { if (it.id === item.id) pris += it.qty; });
    });
    min = Math.min(min, item.qty - pris);
  }
  return Math.max(0, min);
}

// ---------- Outils ----------

function onglet_(nom) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nom);
  if (sh) return sh;
  sh = ss.insertSheet(nom);
  const entetes = nom === ONGLET_CATALOGUE ? ENTETES_CAT : ENTETES_RES;
  sh.getRange(1, 1, 1, entetes.length).setValues([entetes])
    .setFontWeight('bold').setBackground('#d71920').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  if (nom === ONGLET_CATALOGUE) {
    sh.getRange(2, 1, EXEMPLES.length, EXEMPLES[0].length).setValues(EXEMPLES);
    sh.getRange('G2:G').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ICONES, true).setAllowInvalid(true).build());
    sh.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['oui', 'non'], true).build());
    sh.setColumnWidth(4, 320);
  } else {
    sh.getRange('C:E').setNumberFormat('@');
    sh.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).build());
    sh.setColumnWidth(6, 300);
  }
  sh.autoResizeColumns(1, 3);
  return sh;
}

function sortie_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function texte_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

function date_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, REGLAGES.fuseau, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return s;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

function aujourdhui_() {
  return Utilities.formatDate(new Date(), REGLAGES.fuseau, 'yyyy-MM-dd');
}

function ajouterJours_(iso, n) {
  const p = iso.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.toISOString().slice(0, 10);
}

function joli_(iso) {
  const p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function nouveauCode_() {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = 'KS-';
  for (let i = 0; i < 4; i++) s += a.charAt(Math.floor(Math.random() * a.length));
  return s;
}

function slug_(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
