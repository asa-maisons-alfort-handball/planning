// Pictogrammes Domicile / Extérieur : source unique, dessinés sur une grille de 24 (couleur = currentColor).
//   dom  maison-ruche à étages (R11n : étages séparés de 0,7, clin d'œil aux ruches du blason de la ville)
//   ext  bus de profil (pare-brise élargi, barre oblique 1,4, caisse découpée en arche autour des roues, écart 0,7)
// Les agendas (.ics) ne peuvent pas porter de dessin : ils utilisent les émojis EMOJI en tête du titre.
// Décision du 17/12/2026 (Vincent). Voir « Habillage site ASA ».
export const PICTO = {
  dom: '<path d="M12.00 3.20L15.24 6.65L8.76 6.65Z"/><path d="M8.03 7.35L15.97 7.35L17.63 10.45L6.37 10.45Z"/><path d="M5.23 11.15L18.77 11.15L20.43 14.25L3.57 14.25Z"/><path d="M5.60 14.95L18.40 14.95L18.40 20.80L14.00 20.80L14.00 17.60L10.00 17.60L10.00 20.80L5.60 20.80Z"/>',
  ext: '<path fill-rule="evenodd" d="M4.5 5.5h12.3c.8 0 1.5.4 1.9 1l2.6 4c.4.6.7 1 .7 1.7V16.5H19.68A2.90 2.90 0 0 0 14.32 16.5H9.68A2.90 2.90 0 0 0 4.32 16.5H2V8a2.5 2.5 0 0 1 2.5-2.5zM4.0 7.2H8.1V11.0H4.0zM8.7 7.2H12.8V11.0H8.7zM13.4 7.2L17.48 7.2L19.84 11.0L13.4 11.0z"/><circle cx="7" cy="17.6" r="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="7" cy="17.6" r=".45"/><circle cx="17" cy="17.6" r="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="17" cy="17.6" r=".45"/>'
};
export const EMOJI = { dom: '🏠', ext: '🚌' };
// <svg> prêt à l'emploi : home vrai = domicile, faux = extérieur ; taille en px (ou toute unité CSS donnée en texte)
export const pictoSvg = (home, taille = 14) => `<svg class="pic" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${home ? PICTO.dom : PICTO.ext}</svg>`;
