# Site du kotésport : prêt de matériel

Un site d'une page : accueil, présentation du kot, catalogue avec les disponibilités des 14 prochains jours, et formulaire de réservation (matériel, jour et heure de retrait, durée, coordonnées, caution).

## Les fichiers

| Fichier | À quoi il sert |
|---|---|
| `index.html` | Les textes du site (titre, présentation, étapes) |
| `config.js` | **Les réglages** : lieu, horaires, contact, jours et heures de retrait, durées, adresse du Google Sheet |
| `style.css` | Les couleurs et la mise en page (le rouge principal est `--hero`, en haut du fichier) |
| `app.js` | Le fonctionnement du site, pas besoin d'y toucher |
| `apps-script/Code.gs` | Le petit programme à coller dans le Google Sheet |

## Comment le site marche

- **Sans Google Sheet (mode démo)** : le site fonctionne, mais chaque réservation reste dans le navigateur de la personne. Un bandeau jaune le signale.
- **Avec le Google Sheet** : le catalogue vient de l'onglet `Catalogue`, chaque réservation arrive comme une ligne dans l'onglet `Réservations`, et tout le monde voit ce qui est déjà pris. Deux personnes ne peuvent pas réserver le même objet aux mêmes dates : le script vérifie avant d'enregistrer.

Le site public ne montre jamais les noms ni les contacts : seulement les dates et le matériel réservé.

## Brancher le Google Sheet (environ 5 minutes)

1. Crée un nouveau Google Sheet (par exemple « Kotésport réservations »).
2. Menu **Extensions > Apps Script**. Efface le code présent et colle tout le contenu de `apps-script/Code.gs`.
3. En haut du code, dans `REGLAGES`, mets l'adresse e-mail du kot dans `emailKot` si tu veux un mail à chaque réservation, et l'adresse dans `lieuRetrait`. Enregistre (icône disquette).
4. Dans la liste des fonctions en haut, choisis **installer**, clique sur **Exécuter** et accepte les autorisations (Google affiche un avertissement « application non validée » : clique sur *Paramètres avancés* puis *Accéder au projet*). Les onglets `Catalogue` et `Réservations` apparaissent dans le Sheet.
5. **Déployer > Nouveau déploiement** > roue dentée > **Application Web**.
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
   - Clique sur **Déployer** et copie l'**URL de l'application Web** (elle finit par `/exec`).
6. Ouvre `config.js` et colle cette URL entre les guillemets de `scriptUrl: ""`.

Si tu modifies plus tard le code du script : **Déployer > Gérer les déploiements >** crayon **> Version : Nouvelle version > Déployer**. L'URL reste la même.

## Gérer le kot au quotidien (dans le Google Sheet)

**Le catalogue** (onglet `Catalogue`) : une ligne par objet.

| Colonne | Exemple | Remarque |
|---|---|---|
| ID | `foot` | Un mot court, sans espace, unique |
| Nom | Ballon de foot | Affiché sur le site |
| Catégorie | Ballons | Sert aux filtres du catalogue |
| Description | Taille 5… | Une phrase |
| Quantité | 4 | Nombre d'exemplaires prêtables |
| Caution (€) | 10 | Par exemplaire |
| Icône | foot | `foot`, `volley`, `filet`, `pingpong`, `arc`, `basket`, `frisbee`, `badminton` ou `autre` |
| Actif | oui | Mets `non` pour cacher un objet sans le supprimer |

**Les réservations** (onglet `Réservations`) : change la colonne **Statut**.

- `À retirer` : réservé, pas encore venu le chercher
- `Retiré` : le matériel est sorti (pense à prendre la caution)
- `Rendu` : le matériel est revenu, il redevient libre tout de suite
- `Annulé` : la réservation ne compte plus

Pour prolonger un prêt, change la date dans **Retour le**. Pour ajouter une réservation à la main, remplis une ligne avec la colonne **Matériel** écrite comme `2 × Ballon de foot + 1 × Filet de volley`.

## Mettre le site en ligne gratuitement (GitHub Pages)

1. Crée un dépôt sur GitHub et envoie-y tous les fichiers (sauf le dossier `apps-script`, facultatif).
2. Dans le dépôt : **Settings > Pages > Source : Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Après une minute, le site est en ligne à l'adresse `https://<ton-pseudo>.github.io/<nom-du-depot>/`.

Pour modifier un texte plus tard, ouvre le fichier sur GitHub, clique sur le crayon, modifie et valide : le site se met à jour tout seul en une minute.
