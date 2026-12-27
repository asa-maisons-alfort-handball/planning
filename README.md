# Calendrier ASA Maisons-Alfort Handball

Calendrier des matchs du club, à partir des extractions Gesthand.

- **Site public** : https://asa-maisons-alfort-handball.github.io/planning/ : lecture seule, lisible sur téléphone. Quatre rubriques : « Mon équipe » (matchs, classement, infos), « Calendrier » (tout le club, avec filtres), « Week-end » (les matchs jour par jour, puis leurs résultats) et « Entraînements ».
- **Agendas** : un par équipe (« Mon équipe », « Infos ») et un pour tout le club (sous le « Calendrier »), à ajouter à son téléphone. Ils se mettent à jour tout seuls.
- **Administration** : https://asa-maisons-alfort-handball.github.io/planning/admin.html : import des extractions, matchs à conclure avec créneaux proposés, planification des week-ends au Palais des Sports, démarches, disponibilités des salles, messages pour les coachs, la mairie et la N2, bilan et historique.
- **Studio d'affiches** : `affiches.html`, accessible par un lien dans l'administration.

## La routine du gestionnaire

1. Sur https://extraction.gesthand.net/, rubrique Compétitions, exporter « Rencontres à venir » et « Rencontres passées ». L'« EXPORT AGENDA » s'ajoute pour mettre à jour les dates limites de saisie.
2. Dans l'administration, onglet « Importer », déposer les fichiers.
3. Vérifier les changements, puis cliquer sur « Publier l'import ». Le site et les agendas sont à jour une à deux minutes plus tard (les agendas Google, dans l'heure).
4. Onglet « Communication », volet « Coachs » : envoyer les messages sur WhatsApp.

Les exports Gesthand contiennent des noms et numéros de téléphone. La page d'administration les retire dans le navigateur : seules les informations sur les matchs sont envoyées sur GitHub. Ne jamais déposer un export brut dans le dépôt.

## Se connecter à l'administration (une fois par appareil)

La page d'administration demande un jeton d'accès GitHub. Seules les personnes membres de l'organisation `asa-maisons-alfort-handball` avec le droit d'écriture sur le dépôt `planning` peuvent en créer un qui fonctionne.

1. Sur GitHub, avec son compte personnel : avatar en haut à droite, **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. **Resource owner** : `asa-maisons-alfort-handball`. **Expiration** : jusqu'à un an.
3. **Repository access** : *Only select repositories*, puis `planning`.
4. **Permissions**, **Repository permissions**, **Contents** : *Read and write*. Ne rien cocher d'autre.
5. Générer le jeton, le copier (il commence par `github_pat_`) et le coller dans la page d'administration.

Si GitHub indique que le jeton attend une approbation, un propriétaire de l'organisation l'approuve dans les réglages de l'organisation, **Personal access tokens**, **Pending requests**.

Quand le jeton expire, la page le signale : il suffit d'en créer un nouveau. Un rappel orange apparaît dans l'administration un mois avant : après un renouvellement, mettre à jour `JETON_EXPIRE` dans `assets/reglages.js`. Un autre rappel apparaît si l'une des deux sauvegardes n'a pas réussi depuis plus de 8 jours (dates lues dans le dépôt public `vwarckol/planning-sauvegarde-etat`).

## Travailler quand GitHub ou internet ne répond pas

L'administration garde une copie d'elle-même et des données sur l'appareil (service worker `sw.js` + copie locale dans le navigateur). **Condition : l'avoir ouverte et s'y être connecté au moins une fois sur cet appareil, avec « Se souvenir de moi ».** Pour l'avoir aussi comme une application : Chrome et Edge proposent « Installer » dans la barre d'adresse, Safari sur iPhone « Sur l'écran d'accueil » (facultatif, la copie hors ligne marche aussi dans un onglet normal).

Quand GitHub est injoignable, l'administration s'ouvre quand même, avec un bandeau orange « Hors ligne ». Tout fonctionne sur les données de la dernière connexion : import des fichiers Gesthand, créneaux proposés, salles, conflits, indisponibilités, messages pour les coachs et la mairie. Les modifications sont gardées sur l'appareil et listées dans le bandeau ; le site public n'est pas mis à jour tant qu'elles ne sont pas envoyées.

Au retour de la connexion : rouvrir l'administration, puis **« Envoyer à GitHub »** dans le bandeau. Si quelqu'un a modifié les mêmes fichiers en ligne entre-temps, rien n'est écrasé : le bandeau propose d'envoyer quand même ou d'abandonner les modifications locales.

À savoir : travailler sur un seul appareil pendant la coupure ; les données Gesthand restent celles de la dernière connexion ; les PDF (calendrier, N2) ne se régénèrent qu'à la publication, mais « Ouvrir le document (enregistrer en PDF) » de l'onglet Communication marche hors ligne ; effacer les données de navigation efface aussi les modifications non envoyées ; si le site change d'adresse (sous-domaine du club), rouvrir l'administration une fois en ligne à la nouvelle adresse.

## Ajouter ou retirer un gestionnaire

Sur la page de l'organisation, onglet **People**, inviter la personne avec son compte GitHub. Pour lui retirer l'accès, la retirer de l'organisation : son jeton cessera de fonctionner.

## Réglages

Tous les réglages qui changent d'une saison à l'autre sont dans `assets/reglages.js` :

- plages du Palais des Sports : samedi 9h-22h30 (23h si un match senior commence à 21h), dimanche 9h-18h ;
- heures de début autorisées par catégorie et durée des créneaux (tableau « Planification » des instances) ;
- couleurs des catégories et des équipes ;
- contraintes des entraîneurs et coachs à consulter avant de conclure ;
- vacances scolaires et jours fériés affichés sur le PDF (à compléter chaque saison : l'admin le rappelle à partir du 1er juillet) ;
- adresse du site et date d'expiration du jeton GitHub.

Les indisponibilités des salles se gèrent dans l'onglet « Disponibilités » de l'administration.

## Fonctionnement technique

Organisation détaillée du code, règles et méthode de vérification : `CLAUDE.md`.

- `index.html`, `admin.html` et `assets/` : les pages, sans dépendance à installer. Le style est dans `assets/style.css` (et `assets/admin.css` pour l'administration seulement) ; la logique dans `assets/model.js` et les modules qu'il réexporte.
- `data/planning.json` : les rencontres à venir et passées, écrites par la page d'administration.
- `data/changes.json` : les changements du dernier import (messages aux coachs).
- `data/settings.json` : ce que le gestionnaire saisit (indisponibilités, démarches, créneaux décidés, messages envoyés).
- `data/imports.json` et `data/journal.json` : l'historique des imports et des changements de chaque match.
- `data/entrainements.json` : le planning des entraînements.
- `data/classements.json` et `data/ffhb.json` : les classements et les équipes lues sur le site de la fédération (`scripts/ffhb.mjs`, à chaque publication et chaque nuit).
- `data/bilans.json` : l'archive des saisons de l'onglet « Bilan » (matchs à domicile joués, indisponibilités, démarches), complétée à chaque import et enregistrement. Indisponibilités et démarches sont gardées jusqu'au 31 juillet.
- `data/google.json` : identifiants des agendas Google du club, utilisés par les boutons « Ajouter à Google Agenda ».
- `sw.js`, `manifest-admin.webmanifest`, `assets/pwa.js`, `assets/queue.js`, `assets/admin/hors-ligne.js` : fonctionnement hors connexion (voir plus haut). `tests/hors-ligne.test.mjs` en teste la file d'attente.
- `scripts/build.mjs` : construit le site, un fichier `.ics` par équipe et `data/events.json` (lu par le script Google) dans `_site/`.
- `google/` : le script qui met à jour les agendas Google du club, et sa procédure d'installation.
- `.github/workflows/publier.yml` : à chaque modification et chaque nuit, reconstruit et publie le site sur GitHub Pages.

Pour tester en local : `node scripts/build.mjs`, puis `python3 -m http.server -d _site`.

## Import semi-automatique depuis Gesthand Extraction

Gesthand Extraction demande de cocher « Je ne suis pas un robot » à chaque connexion : la connexion reste donc faite par une personne. Une fois la session ouverte dans un navigateur, l'import peut se faire sans toucher aux fichiers :

1. `scripts/gesthand-extraction.js`, exécuté dans l'onglet connecté à extraction.gesthand.net, récupère les exports « Rencontres à venir » et « Rencontres passées » (toutes les semaines), ne garde que les informations sur les matchs et renvoie seulement les différences avec le calendrier publié.
2. `node scripts/appliquer-import.mjs differences.json` applique ces différences à `data/planning.json`, prépare `data/changes.json` et affiche le message WhatsApp. Il sort avec le code 3 s'il n'y a rien à publier.
3. Un commit sur `main` publie le site et les agendas.

La session Gesthand expire en moins d'une heure sans activité : il faut se reconnecter à chaque import, ce qui exclut une tâche planifiée sans personne.
