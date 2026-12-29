import { esc, maj, fd, fh, mins, bilan, saisonDe, LIEUX, DEM_TY, JOURS_L, majArchive, prochains, monOf, nomCourt, nomLong, shade, acc, catEquipe } from '../model.js';
import { $, TODAY, S, bloque } from './core.js';
import { chip } from '../ui.js';
import { nb } from './changements.js';
import { section, bloc, vide } from './socle.js';

/* ---------- bilan de saison ---------- */
let choix = null; // saison choisie dans la liste
const COURANTE = saisonDe(TODAY);
// saisons archivées, la saison en cours étant complétée par ce qui est affiché (même pas encore enregistré)
const saisons = () => majArchive(S.BIL, { past: S.ST.past, indispos: S.IND, prets: S.PRETS, demandes: S.DEM }, TODAY).saisons;
// cales : tableaux aux colonnes de chiffres de même largeur (classe nm), la première prend le reste, pour les aligner entre eux
const table = (tete, lignes, cales) => `<div class="scroll"><table class="hist${cales ? ' fixe' : ''}">${cales ? '<colgroup><col>' + '<col class="nm">'.repeat(tete.length - 1) + '</colgroup>' : ''}<thead><tr>${tete.map(([t, num]) => `<th${num ? ' class="num"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${lignes.map(l => `<tr>${l.map((c, i) => `<td${tete[i][1] ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const jour = d => esc(fd(d)) + ' ' + d.slice(0, 4);

// Matchs à domicile encore à jouer (saison en cours seulement)
const aJouer = nom => nom === COURANTE ? prochains(S.UP.filter(m => m.home && !m.ext), TODAY).filter(m => saisonDe(m.le || monOf(m.wk)) === nom).length : 0;
// le suivi a commencé en cours de saison 2026-2027
const DEBUT = '2026-2027';

// Corps du document imprimé
function corps(nom) {
  const B = bilan(saisons()[nom]), L = Object.keys(LIEUX).filter(k => B.lieux[k]), aVenir = aJouer(nom);
  let h = `<p><b>${nb(B.total, 'match')} à domicile ${B.total > 1 ? 'joués' : 'joué'}</b>${L.length ? ' : ' + L.map(k => B.lieux[k] + ' ' + (k === 'pds' ? 'au Palais des Sports' : k === 'jui' ? 'au gymnase des Juilliottes' : 'dans une autre salle')).join(', ') : ''}.${aVenir ? ` Il reste ${nb(aVenir, 'match')} à domicile à jouer, horaires non fixés compris.` : ''}</p>`;
  // les deux tableaux de matchs ont le même nombre de colonnes : Palais au-dessus de Samedi, Total au-dessus de Dimanche
  const J = [6, ...new Set(B.creneaux.map(c => c.j).filter(j => j !== 6 && j !== 0)), 0];
  const n = Math.max(L.length + 1, J.length);
  const cale = (l, vide) => [...l.slice(0, -1), ...Array(n - l.length).fill(vide), l[l.length - 1]];
  if (B.equipes.length) h += '<h3>Matchs à domicile par équipe et par salle</h3>' + table([['Équipe'], ...cale([...L.map(k => [LIEUX[k], 1]), ['Total', 1]], ['', 1])], B.equipes.map(e => [esc(nomLong(e.team)), ...cale([...L.map(k => e[k] || 0), e.total], '')]), true);
  if (B.creneaux.length) {
    const H = [...new Set(B.creneaux.map(c => c.h))].sort();
    h += '<h3>Occupation par créneau</h3>' + table([['Début du match'], ...cale(J.map(j => [maj(JOURS_L[j]), 1]), ['', 1])], H.map(x => [fh(mins(x)), ...cale(J.map(j => (B.creneaux.find(c => c.j === j && c.h === x) || { n: '' }).n), '')]), true);
  }
  h += `<h3>Palais des Sports indisponible : ${nb(B.weekends.length, 'week-end')}${B.semaine.length ? ' et ' + nb(B.semaine.length, 'jour') + ' en semaine' : ''}</h3>`;
  const indispos = [
    ...B.weekends.map(w => [w.sam, 'Week-end', w.jours.map(d => jour(d)).join(', '), w.motifs.join(' ; ')]),
    ...B.semaine.map(i => [i.d, 'Semaine', jour(i.d), i.m || ''])
  ].sort((a, b) => a[0].localeCompare(b[0]));
  h += indispos.length ? table([['Période'], ['Jours'], ['Motif']], indispos.map(([, p, j, m]) => [p, j, esc(m)])) : '<p class="note">Aucune indisponibilité notée.</p>';
  if (B.prets.length) h += `<p>Gymnase des Juilliottes prêté par la mairie : ${nb(B.prets.length, 'jour')}.</p>`;
  h += '<h3>Inversions, reports et autres démarches</h3>';
  h += B.demandes.length ? table([['Démarche'], ['Nombre', 1], ['Dont reçues', 1], ['Acceptées', 1], ['Refusées', 1], ['En attente', 1]], B.demandes.map(d => [esc(DEM_TY[d.ty]), d.total, d.recues, d.ok, d.non, d.attente])) : '<p class="note">Aucune démarche notée.</p>';
  if (nom === DEBUT) h += '<p class="note">Les démarches et les indisponibilités sont suivies depuis décembre 2026 : celles d\'avant n\'y figurent pas.</p>';
  return h;
}

// « sam. 16 et dim. 17 janv. » : le mois une seule fois
const joursCourts = l => l.map((d, i) => i < l.length - 1 && l[i + 1].slice(0, 7) === d.slice(0, 7) ? fd(d).replace(/ [^ \d]+$/, '') : fd(d)).join(' et ');
const rang = (a, b) => `<div class="a-lg a-bi"><b>${esc(a)}</b><span>${esc(b)}</span></div>`;

// Écran : quatre tuiles, deux graphiques, les indisponibilités et les démarches (le document imprimé garde les tableaux complets)
function ecranHtml(nom) {
  const B = bilan(saisons()[nom]), aVenir = aJouer(nom), total = B.total + aVenir;
  const jours = B.weekends.reduce((t, w) => t + w.jours.length, 0) + B.semaine.length;
  const tuile = (n, t) => `<div><b>${n}</b><span>${t}</span></div>`;
  let h = `<div class="a-tuiles">${tuile(total, total > 1 ? 'matchs à domicile' : 'match à domicile')}${tuile(B.total, B.total > 1 ? 'joués' : 'joué')}${tuile(aVenir, 'à jouer')}${tuile(jours, (jours > 1 ? 'jours' : 'jour') + ' sans le Palais')}</div>`;
  const max = Math.max(1, ...B.equipes.map(e => e.total)), H = Object.keys(B.heuresSamedi).map(Number).sort((a, b) => a - b), hMax = Math.max(1, ...Object.values(B.heuresSamedi));
  const parEquipe = B.equipes.length ? bloc(B.equipes.map(e => { const k = catEquipe(e.team); return `<div class="a-be">${chip(k, e.team, nomCourt(e.team, { seniors: false }))}<span><i style="width:${e.total / max * 100}%;background:${acc(shade(k, e.team))}"></i></span><b>${e.total}</b></div>`; }).join(''), 'a-bes') : vide('Aucun match à domicile joué.');
  h += '<div class="a-graphes">' + section('Joués à domicile, par équipe', parEquipe);
  if (H.length) h += section('Heure de début, le samedi', bloc(Array.from({ length: H[H.length - 1] - H[0] + 1 }, (_, i) => H[0] + i).map(x => { const n = B.heuresSamedi[x] || 0; return `<div><b>${n || ''}</b><i style="height:${n / hMax * 196}px"></i><span>${x}h</span></div>`; }).join(''), 'a-bh'));
  h += '</div>';
  const indispos = [...B.weekends.map(w => [w.sam, joursCourts(w.jours), w.motifs.join(' ; ')]), ...B.semaine.map(i => [i.d, fd(i.d), i.m || ''])].sort((a, b) => a[0].localeCompare(b[0]));
  const notes = [B.prets.length ? 'Juilliottes prêtées : ' + nb(B.prets.length, 'jour') + '.' : '', B.demandes.length ? '' : 'Démarches : aucune.', nom === DEBUT ? 'Suivi depuis décembre 2026.' : ''].filter(Boolean).join(' ');
  h += section('Palais des Sports indisponible', bloc((indispos.length ? indispos.map(([, j, m]) => rang(j, m)).join('') : '<p class="a-note">Aucune indisponibilité notée.</p>') + (notes ? `<p class="a-note">${notes}</p>` : '')));
  if (B.demandes.length) h += section('Inversions, reports et autres démarches', bloc(B.demandes.map(d => rang(DEM_TY[d.ty] + ' : ' + d.total, [d.recues ? nb(d.recues, 'reçue') : '', d.ok ? nb(d.ok, 'acceptée') : '', d.non ? nb(d.non, 'refusée') : '', d.attente ? d.attente + ' en attente' : ''].filter(Boolean).join(', '))).join('')));
  if (B.total && B.samedi * 2 > B.total) h += `<p class="a-dire"><b>À dire à la mairie :</b> ${B.samedi} matchs sur ${B.total} se jouent le samedi, c'est donc le jour où une indisponibilité gêne le plus.</p>`;
  return h;
}
function documentHtml(nom) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><base href="${esc(location.href.split('#')[0])}"><title>Bilan ${esc(nom)} - ASA Handball</title><style>
@font-face{font-family:Roboto;font-weight:400;src:url(assets/fonts/roboto-latin-400-normal.woff2) format('woff2')}@font-face{font-family:Roboto;font-weight:700;src:url(assets/fonts/roboto-latin-700-normal.woff2) format('woff2')}
@page{size:A4 portrait;margin:14mm}body{font:12px/1.4 Roboto,Arial,sans-serif;color:#111;margin:0}h1{font-size:19px;margin:0 0 2px}h3{font-size:14px;margin:18px 0 5px;break-after:avoid}p{margin:3px 0 8px}.note{color:#555;font-size:11px}
table{width:100%;border-collapse:collapse}tr{break-inside:avoid}th{text-align:left;background:#eee;padding:4px 6px;border-bottom:2px solid #999}td{padding:3px 6px;border-bottom:1px solid #ddd}th.num,td.num{text-align:right}col.nm{width:110px}table.fixe{table-layout:fixed}</style></head><body>
<h1>ASA Maisons-Alfort Handball : bilan de la saison ${esc(nom)}</h1><p class="note">Matchs à domicile programmés par le club · ${nom === COURANTE ? 'situation au ' + jour(TODAY) : 'saison terminée'}</p>${corps(nom)}</body></html>`;
}
export function bilanAdmin() {
  const noms = [...new Set([COURANTE, ...Object.keys(saisons())])].sort().reverse();
  if (!noms.includes(choix)) choix = noms[0];
  $('#bilS').innerHTML = noms.map(n => `<option${n === choix ? ' selected' : ''}>${esc(n)}</option>`).join('');
  $('#bil').innerHTML = ecranHtml(choix);
}
$('#bilS').addEventListener('change', e => { choix = e.target.value; bilanAdmin(); });
$('#bilPrint').addEventListener('click', () => {
  const w = window.open('', '_blank'); if (!w) { bloque('Fenêtre bloquée.', 'Le navigateur l\'a refusée : autorise les fenêtres de ce site, puis recommence.', { orange: true }); return; }
  w.document.write(documentHtml(choix)); w.document.close(); setTimeout(() => w.print(), 500);
});
