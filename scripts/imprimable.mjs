// Version imprimable du planning, dans l'esprit du PDF de Gilles : une page A4 par mois,
// une ligne par équipe, une colonne par semaine. Le PDF est tiré de cette page par la publication.
import { esc, add, monOf, wkOf, hm, D, MOIS, rue, ville, CATS, shade, acc, sty, rankTeam, pad } from '../assets/model.js';
import { score } from '../assets/ui.js';
import { createHash } from 'node:crypto';

// Vacances scolaires (zone C) et jours fériés de la saison, repris du PDF de Gilles.
const CONGES = [
  { du: '2026-10-17', au: '2026-11-01', m: 'Vacances de la Toussaint' },
  { du: '2026-12-19', au: '2027-01-03', m: 'Vacances de Noël' },
  { du: '2027-02-06', au: '2027-02-21', m: "Vacances d'hiver" },
  { du: '2027-04-03', au: '2027-04-18', m: 'Vacances de printemps' },
  { du: '2027-03-29', au: '2027-03-29', m: 'Lundi de Pâques' },
  { du: '2027-05-01', au: '2027-05-01', m: 'Fête du travail' },
  { du: '2027-05-06', au: '2027-05-06', m: 'Ascension' },
  { du: '2027-05-08', au: '2027-05-08', m: 'Victoire 1945' },
  { du: '2027-05-17', au: '2027-05-17', m: 'Pentecôte' }
];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const J = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const ORDRE = ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT'];
const jm = s => { const d = D(s); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
const periode = c => c.du === c.au ? `${J[D(c.du).getUTCDay()]} ${jm(c.du)}` : `du ${jm(c.du)} au ${jm(c.au)}`;

function cellule(m) {
  const r = m.scr != null && String(m.scr).trim() !== '' ? score(m) : {}, st = m.dated ? 'ok' : m.home ? 'todo' : 'wait';
  const quand = m.dated ? `${J[D(m.le).getUTCDay()]} ${jm(m.le)} · ${hm(m.t)}` : 'Date à fixer';
  const lieu = m.dated && (m.salleN || m.ville) ? [m.salleN, ville(m.ville)].filter(Boolean).join(', ') : '';
  const adr = m.dated && !m.home && m.adr ? rue(m.adr) : '';
  const cup = /coupe/i.test(m.comp || '');
  return `<div class="m ${m.home ? 'dom' : 'ext'} ${st}">
  <b class="q">${esc(quand)}${cup ? '<span class="cup" title="Coupe">C</span>' : ''}</b>
  <span class="o">${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b></span>
  ${lieu ? `<span class="l">${esc(lieu)}</span>` : ''}${adr ? `<span class="l">${esc(adr)}</span>` : ''}
  ${r.r ? `<span class="s ${r.r}">${r.r === 'v' ? 'Victoire' : r.r === 'd' ? 'Défaite' : 'Nul'} ${r.txt}</span>` : ''}
 </div>`;
}

// script des bandeaux : seul script autorisé dans le document, par son empreinte dans la politique de sécurité
const EGAL = "/* bandeaux de même hauteur au sein d'une page (= d'un tableau), sur la base du plus haut */\nwindow.addEventListener('load', () => document.querySelectorAll('table').forEach(t => { const b = [...t.querySelectorAll('.ban')]; const h = Math.max(0, ...b.map(e => e.getBoundingClientRect().height)); b.forEach(e => e.style.height = h + 'px'); }));";
const EGAL_SHA = createHash('sha256').update(EGAL).digest('base64');

export function imprimable(all, settings, importedAt, today) {
  const teams = [...new Map(all.map(m => [m.team, m.k])).entries()]
    .sort((a, b) => ORDRE.indexOf(a[1]) - ORDRE.indexOf(b[1]) || rankTeam(a[0]) - rankTeam(b[0]) || a[0].localeCompare(b[0], 'fr', { numeric: true }));
  const [y0, m0] = today.split('-').map(Number);
  const fin = (m0 >= 7 ? y0 + 1 : y0) + '-06-30';
  const comp = t => { const m = all.find(x => x.team === t); return m ? m.comp : ''; };
  const pages = [];
  for (let y = y0, mo = m0; `${y}-${pad(mo)}-01` <= fin; mo === 12 ? (y++, mo = 1) : mo++) {
    // semaines dont le samedi tombe dans le mois
    const wks = []; let sat = add(`${y}-${pad(mo)}-01`, (6 - D(`${y}-${pad(mo)}-01`).getUTCDay() + 7) % 7);
    while (+sat.slice(5, 7) === mo) { wks.push(wkOf(sat)); sat = add(sat, 7); }
    const bans = wks.map(w => {
      const lun = monOf(w), dim = add(lun, 6);
      const c = CONGES.filter(c => c.du <= dim && c.au >= lun).map(c => `<span class="ban vac">${esc(c.m)}<small>${esc(periode(c))}</small></span>`);
      const g = new Map(); for (const x of (settings.indispos || []).filter(x => x.d >= lun && x.d <= dim)) g.set(x.m, [...(g.get(x.m) || []), x.d]);
      const i = [...g].map(([msg, ds]) => { ds.sort(); const a = D(ds[0]), z = D(ds[ds.length - 1]); const q = ds.length > 1 ? `${J[a.getUTCDay()]} ${a.getUTCDate()} et ${J[z.getUTCDay()]} ${jm(ds[ds.length - 1])}` : `${J[a.getUTCDay()]} ${jm(ds[0])}`; return `<span class="ban ind">Palais des Sports indisponible<small>${q} · ${esc(msg)}</small></span>`; });
      return `<th class="bans">${[...c, ...i].join('')}</th>`;
    }).join('');
    const rows = teams.map(([t, k]) => `<tr><th class="team" style="--c:${acc(shade(k, t))};${sty(shade(k, t))}"><b>${esc(t)}</b><small>${esc(comp(t).replace(/^./, c => c.toUpperCase()))}</small></th>${wks.map(w => {
      const ms = all.filter(m => m.team === t && m.wk === w).sort((a, b) => (a.le || '9') .localeCompare(b.le || '9') || (a.t || 0) - (b.t || 0));
      return `<td>${ms.map(cellule).join('')}</td>`; }).join('')}</tr>`).join('');
    pages.push(`<section class="page">
 <header><div class="club"><i></i>ASA Maisons-Alfort · Section handball</div><h1>Rencontres de ${MOIS_L[mo - 1]} ${y}</h1><p>Saison ${fin.slice(0, 4) - 1}-${fin.slice(0, 4)} · mise à jour du ${esc(importedAt)}</p></header>
 <table style="--n:${wks.length}">
  <thead><tr><th></th>${bans}</tr><tr><th class="h0">Équipe</th>${wks.map(w => { const s = add(monOf(w), 5); return `<th class="wk">Semaine ${+w.slice(5)}<small>${jm(s)} – ${jm(add(s, 1))}</small></th>`; }).join('')}</tr></thead>
  <tbody>${rows}</tbody>
 </table>
 <footer><span class="lg"><i class="dom"></i>à domicile</span><span class="lg"><i class="ext"></i>à l'extérieur</span><span class="lg"><span class="cup">C</span>match de coupe</span><span class="lg"><i class="bar ok"></i>date fixée</span><span class="lg"><i class="bar todo"></i>à fixer (domicile)</span><span class="lg"><i class="bar wait"></i>attente adversaire</span><span class="url">Toujours à jour sur asa-maisons-alfort-handball.github.io/planning</span></footer>
</section>`);
  }
  const ff = [[400, 'roboto-latin-400'], [600, 'roboto-latin-600'], [700, 'roboto-latin-700']].map(([w, f]) => `@font-face{font-family:Roboto;font-weight:${w};src:url(assets/fonts/${f}-normal.woff2) format('woff2')}`).join('')
    + `@font-face{font-family:Oswald;font-weight:500;src:url(assets/fonts/oswald-latin-500-normal.woff2) format('woff2')}`;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src 'sha256-${EGAL_SHA}'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Calendrier des matchs · ASA Maisons-Alfort Handball</title>
<style>${ff}
@page{size:A4 portrait;margin:9mm}
*{box-sizing:border-box}
body{margin:0;font-family:Roboto,sans-serif;color:#10223a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{page-break-after:always;break-after:page;display:flex;flex-direction:column;gap:3mm;min-height:277mm}
.page:last-child{page-break-after:auto;break-after:auto}
header{background:#161616;color:#fff;border-radius:3mm;padding:4mm 5mm}
.club{font-size:8pt;font-weight:600;color:#bdbdbd;display:flex;align-items:center;gap:2mm}.club i{width:2.4mm;height:2.4mm;border-radius:50%;background:#c4161c}
h1{margin:1.5mm 0 1mm;font:500 22pt/1 Oswald,sans-serif;text-transform:uppercase}
header p{margin:0;font-size:8pt;color:#bdbdbd}
table{width:100%;border-collapse:separate;border-spacing:1.2mm;table-layout:fixed;margin:0 -1.2mm}
th,td{vertical-align:top;text-align:left}
th:first-child{width:27mm}
.bans{padding:0}.ban{display:block;box-sizing:border-box;border-radius:1.5mm;padding:1mm 1.5mm;font-size:6.5pt;font-weight:700;margin-bottom:.8mm;text-transform:uppercase;letter-spacing:.2px}
.ban small{display:block;font-weight:400;text-transform:none;letter-spacing:0}
.vac{background:#dfeefb;color:#0f4c81}.ind{background:#fff2b8;color:#6b5200}
.wk,.h0{font:500 10pt/1.1 Oswald,sans-serif;text-transform:uppercase;padding:1.2mm 1.5mm;border-bottom:.6mm solid #10223a}
.wk small{display:block;font:600 6.5pt Roboto,sans-serif;text-transform:none;color:#5a6b80}
.team{padding:1.5mm 2mm;border-radius:1.5mm}
.team b{display:block;font-size:8.5pt;line-height:1.15}.team small{display:block;font-size:5.6pt;color:inherit;opacity:.8;line-height:1.2;margin-top:.6mm}
td{background:#fafaf8;border-radius:1.5mm;padding:0;height:17mm}
.m{display:flex;flex-direction:column;gap:.3mm;padding:1.3mm 1.6mm 1.6mm;border-radius:1.5mm;font-size:6.6pt;line-height:1.2;border-bottom:1.1mm solid transparent;height:100%}
.m+.m{margin-top:1mm}
.m.dom{background:#fdebdc}.m.ext{background:#ececea}
.m.ok{border-bottom-color:#0f7a4a}.m.todo{border-bottom-color:#ff7a1a}.m.wait{border-bottom-color:#ffc9a0}
.m .q{font-size:6.8pt;display:flex;align-items:flex-start;justify-content:space-between;gap:1mm}
.cup{flex:none;font:700 6.5pt/1 Roboto,sans-serif;border:.35mm solid #10223a;border-radius:.8mm;padding:.3mm .7mm;color:#10223a;background:#fff}
.lg .cup{display:inline-block}.m.todo .q,.m.wait .q{color:#a34a00}
.m .o b{font-weight:700}.m .l{color:#5a6b80;font-size:6pt}
.m .s{font-weight:700;font-size:6.6pt}.m .s.v{color:#0f7a4a}.m .s.d{color:#5a6b80}
footer{margin-top:auto;display:flex;flex-wrap:wrap;align-items:center;gap:1.5mm 4mm;font-size:6.8pt;color:#5a6b80}
.lg{display:flex;align-items:center;gap:1.2mm}.lg i{width:4mm;height:2.6mm;border-radius:.6mm}
.lg .dom{background:#fdebdc}.lg .ext{background:#ececea}.lg .bar{height:1.1mm}.lg .ok{background:#0f7a4a}.lg .todo{background:#ff7a1a}.lg .wait{background:#ffc9a0}
.url{margin-left:auto;font-weight:600;color:#10223a}
@media screen{body{background:#e9e9e5}.page{width:210mm;margin:8mm auto;background:#fff;padding:9mm;min-height:297mm;box-shadow:0 2px 12px rgba(0,0,0,.12)}}
</style></head><body>
${pages.join('\n')}
<script>${EGAL}</script></body></html>`;
}
