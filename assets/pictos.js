// Pictogrammes Domicile / Extérieur : source unique, dessinés sur une grille de 24 (couleur = currentColor).
//   dom  maison-ruche à quatre étages (P1 : angles arrondis, porte en arche, étages séparés de 0,8, clin d'œil aux ruches du blason de la ville)
//   ext  van de profil (V8 : grande vitre arrière d'un bloc, vitre du conducteur, liseré de 0,8 = rail de la porte coulissante)
// Même famille : une seule teinte, mêmes angles arrondis, étages de la ruche et liseré du van de même épaisseur.
// Les agendas (.ics) ne peuvent pas porter de dessin : ils utilisent les émojis EMOJI en tête du titre.
// Décisions du 17/12 et du 28/12/2026 (Vincent). Voir « Habillage site ASA ».
export const PICTO = {
  dom: '<path fill-rule="evenodd" d="M11.59 3.44Q12 3 12.41 3.44L15.01 6.19Q15.35 6.55 14.85 6.55L9.15 6.55Q8.65 6.55 8.99 6.19ZM7.76 7.79Q8 7.35 8.5 7.35L15.5 7.35Q16 7.35 16.24 7.79L17.46 10.01Q17.7 10.45 17.2 10.45L6.8 10.45Q6.3 10.45 6.54 10.01ZM5.01 11.69Q5.25 11.25 5.75 11.25L18.25 11.25Q18.75 11.25 18.99 11.69L20.21 13.91Q20.45 14.35 19.95 14.35L4.05 14.35Q3.55 14.35 3.79 13.91ZM6.3 20.3Q5.6 20.3 5.6 19.6L5.6 15.65Q5.6 15.15 6.1 15.15L17.9 15.15Q18.4 15.15 18.4 15.65L18.4 19.6Q18.4 20.3 17.7 20.3L14 20.3L14 19A2 2 0 0 0 10 19L10 20.3Z"/>',
  ext: '<path fill-rule="evenodd" d="M1.6 17.9Q0.9 17.9 0.93 17.2L1.34 7.7Q1.4 6.2 2.9 6.2L13.8 6.2Q16.2 6.2 17.91 7.88L20.67 10.6Q22.1 12 22.65 12.9L22.65 12.9Q23.2 13.8 23.2 15L23.2 17.1Q23.2 17.9 22.4 17.9L21.33 17.9A2.75 2.75 0 1 0 15.87 17.9L8.13 17.9A2.75 2.75 0 1 0 2.67 17.9ZM2.7 8.4Q2.7 7.9 3.2 7.9L13.5 7.9Q14 7.9 14 8.4L14 10.8Q14 11.3 13.5 11.3L3.2 11.3Q2.7 11.3 2.7 10.8ZM14.9 8.4Q14.9 7.9 15.4 7.9L16.16 7.9Q16.86 7.9 17.36 8.39L20.27 11.25Q20.62 11.6 20.12 11.6L15.4 11.6Q14.9 11.6 14.9 11.1ZM2.7 13.4Q2.7 13 3.1 13L13.6 13Q14 13 14 13.4L14 13.4Q14 13.8 13.6 13.8L3.1 13.8Q2.7 13.8 2.7 13.4ZM3.45 17.55a1.95 1.95 0 1 0 3.9 0a1.95 1.95 0 1 0 -3.9 0ZM4.7 17.55a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0ZM16.65 17.55a1.95 1.95 0 1 0 3.9 0a1.95 1.95 0 1 0 -3.9 0ZM17.9 17.55a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0Z"/>'
};
export const EMOJI = { dom: '🏠', ext: '🚐' };
// <svg> prêt à l'emploi : home vrai = domicile, faux = extérieur ; taille en px (ou toute unité CSS donnée en texte)
export const pictoSvg = (home, taille = 14) => `<svg class="pic" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${home ? PICTO.dom : PICTO.ext}</svg>`;
