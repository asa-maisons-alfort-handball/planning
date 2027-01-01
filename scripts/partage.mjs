// Aperçu des liens partagés (WhatsApp…) : les messageries lisent la page sans exécuter de script et ignorent ce qui suit le « # ».
// Chaque équipe a donc sa page (…/planning/U13A/), avec son nom et son image, qui ouvre aussitôt le site sur l'équipe.
// L'image est une photo, prise par Chrome à la construction, d'une carte aux couleurs de l'équipe.
import { esc, nomCourt, shade, EQUIPES_ENTENTE, SITE } from '../assets/model.js';

const CLUB = 'ASA Maisons-Alfort Handball', DESC = "Matchs, classement et entraînements de l'équipe.";
export const dossier = t => nomCourt(t.team, { seniors: false });
const balises = (titre, desc, url, image) => [['og:type', 'website'], ['og:site_name', CLUB], ['og:title', titre], ['og:description', desc], ['og:url', url],
  ['og:image', image], ['og:image:width', '1200'], ['og:image:height', '630']].map(([p, c]) => `<meta property="${p}" content="${esc(c)}">`).join('\n');
export const balisesClub = v => balises('Calendrier ASA Handball', 'Les matchs, les classements et les entraînements du club.', SITE, `${SITE}partage/club.png?v=${v}`);
export function pageEquipe(t, v) {
  const d = dossier(t), titre = `${nomCourt(t.team)} · ASA Handball`, vers = '../#' + encodeURIComponent(d);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titre)}</title>
${balises(titre, DESC, SITE + encodeURIComponent(d) + '/', `${SITE}partage/${encodeURIComponent(d)}.png?v=${v}`)}
<script src="../assets/aller.js?v=${v}" data-vers="${vers}"></script>
<noscript><meta http-equiv="refresh" content="0; url=${vers}"></noscript>
</head>
<body><p><a href="${vers}">${esc(titre)}</a></p></body>
</html>
`;
}
// Carte de 1200 × 630 ; le texte tient dans le carré central, que certaines messageries sont seules à montrer
const carte = (haut, gros, bas, [fond, encre], taille) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><link rel="stylesheet" href="carte.css"><link rel="stylesheet" href="${taille}.css"></head>
<body><p>${esc(haut)}</p><h1>${esc(gros)}</h1><p>${esc(bas)}</p></body></html>
`;
export const carteEquipe = t => carte(EQUIPES_ENTENTE.includes(t.team) ? 'Entente Maisons-Alfort Saint-Maur' : CLUB, dossier(t), 'Matchs · Classement · Entraînements', shade(t.k, t.team), 'c-' + dossier(t));
export const carteClub = () => carte('Maisons-Alfort Handball', 'ASA', 'Le calendrier du club', ['#1f1f1f', '#fff'], 'c-club');
export const couleurCarte = ([fond, encre]) => `body{background:${fond};color:${encre}}\n`;
export const CARTE_CSS = `@font-face{font-family:Oswald;font-weight:500;src:url(../assets/fonts/oswald-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:Oswald;font-weight:600;src:url(../assets/fonts/oswald-latin-600-normal.woff2) format('woff2')}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Oswald,sans-serif;text-transform:uppercase;text-align:center}
h1{margin:10px 0 20px;font-size:280px;font-weight:600;line-height:1.15}
p{margin:0;font-size:34px;font-weight:500;line-height:1.5;white-space:nowrap}
`;
