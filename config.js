// =====================================================================
//  Réglages du site du kotésport
//  C'est ici que tu modifies les infos pratiques, sans toucher au reste.
//  Garde bien les guillemets "..." et les virgules en fin de ligne.
// =====================================================================

window.KOT = {

  // Adresse de ton Apps Script (voir README.md, étape « Brancher le Google Sheet »).
  // Tant que c'est vide, le site tourne en MODE DÉMO : les réservations
  // restent dans le navigateur de la personne et le catalogue vient d'en bas.
  scriptUrl: "",

  // Infos pratiques affichées sur le site
  lieuRetrait: "Au kot (adresse à compléter)",
  horaires: "Du lundi au vendredi, entre 18h et 20h",
  contactEmail: "kotesport@exemple.be",

  // Jours où l'on peut venir chercher le matériel
  // 0 = dimanche, 1 = lundi, 2 = mardi, 3 = mercredi, 4 = jeudi, 5 = vendredi, 6 = samedi
  joursRetrait: [1, 2, 3, 4, 5],

  // Heures de retrait proposées dans le formulaire
  creneaux: ["18:00", "18:30", "19:00", "19:30", "20:00"],

  // Durées de prêt proposées (jours = nombre de jours avant le retour)
  durees: [
    { jours: 0, label: "Même jour" },
    { jours: 1, label: "1 jour" },
    { jours: 2, label: "2 jours" },
    { jours: 3, label: "3 jours" },
    { jours: 7, label: "1 semaine" }
  ],

  // Phrase sur la caution, affichée dans le formulaire
  cautionInfo: "Prêt gratuit. La caution est à laisser au moment du retrait et t'est rendue quand tu ramènes le matériel en bon état.",

  // Catalogue utilisé en mode démo uniquement.
  // Une fois le Google Sheet branché, le catalogue se modifie dans l'onglet « Catalogue » du Sheet.
  // Icônes possibles : foot, volley, filet, pingpong, arc, basket, frisbee, badminton, autre
  catalogueDemo: [
    { id: "foot",     nom: "Ballon de foot",    categorie: "Ballons",   description: "Taille 5, pour jouer sur herbe ou sur synthétique.", qty: 4, caution: 10, icone: "foot" },
    { id: "volley",   nom: "Ballon de volley",  categorie: "Ballons",   description: "Ballon souple, en salle ou en beach.",              qty: 3, caution: 10, icone: "volley" },
    { id: "filet",    nom: "Filet de volley",   categorie: "Terrain",   description: "Filet complet à installer dehors ou en salle.",      qty: 1, caution: 30, icone: "filet" },
    { id: "pingpong", nom: "Set de ping-pong",  categorie: "Raquettes", description: "Deux raquettes et trois balles.",                    qty: 3, caution: 10, icone: "pingpong" },
    { id: "arc",      nom: "Kit tir à l'arc",   categorie: "Tir",       description: "Arc, flèches et cible en mousse.",                   qty: 2, caution: 40, icone: "arc" }
  ]
};
