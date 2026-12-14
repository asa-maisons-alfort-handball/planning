/* Fonctionnement hors connexion : le service worker (sw.js) garde une copie des pages et des fichiers du site sur cet appareil. */
if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
