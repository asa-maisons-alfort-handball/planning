# Consignes pour Claude : dépôt du calendrier ASA Maisons-Alfort Handball

Ce fichier est lu automatiquement au début de chaque conversation de travail sur ce dépôt. Il est **public** (comme tout le dépôt) : rien de personnel ici. Les décisions, le design détaillé, les tâches et l'historique sont dans les documents du projet Claude « Perso - ASA Planning » (Fiche technique, Habillage site ASA, Règles du planning, Check-list de rentrée, Actions à mener, Journal des chantiers).

## Le site en bref
Site statique sur GitHub Pages, sans serveur. `index.html` : calendrier public. `admin.html` : administration du planning, qui écrit les fichiers de `data/` par l'API GitHub avec le jeton du gestionnaire. Hors ligne : l'admin est une application installable (service worker `sw.js`, file d'attente `assets/queue.js`).

Vocabulaire : « planning » = le travail de planification (dépôt, admin) ; « calendrier » = ce que voit le public (site, PDF, messages).

## Où est quoi
- `assets/reglages.js` : **tout ce qui change d'une saison à l'autre** (adresse du site `SITE`, expiration du jeton, plages du Palais, durées, horaires autorisés, catégories, couleurs `PALETTE`, code couleur domicile/extérieur `LIEU`, contraintes des entraîneurs, coachs à consulter, délai de relance, vacances `CONGES`). Aucune logique.
- `assets/model.js` : point d'entrée qui réexporte les modules de logique (sans navigateur, testables) : `pictos.js` (maison et bus, émojis des agendas), `dates.js`, `texte.js`, `rencontres.js`, `planning.js`, `imports.js`, `agendas.js`, `demarches.js`, `saisons.js`, `matchs.js` (journal des changements, résultats d'un week-end, fiche et histoire d'un match). Importer depuis `model.js`.
- Site public (maquette 3, décembre 2026) : `assets/ui.js` (haut de page, titres, **tuile unique** `tuile` / `tuileMatch`, listes), `assets/public.js` (état, navigation, clics ; `HAUT` = bandeau et bande de chaque page), `assets/pages-matchs.js` (fiche `#match=CODE`, résultats d'un week-end, `#resultats` y mène, saison), `assets/entrainements-public.js` (cinq vues des entraînements). `assets/entrainements-vues.js` : liste des vues et regroupement par entraîneur (partagés avec l'admin) ; `assets/admin/entrainements-vues.js` : les cinq vues de l'admin (sans accès à la page, classes `a-en-`). `assets/admin.js` et `assets/admin/*.js` : admin (un module par onglet ; `core.js` = accès GitHub, copie locale, état partagé `S`, `saveSettings`, `avecBilan`).
- `affiches.html` : studio d'affiches, page **non référencée** (aucun lien depuis le calendrier public, `noindex` ; un test le vérifie ; lien dans l'admin à côté du PDF). `assets/affiches.js` : contenu de chaque affiche et PDF (calculs testés, non réexportés par `model.js` pour ne pas alourdir le site public) ; `affiches-dessin.js` : dessin dans un canevas, mesures pour une largeur de 1080, même dessin pour l'aperçu et le fichier ; `affiches-page.js` : la page. Rien n'est envoyé : la photo reste dans le navigateur. Un match sans date ni horaire n'y figure jamais.
- `assets/admin.css` : nouveau design de l'admin (décembre 2026), chargé par `admin.html` seulement, après `style.css`. Classes neuves en `a-`. Dernière partie « Onglets pas encore repris » : habillage provisoire, à retirer lot par lot.
- `assets/admin/socle.js` : **modèles communs à tous les onglets de l'admin** (`ligneMatch`, `ligne`, `repli`, `section`, `bloc`, `vide`, `signal`, `ficheHtml`), panneau du bas sur téléphone (`montrerFiche`, `ouvrirPanneau`), messages (`say` = fait, en bas ; `bloque` = bloque ou attend, en haut avec son bouton), bouton « Enregistrement… » (`enCours`). `assets/admin/cadre.js` : pastilles, titre et phrase d'état de chaque onglet. Exemple complet à ouvrir : `outils/audit/planche.html`.
- `assets/style.css` : **style du site public et ancien style de l'admin**, aucun `<style>` ni attribut `style` dans les pages (un test le refuse). Règles propres à l'admin limitées par `:where(body:not(.pub))` (sans effet sur les priorités), règles propres au public par `.pub`.
- Sauvegardes : `ETAT` et `SAUVEGARDES` dans `assets/admin/core.js` (dépôts de sauvegarde et dépôt d'état lus par l'admin).
- `scripts/` : `build.mjs` (construit `_site/`, versionne les imports avec `versions.mjs`), `imprimable.mjs` (PDF du calendrier), `calendrier-n2.mjs`, `ffhb.mjs` (lecture de la fédération : R1 et `data/classements.json`, une date de lecture `at` par équipe ; fédération en panne : dernière version publiée en ligne gardée, `panne: true` = bandeau « classement figé »), `appliquer-import.mjs`, `gesthand-extraction.js` (à coller dans Gesthand, ne peut rien importer).
- `tests/` : un fichier par thème (`dates`, `rencontres`, `planning`, `imports`, `demarches`, `saisons`, `rappels`, `admin-enregistrement`, `hors-ligne`, `monequipe` à `monequipe3`, `matchs`, `audit4`, `audit5`, `messages`, `lundi`, `planifier`, `affiches`, `socle`, `site`, `zip`).

## Commandes
- `npm test` : tous les tests (obligatoires : la publication s'arrête au premier échec).
- `npm run build` : construit `_site/`.
- Publication : un envoi sur `main` lance `.github/workflows/publier.yml` ; vérifier avec `gh run list --limit 1`.

## Règles
- **Règle n° 1, l'homogénéité** (demandée le 23/12/2026) : une même information a la même forme et la même place sur toutes les pages (match, date et heure, domicile / extérieur, bandeau, bande, titres, boutons, états). Avant de proposer, reprendre le modèle des autres pages ; si un changement fait diverger une page, le dire avant de coder (quoi, pourquoi, comment l'éviter) ; un élément commun se change partout à la fois. Site public : un match ou un entraînement passe toujours par `tuile()` (un test le vérifie), le haut de page par `HAUT`, les couleurs du bandeau par `couleursBandeau` (rencontres.js).
- Avant toute modification : `git pull --rebase`. Le dépôt doit être attaché à la session avec l'accès « push ».
- Un réglage de saison va dans `reglages.js`, nulle part ailleurs (un test vérifie l'adresse du site, le jeton et les vacances).
- Dates limites de saisie : importées du fichier Gesthand « EXPORT AGENDA » (onglet Importer) dans `settings.json` (`limites` : code du match → date ; l'export n'a pas de code, voir `majLimites` dans `imports.js`). Sans date lue, estimation à 3 semaines, marquée « estimé ».
- Import (onglet Importer) : `preparer()` dans `assets/admin/importer.js` calcule ce qui serait publié et ses contrôles (`disparus`, `equipesVidees`, `nonReconnus` dans `imports.js`). Plus de `DISPARUS_MAX` matchs disparus : import arrêté, publication seulement après avoir vu la liste ; même garde-fou dans `appliquer-import.mjs` (`--confirmer`).
- Créneaux décidés (bouton « Décidé » d'À conclure) : `settings.json`, clé `decides`, `{ code, le, h, at }`, comparés à Gesthand à l'import suivant (`controleSaisie`).
- Messages aux coachs (onglets Communication et À conclure) : textes et calculs dans `assets/admin/messages.js` (sans accès à la page) ; état envoyé dans `settings.json`, clé `coachs`, `{ eq: { équipe: { le, up, past } } }`, **par équipe, jamais par nom**. Aucun numéro : lien `wa.me/?text=`. Les deux créneaux soumis au coach viennent de `choix` (`analyse`, `planning.js`).
- Entraînements et Disponibilités (lot 5) : Entraînements sans fiche (`vuesEntr`, `phraseEntr`) ; Disponibilités par `duo.js`, le formulaire `#dpNew` prend la place de la fiche, ou le panneau du bas sur téléphone, comme Démarches (`indispos.js`).
- Planification (onglet, volet « Par week-end ») : `assets/admin/palais.js`. Ordinateur (1280 px et plus) : frise horizontale, glisser-déposer à la souris, flèches du clavier ; tablette et téléphone : week-end à la verticale, essais par « Autres créneaux ». Un horaire glissé ou choisi est un **essai** gardé dans la page (`ESS`), jamais enregistré ; `analyse(UP, IND, TODAY, ENT, DEC)` place d'abord les créneaux décidés et les essais (`pin`), les autres propositions se calent autour. `verifier(m, jour, heure)` donne ce qui empêche (`non`) et ce qui est à surveiller (`sv`) ; `libres` et `autres` listent les créneaux possibles. Vérifier avec `outils/audit/planification.py`.
- `assets/admin/conclure.js` : fiche d'un match à conclure et ses actions (« Décidé » avec confirmation, « Changer l'horaire », « Oublier », « Copier », « Demander au coach », « Autres créneaux »), **la même** dans À conclure (`cc`) et Planification (`pl`).
- Admin, un onglet redessiné passe par `socle.js` : fiche dans un `<aside class="a-fiche">` à droite de la liste (`.a-duo`), **créé une seule fois** ; l'onglet réécrit son contenu, jamais l'élément (sur téléphone il est déplacé dans le `<dialog>`, et reprend sa place à la fermeture). Le premier bouton d'une fiche est l'action conseillée, seul en noir. Une erreur d'enregistrement passe par `echec()` (`core.js`).
- « Décidé » demande confirmation dans la fiche avant d'enregistrer.
- Un bouton d'action avec son « Annuler » : même largeur (`paire: true` de `ficheHtml`, ou classe `a-paire`).
- Accueil, À conclure, Démarches (lot 2) : liste et fiche par `assets/admin/duo.js` (une ligne qui a une fiche porte `data-k` ; `montrer(html, fiches, premier)` à chaque affichage ; `choisir(clé)` après une action). Rappels du jeton, des sauvegardes et des vacances : `rappels()` renvoie des lignes, reprises par l'Accueil. Démarches : le formulaire (`#demNew`) prend la place de la fiche, ou le panneau du bas sur téléphone. Vérifier avec `outils/audit/onglets.py`.
- Importer, Conflits, Historique, Connexion (lot 4) : Importer en trois étapes (`etape3()` dans `importer.js` ; « Vérifier et publier » à la place de la fiche à partir de 1280 px) ; import arrêté : « Ne rien publier » en noir, « Publier quand même » seulement après la liste des disparus. Changements d'un import : `changements.js` (`rangees` pour Importer, `phrases` pour une fiche). Historique : retour à un import vérifié puis confirmé dans la fiche. Vérifier avec `outils/audit/lot4.py` et `importation.py`.
- Date de report (volet « Date de report ») : calculs et mail dans `assets/admin/report.js` (sans accès à la page), affichage dans `reports.js` (mail dans la fiche à droite, dans le panneau du bas sur téléphone) ; délai `REPORT_DELAI`. Un bouton `data-rep="code"` ouvre ce volet depuis n'importe quel onglet.
- Accueil de l'admin (onglet par défaut), demande groupée des Juilliottes, vacances et ponts, indisponibilités qui reviennent (`RECURRENTES`) : calculs dans `assets/admin/lundi.js` (sans accès à la page), affichage dans `assets/admin/accueil.js`. Démarches : statut `envoyer` (pas de date d'envoi) et champ `jours` sur une demande de salle.
- Journal des changements `data/journal.json` : complété à chaque import (`evenements`, `ajouterJournal` dans `matchs.js`, appelés par `importer.js` et `appliquer-import.mjs`) ; les entrées postérieures à `planning.importedAt` sont ignorées (retour arrière). « L'histoire d'un match » (onglet Historique, `assets/admin/histoire.js`) y ajoute démarches et créneaux décidés.
- Retour arrière (onglet Historique) : relit `data/planning.json` et `data/changes.json` dans le commit de l'import choisi (`importedAt` et `at` doivent être ceux de l'import) ; `settings.json` n'est jamais touché. Ne pas réécrire l'historique de `main`.
- Enregistrer `settings.json` uniquement par `saveSettings({ CLÉ: valeur }, message, texteOk)` : l'état `S` n'est modifié qu'une fois l'enregistrement accepté.
- Garde-fou d'écrasement : `commitOnline` refuse (409) si un fichier de `data/` a changé sur `main` depuis la lecture ; l'envoi hors ligne passe `force`.
- Variables locales : ne pas reprendre les noms des clés de `S` (TOKEN, ST, IND, MAIR, COA, DEM, BIL…).
- Nouveau module de logique : le réexporter dans `model.js` **et** le précharger dans `index.html` (un test le vérifie).
- Le dépôt est public : aucune adresse mail personnelle, aucun nom de personne dans les données (démarches : club ou service seulement).
- Site public : vouvoiement partout (un test le vérifie).
- Pas de script écrit dans une page (politique de sécurité) : tout script va dans `assets/`.
- Échelle commune aux deux sites, en tête de `style.css` : arrondi des cadres `--coin`, titres `--t-page`, `--t-section`, `--t-carte`. Ne pas écrire d'arrondi en pixels (un test le refuse, sauf ronds, interrupteurs, traits et bulle WhatsApp).
- Après une décision de design ou de règle : mettre à jour le document du projet correspondant.

## Pièges connus
- Seuils : téléphone jusqu'à 699 px, ordinateur à partir de 700 px ; admin : téléphone jusqu'à 699 px, tablette de 700 à 1279 px (barre du bas), menu de gauche à partir de 1280 px.
- Les clés `U13:`, `U15:`… existent aussi dans `RULES` : pour les couleurs, ne toucher que `PALETTE`.
- Noms d'équipe de jeunes en lettres (`U11A`, `U13B`) depuis le 16/12/2026 ; les adresses des agendas gardent l'ancienne forme (`moins-11-ans-equipe-1`, voir `slug`) et `nomActuel` reprend les anciens noms retenus sur les téléphones. Renommer une équipe : reprendre aussi `data/entrainements.json`, `CONTRAINTES`, `COACHS_JOUEURS` et les clés des conflits résolus (`settings.json`, `resolus[].k`, qui contiennent la raison en toutes lettres).
- `LIEU` (reglages.js) est doublé en variables `--dom-*` / `--ext-*` de `style.css` (un test compare les deux).
- Couleurs des salles d'entraînement : une ligne par salle dans `style.css` (`.s-XXX` / `.k-XXX`, clés de `data/entrainements.json`) : une nouvelle salle y prend sa couleur.
- Contours des pastilles d'équipe : ombres internes, pas des bordures.
- Classes partagées entre les deux sites (`.lane`, `.cp`, `.sep`, `.rc`…) : toute règle propre à l'admin doit être limitée à l'admin.
- Boutons `.btn` : l'attribut `hidden` ne les masque pas, passer par `style.display`.
- Le shell de travail ne joint pas github.io ni Gesthand : passer par le navigateur intégré pour lire le site en ligne. Ce navigateur n'enregistre pas de service worker : tester le hors ligne avec Chrome + Playwright.

- Liste des équipes : les cases cochées (`MENU`) ne sont appliquées qu'en refermant ; sur téléphone elle coupe le défilement de la page ; la refermer uniquement par `fermerMenu()` (public.js).
- Adresse après le `#` : la lire par `ancre()` (un lien abîmé arrêtait tout le site), jamais par `decodeURIComponent` directement.
- Site public : changer l'adresse sans nouvelle page par `adresse()` (public.js), jamais par `history.replaceState(null…)` : le retour des fiches lit la profondeur, la page d'origine et son onglet gardés là.
- Site public : les créneaux provisoires passent par `avecCreneaux()` (`planning.js`), qui range un match décidé un autre week-end à sa vraie semaine.
- Statut d'une démarche : le changer par `changerStatut()` (`demarches.js`), sinon elle peut manquer au bilan.
- Classe CSS retirée du code : retirer aussi sa règle dans `style.css` (un test refuse les classes sans usage).

## Vérifier un changement
- Casser volontairement le code une fois pour vérifier qu'un nouveau test le détecte.
- Scripts prêts à l'emploi dans `outils/audit/` (captures, comparaison au pixel, scénarios de l'admin et hors ligne, ESLint) : mode d'emploi dans `outils/audit/LISEZMOI.md`.
- Style ou structure : captures Playwright avant/après (Chrome `/usr/bin/google-chrome --no-sandbox`, `_site/` servi par `python3 -m http.server`, horloge figée, largeurs 375, 800, 999, 1000, 1280, 1440 px, toutes les vues) et comparaison au pixel. Arrêter le serveur même si le script échoue.
- Admin dans Playwright : jeton factice dans `localStorage` (`asa-admin-token`) et API GitHub simulée par `context.route`, y compris `/git/ref/heads/main` (sinon l'admin se croit hors ligne) et `/compare/…` ; `wait_for_selector` avec `state='attached'` (pas `wait_for_function`, interdit par la politique de sécurité) ; attendre `#app[data-pret]` au chargement et `#msg.on` entre deux enregistrements ; les erreurs s'affichent dans `#bloc`.
- PDF : comparer `_site/calendrier-imprimable.html` et `_site/calendrier-n2.html` avant/après, sans les `?v=`.
