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

# 3 bis. scénarios du site public : liste des équipes et bouton Retour, lien d'équipe abîmé, fichiers chargés en double
python3 outils/audit/public.py /tmp/new-site

# 4. variables inutilisées ou non définies
npm i --no-save eslint globals && npx eslint -c outils/audit/eslint.config.mjs --ignore-pattern 'assets/vendor/**' assets scripts tests

# 5. PDF : comparer sans les ?v=
diff <(sed 's/?v=[0-9a-f]*//g' /tmp/ref-site/calendrier-imprimable.html) <(sed 's/?v=[0-9a-f]*//g' _site/calendrier-imprimable.html)
```

`capture.py` : 14 vues publiques (Calendrier, Week-end, page d'équipe avec une et deux équipes et ses trois sous-onglets, liste des équipes ouverte, choix de l'équipe, quatre vues d'entraînements), 10 onglets de l'admin et 3 vues d'entraînements supplémentaires, à 375, 800, 999, 1000, 1280 et 1440 px, horloge figée au 14/12/2026 10h, GitHub et le dépôt d'état des sauvegardes simulés ; `report.json` donne le débordement horizontal de chaque vue (-15 = barre de défilement seule, normal) et les erreurs de script. Les équipes retenues dans « Mon équipe » sont volontairement sous l'ancien nom (« U13 · équipe 1 ») : la vue doit en montrer deux.

Arrêter les serveurs restés ouverts : `pkill -f 'http.server 87'`.
