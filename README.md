# Calendrier ASA Maisons-Alfort Handball

Calendrier des matchs du club, à partir des extractions Gesthand.

- **Site public** : https://asa-maisons-alfort-handball.github.io/planning/ — lecture seule, filtrable par catégorie, équipe, lieu et date, lisible sur téléphone.
- **Agendas** : un par équipe, plus un pour tout le club, à ajouter sur iPhone ou Google Agenda depuis l'onglet « Agendas pour téléphone ». Ils se mettent à jour tout seuls.
- **Administration** : https://asa-maisons-alfort-handball.github.io/planning/admin.html — import des extractions, matchs à conclure avec créneaux proposés, occupation du Palais des Sports, indisponibilités, message WhatsApp pour les coachs.

## La routine du gestionnaire

1. Sur https://extraction.gesthand.net/, rubrique Compétitions, exporter « Rencontres à venir » et « Rencontres passées ».
2. Ouvrir la page d'administration et déposer les deux fichiers.
3. Vérifier le résumé, puis cliquer sur « Publier sur le site ». Le site et les agendas sont à jour une à deux minutes plus tard.
4. Copier le message de l'onglet « Message WhatsApp » et l'envoyer au groupe des coachs.

Les exports Gesthand contiennent des noms et numéros de téléphone. La page d'administration les retire dans le navigateur : seuls les matchs (date, heure, équipes, salle, score) sont envoyés sur GitHub. Ne jamais déposer un export brut dans le dépôt.

## Se connecter à l'administration (une fois par appareil)

La page d'administration demande un jeton d'accès GitHub. Seules les personnes membres de l'organisation `asa-maisons-alfort-handball` avec le droit d'écriture sur le dépôt `planning` peuvent en créer un qui fonctionne.

1. Sur GitHub, avec son compte personnel : avatar en haut à droite, **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. **Resource owner** : `asa-maisons-alfort-handball`. **Expiration** : jusqu'à un an.
3. **Repository access** : *Only select repositories*, puis `planning`.
4. **Permissions**, **Repository permissions**, **Contents** : *Read and write*. Ne rien cocher d'autre.
5. Générer le jeton, le copier (il commence par `github_pat_`) et le coller dans la page d'administration.

Si GitHub indique que le jeton attend une approbation, un propriétaire de l'organisation l'approuve dans les réglages de l'organisation, **Personal access tokens**, **Pending requests**.

Quand le jeton expire, la page le signale : il suffit d'en créer un nouveau.

## Ajouter ou retirer un gestionnaire

Sur la page de l'organisation, onglet **People**, inviter la personne avec son compte GitHub. Pour lui retirer l'accès, la retirer de l'organisation : son jeton cessera de fonctionner.

## Réglages

Les règles de planification sont en tête de `assets/model.js` :

- plages du Palais des Sports : samedi 9h-22h30 (23h si un match senior commence à 21h), dimanche 9h-18h ;
- heures de début autorisées par catégorie et durée des créneaux (tableau « Planification » des instances) ;
- couleurs des catégories et des équipes.

Les indisponibilités du Palais des Sports se gèrent depuis la page d'administration (fichier `data/settings.json`).

## Fonctionnement technique

- `index.html`, `admin.html` et `assets/` : les pages, sans dépendance à installer.
- `data/planning.json` : les rencontres à venir et passées, écrites par la page d'administration.
- `data/changes.json` : les changements du dernier import (message WhatsApp).
- `data/google.json` : identifiants des agendas Google du club, utilisés par les boutons « Ajouter à Google Agenda ».
- `scripts/build.mjs` : construit le site, un fichier `.ics` par équipe et `data/events.json` (lu par le script Google) dans `_site/`.
- `google/` : le script qui met à jour les agendas Google du club, et sa procédure d'installation.
- `.github/workflows/publier.yml` : à chaque modification, reconstruit et publie le site sur GitHub Pages.

Pour tester en local : `node scripts/build.mjs`, puis `python3 -m http.server -d _site`.

## Import semi-automatique depuis Gesthand Extraction

Gesthand Extraction demande de cocher « Je ne suis pas un robot » à chaque connexion : la connexion reste donc faite par une personne. Une fois la session ouverte dans un navigateur, l'import peut se faire sans toucher aux fichiers :

1. `scripts/gesthand-extraction.js`, exécuté dans l'onglet connecté à extraction.gesthand.net, récupère les exports « Rencontres à venir » et « Rencontres passées » (toutes les semaines), ne garde que les informations sur les matchs et renvoie seulement les différences avec le calendrier publié.
2. `node scripts/appliquer-import.mjs differences.json` applique ces différences à `data/planning.json`, prépare `data/changes.json` et affiche le message WhatsApp. Il sort avec le code 3 s'il n'y a rien à publier.
3. Un commit sur `main` publie le site et les agendas.

La session Gesthand expire en moins d'une heure sans activité : il faut se reconnecter à chaque import, ce qui exclut une tâche planifiée sans personne.
