# Agendas Google du club

Un script installé dans le compte Google du club lit le calendrier publié sur le site toutes les heures et met à jour un agenda Google public par équipe, plus un agenda avec tous les matchs. Les coachs abonnés via Google Agenda reçoivent ainsi les changements dans l'heure.

## Mise en place (une seule fois, environ 10 minutes)

1. Se connecter à https://script.google.com avec le **compte Google du club**, puis **Nouveau projet**. Le renommer « Agendas calendrier ASA ».
2. Remplacer tout le contenu de `Code.gs` par celui de [`synchro.gs`](synchro.gs), puis enregistrer.
3. Dans la colonne de gauche, à côté de **Services**, cliquer sur **+**, choisir **Google Calendar API**, puis **Ajouter**. Ce service sert à rendre les agendas publics.
4. Dans **Paramètres du projet** (roue dentée), vérifier que le fuseau horaire est **(GMT+01:00) Paris**.
5. Revenir à l'éditeur, choisir la fonction **installer** dans la liste en haut, puis **Exécuter**.
6. Google demande une autorisation : choisir le compte du club. Un écran « Google n'a pas validé cette application » peut apparaître : c'est normal pour un script personnel. Cliquer sur **Paramètres avancés**, puis **Accéder à Agendas calendrier ASA**, puis **Autoriser**.
7. Google limite les créations sur un compte récent : le script crée au plus deux agendas par passage, et s'arrête proprement si Google freine. Il faut donc quelques heures pour que tous les agendas existent : les passages automatiques, toutes les heures, terminent le travail sans rien faire de plus.
8. À la fin, le **Journal d'exécution** affiche un bloc « À transmettre pour le site ». Le copier et l'envoyer au gestionnaire du site : il sert à relier les boutons « Ajouter à Google Agenda » du site aux agendas du club.

Le script se relance ensuite tout seul toutes les heures (menu **Déclencheurs**, icône réveil, pour le vérifier).

## Bon à savoir

- Le script ne modifie que les agendas qu'il a créés. Il ne faut pas ajouter d'événements à la main dedans : ils resteraient, mais ne seraient jamais mis à jour.
- Si Google envoie un e-mail d'erreur au compte du club, c'est souvent une limite passagère : le passage suivant corrige.
- Pour réafficher les identifiants des agendas : exécuter la fonction **afficherLiens**.
