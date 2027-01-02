# Outils d'audit

Scripts utilisés pour les audits et refactos du site (méthode complète : document « Audit et refacto planning ASA » du projet Claude). Ils ne sont pas publiés avec le site (`scripts/build.mjs` ne copie pas ce dossier).

Prérequis : Python 3 avec Playwright et Pillow, Chrome dans `/usr/bin/google-chrome`.

```sh
# 1. site de référence (avant toute modification)
npm run build && cp -r _site /tmp/ref-site
python3 outils/audit/capture.py /tmp/ref-site /tmp/avant

# 2. après les modifications
npm run build && cp -r _site /tmp/new-site
python3 outils/audit/capture.py /tmp/new-site /tmp/apres
python3 outils/audit/compare.py /tmp/avant /tmp/apres

# 3. scénarios de l'admin (GitHub simulé) : enregistrement, refus, conflit, hors ligne
python3 outils/audit/flows.py /tmp/new-site
python3 outils/audit/offline.py /tmp/new-site

# 3 bis. scénarios du site public : liste des équipes et bouton Retour, lien d'équipe abîmé, fichiers chargés en double, « Retour » d'une fiche
python3 outils/audit/public.py /tmp/new-site

# 3 ter. import (garde-fou, publication, hors ligne) et retour en arrière, sur le vrai historique du dépôt (dépôt complet nécessaire : git fetch --unshallow)
python3 outils/audit/importation.py /tmp/new-site

# 3 quater. socle de l'admin : panneau du bas, messages, trois largeurs (planche.html, avec les vraies données du dépôt)
python3 outils/audit/socle.py /tmp/socle   # dossier de captures facultatif, à créer avant

# 3 quinquies. Accueil, À conclure, Démarches : toutes les actions des fiches, aux trois largeurs
python3 outils/audit/onglets.py /tmp/new-site

# 3 sexies. Planification et Date de report : essais, glisser-déposer, clavier, décisions, Juilliottes, indisponibilités, mail (375, 820, 1180, 1280 px)
python3 outils/audit/planification.py /tmp/new-site /tmp/captures   # dossier de captures facultatif

# 3 septies. Importer, Conflits, Historique, Connexion : états, garde-fou, actions des fiches, à 390, 820 et 1440 px (dépôt complet nécessaire)
python3 outils/audit/lot4.py /tmp/new-site /tmp/captures   # dossier de captures facultatif

# 3 octies. Communication et Bilan : actions, enregistrements, documents à imprimer, à 390, 820 et 1440 px (N2 en juin)
python3 outils/audit/lot6.py /tmp/new-site /tmp/captures   # dossier de captures facultatif

# 4. variables inutilisées ou non définies
npm i --no-save eslint globals && npx eslint -c outils/audit/eslint.config.mjs --ignore-pattern 'assets/vendor/**' assets scripts tests

# 5. PDF : comparer sans les ?v=
diff <(sed 's/?v=[0-9a-f]*//g' /tmp/ref-site/calendrier-imprimable.html) <(sed 's/?v=[0-9a-f]*//g' _site/calendrier-imprimable.html)
```

`capture.py` : 23 vues publiques (recherche ouverte, « Ce qui a changé », fiche d'un match joué, fixé ou provisoire, saison, résultats, studio d'affiches, Calendrier, Week-end, page d'équipe avec une et deux équipes et ses trois sous-onglets, liste des équipes ouverte, choix de l'équipe, cinq vues d'entraînements), 11 onglets de l'admin et « Plus », les volets Annulations, Créneaux et Coachs, 4 vues d'entraînements supplémentaires et la date de report, à 375, 800, 999, 1000, 1280 et 1440 px, horloge figée au 14/12/2026 10h, GitHub et le dépôt d'état des sauvegardes simulés ; `report.json` donne le débordement horizontal de chaque vue (-15 = barre de défilement seule, normal) et les erreurs de script ; `trop_larges` liste les images plus larges que l'écran (à corriger : `scrollWidth` ne suffit pas à voir ce débordement). Les équipes retenues dans « Mon équipe » sont volontairement sous l'ancien nom (« U13 · équipe 1 ») : la vue doit en montrer deux.

Arrêter les serveurs restés ouverts : `pkill -f 'http.server 87'`.
