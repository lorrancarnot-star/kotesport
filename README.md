# Site du kotésport : prêt de matériel

**Site en ligne : https://kotesport.netlify.app**
**Espace kot (membres) : https://kotesport.netlify.app/admin.html**

Un site d'une page : accueil, présentation du kot, catalogue avec les disponibilités des 14 prochains jours, et formulaire de réservation (matériel, jour et heure de retrait, durée, coordonnées, caution). Hébergé gratuitement sur Netlify, qui enregistre aussi les réservations : pas besoin de Google Sheet.

## Gérer le kot au quotidien : l'Espace kot

Ouvre https://kotesport.netlify.app/admin.html et entre le mot de passe du kot.

**Onglet Réservations** : chaque réservation avec le nom, l'e-mail, le GSM, le matériel, la caution et un code (`KS-XXXX`) que la personne te montre au retrait.

- `À retirer` : réservé, pas encore venu le chercher
- `Retiré` : le matériel est sorti (pense à prendre la caution)
- `Rendu` : le matériel est revenu, il redevient libre tout de suite sur le site
- `Annulé` : la réservation ne compte plus

Pour prolonger un prêt, change la date **Retour prévu**. Tout est enregistré dès que tu changes un champ.

**Onglet Catalogue** : ajoute, modifie ou cache des objets (nom, catégorie, description, quantité, caution, icône), puis clique sur **Enregistrer le catalogue**. Le site public se met à jour tout de suite.

Icônes possibles : `foot`, `volley`, `filet`, `pingpong`, `arc`, `basket`, `frisbee`, `badminton`, `autre`.

**Changer le mot de passe** : sur https://app.netlify.com/projects/kotesport, va dans *Project configuration > Environment variables*, modifie `ADMIN_PASSWORD`, puis relance une publication (*Deploys > Trigger deploy*).

## Modifier les textes du site

| Fichier | À quoi il sert |
|---|---|
| `config.js` | **Les réglages** : lieu, horaires, contact, jours et heures de retrait, durées proposées |
| `index.html` | Les textes du site (titre, présentation, étapes) |
| `style.css` | Les couleurs (le rouge principal est `--hero`, en haut du fichier) |
| `app.js`, `admin.html`, `admin.js` | Le fonctionnement du site et de l'Espace kot |
| `netlify/` | La partie serveur qui enregistre les réservations |

Après une modification, il faut republier le site sur Netlify. Le plus simple : demande-le à Claude.

L'ancienne adresse GitHub Pages renvoie automatiquement vers le site Netlify.

## Comment ça marche (technique)

- `netlify/functions/etat.mts` : `GET /api/etat`, catalogue et périodes réservées, sans noms ni contacts.
- `netlify/functions/reserver.mts` : `POST /api/reserver`, vérifie les disponibilités et enregistre la réservation. Si deux personnes réservent le dernier objet au même moment, la première garde sa place.
- `netlify/functions/admin.mts` : `POST /api/admin`, protégé par `ADMIN_PASSWORD`.
- Les données sont stockées dans Netlify Blobs (magasin `kotesport`, région Europe `eu-central-1`).
- Ouvrir `index.html` directement sur l'ordinateur lance un mode démo, avec le catalogue d'exemple de `config.js`.
