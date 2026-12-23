# Site du kotésport : prêt de matériel

Un site d'une page : accueil, présentation du kot, catalogue avec les disponibilités des 14 prochains jours, et formulaire de réservation (matériel, jour et heure de retrait, durée, coordonnées, caution). Hébergé gratuitement sur **Cloudflare Pages**, qui enregistre aussi les réservations dans une base de données D1 : pas besoin de Google Sheet.

- Site : https://kotesport.pages.dev (mise en ligne en cours)
- Espace kot (membres) : https://kotesport.pages.dev/admin.html

En attendant, l'ancienne adresse GitHub Pages affiche le site en mode démo.

## Gérer le kot au quotidien : l'Espace kot

Ouvre l'Espace kot et entre le mot de passe du kot.

**Onglet Réservations** : chaque réservation avec le nom, l'e-mail, le GSM, le matériel, la caution et un code (`KS-XXXX`) que la personne te montre au retrait.

- `À retirer` : réservé, pas encore venu le chercher
- `Retiré` : le matériel est sorti (pense à prendre la caution)
- `Rendu` : le matériel est revenu, il redevient libre tout de suite sur le site
- `Annulé` : la réservation ne compte plus

Pour prolonger un prêt, change la date **Retour prévu**. Tout est enregistré dès que tu changes un champ.

**Onglet Catalogue** : ajoute, modifie ou cache des objets (nom, catégorie, description, quantité, caution, icône), puis clique sur **Enregistrer le catalogue**. Le site public se met à jour tout de suite.

Icônes possibles : `foot`, `volley`, `filet`, `pingpong`, `arc`, `basket`, `frisbee`, `badminton`, `autre`.

**Changer le mot de passe** : dans le tableau de bord Cloudflare, *Workers & Pages > kotesport > Settings > Variables and Secrets*, modifie `ADMIN_PASSWORD`, puis relance une publication.

## Modifier les textes du site

| Fichier | À quoi il sert |
|---|---|
| `config.js` | **Les réglages** : lieu, horaires, contact, jours et heures de retrait, durées proposées |
| `index.html` | Les textes du site (titre, présentation, étapes) |
| `style.css` | Les couleurs (le rouge principal est `--hero`, en haut du fichier) |
| `app.js`, `admin.html`, `admin.js` | Le fonctionnement du site et de l'Espace kot |
| `functions/`, `lib/` | La partie serveur qui enregistre les réservations |

## Comment ça marche (technique)

- `functions/api/etat.js` : `GET /api/etat`, catalogue et périodes réservées, sans noms ni contacts.
- `functions/api/reserver.js` : `POST /api/reserver`, vérifie les disponibilités et enregistre la réservation. Si deux personnes réservent le dernier objet au même moment, la première garde sa place.
- `functions/api/admin.js` : `POST /api/admin`, protégé par le secret `ADMIN_PASSWORD`.
- `lib/core.mjs` : les règles de réservation. `lib/d1store.mjs` : le stockage dans D1 (table `kv` créée automatiquement).
- `wrangler.toml` : réglages Cloudflare (base D1 liée sous le nom `DB`).
- Publication : `node scripts/build.mjs` copie le site dans `public/`, puis `npx wrangler pages deploy`.
- Ouvrir `index.html` directement sur l'ordinateur lance un mode démo, avec le catalogue d'exemple de `config.js`.
