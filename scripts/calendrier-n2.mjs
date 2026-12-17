// Calendrier de la saison de l'Entente (Nationale 2) pour la mairie : même présentation que le tableau de la fédération,
// les matchs au Palais des Sports en évidence. La page est tirée en PDF par la publication (calendrier-n2.pdf).
import { esc, D, LIEU, pictoSvg } from '../assets/model.js';

const J = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const jl = s => { const d = D(s); return `${J[d.getUTCDay()]} ${d.getUTCDate() === 1 ? '1er' : d.getUTCDate()} ${MOIS_L[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const E = 'ENTENTE MAISONS-ALFORT / SAINT-MAUR HANDBALL';

export function calendrierN2(all, maj) {
  const n2 = all.filter(m => m.k === 'N2'), cle = m => (m.le || '') + String(m.t || 0).padStart(5, '0');
  n2.sort((a, b) => /coupe/i.test(a.comp || '') - /coupe/i.test(b.comp || '') || (+a.j || 0) - (+b.j || 0) || cle(a).localeCompare(cle(b)));
  const d0 = (n2.map(m => m.le).filter(Boolean).sort()[0]) || maj.split('/').reverse().join('-'), y0 = +d0.slice(0, 4), a0 = +d0.slice(5, 7) >= 7 ? y0 : y0 - 1, saison = `${a0} - ${a0 + 1}`;
  const champ = n2.filter(m => !/coupe/i.test(m.comp || '')), coupes = n2.filter(m => /coupe/i.test(m.comp || ''));
  const ligne = m => { const pds = m.home && (m.pds || !m.dated), nom = x => x.toUpperCase(), who = m.home ? `${E} contre ${nom(m.opp)}` : `${nom(m.opp)} contre ${E}`;
    return `<tr class="${pds ? 'pds' : 'ext'}"><td>${/coupe/i.test(m.comp || '') ? '' : esc(m.j || '')}</td><td>${m.le ? esc(jl(m.le)) : 'date à venir'}</td><td class="mt">${esc(who)}</td><td class="lieu">${pictoSvg(m.home, '3.4mm')}<span>${m.home ? (m.pds || !m.dated ? 'PALAIS DES SPORTS' : esc(nom(m.salleN || 'À DOMICILE'))) : 'EXTÉRIEUR'}</span></td></tr>`; };
  const table = (l, cols = true) => `<table>${cols ? '<thead><tr><th>JOURNÉES</th><th>DATES</th><th>MATCHS</th><th>LIEU</th></tr></thead>' : ''}<tbody>${l.map(ligne).join('')}</tbody></table>`;
  const palais = champ.filter(m => m.home && m.pds).length;
  const ff = [[400, 'roboto-latin-400'], [700, 'roboto-latin-700']].map(([w, f]) => `@font-face{font-family:Roboto;font-weight:${w};src:url(assets/fonts/${f}-normal.woff2) format('woff2')}`).join('')
    + `@font-face{font-family:Oswald;font-weight:500;src:url(assets/fonts/oswald-latin-500-normal.woff2) format('woff2')}`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Calendrier N2 ${saison}</title><style>${ff}
@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{margin:0;font:11.5px/1.3 Roboto,Arial,sans-serif;color:#111}
h1{font:500 22px Oswald,sans-serif;text-transform:uppercase;text-align:center;margin:0}h2{font:500 17px Oswald,sans-serif;text-transform:uppercase;text-align:center;margin:2px 0 14px;letter-spacing:.5px}
table{width:100%;border-collapse:collapse}th{background:#470c20;color:#fff;padding:5px 6px;font-size:12px;border:1px solid #fff}td{padding:2px 8px;white-space:nowrap;border:1px solid #fff;text-align:center}td.mt{text-align:left;white-space:normal}
td.lieu span,td.lieu svg{vertical-align:middle}td.lieu svg{display:inline-block;margin-right:1.5mm}tr.pds td{background:${LIEU.dom.fond};font-weight:700}tr.ext td{background:${LIEU.ext.fond};color:${LIEU.ext.encre}}
.cp{margin-top:14px}.cp h3{font:500 14px Oswald,sans-serif;text-transform:uppercase;margin:0 0 4px}.note{margin-top:10px;font-size:11px;color:#444}
.fin{margin-top:6px;background:#c4161c;color:#fff;font-weight:700;display:flex;justify-content:space-around;padding:3px}</style></head><body>
<h1>${E}</h1><h2>Saison ${saison} · Seniors masculins 1 · Nationale 2</h2>
${table(champ)}
<div class="fin"><span>FIN DU CHAMPIONNAT</span></div>
<p class="note"><b>${palais} matchs à domicile au Palais des Sports</b> (en jaune). Mis à jour le ${esc(maj)} : ce calendrier remplace les versions précédentes.</p>
${coupes.length ? `<div class="cp"><h3>Coupe de France (hors championnat, dates fixées par la fédération)</h3>${table(coupes, false)}</div>` : ''}
</body></html>`;
}
