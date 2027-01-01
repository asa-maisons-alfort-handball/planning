import { NOM_SEUL } from './reglages.js';
// Texte : codes de rencontre, échappement HTML, noms de clubs, rues et villes en casse lisible

// code de rencontre : seuls lettres, chiffres et tirets sont gardés (il sert d'identifiant partout)
export const cleanCode = v => String(v ?? '').replace(/[^A-Za-z0-9-]/g, '');
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Nom complet affiché (« U18 », « N2 (Entente) ») : documents, mails, agendas
export const nomLong = team => NOM_SEUL[team] || team;
// nom d'équipe raccourci : « N2 (Entente) » -> « N2 » ; seniors:false retire aussi « Seniors » (« Seniors R1 » -> « R1 »)
// pour les pastilles les plus étroites. Les équipes de jeunes (« U11A ») n'ont qu'un nom, le même partout.
export const nomCourt = (team, { seniors = true } = {}) => { const t = NOM_SEUL[team] || String(team).replace(' (Entente)', ''); return seniors ? t : t.replace(/^Seniors /, ''); };
// « HBC CHOISY-LE-ROI » -> « HBC Choisy-le-Roi »
const SIGLES = new Set(['HB', 'HBC', 'US', 'AS', 'CA', 'ES', 'EC', 'JS', 'SCO', 'ASV', 'CSA', 'ASM', 'CHB', 'RSC', 'AC', 'ASA', 'SC', 'CS', 'N2', 'PSG', 'USM', 'CSM', 'AAS', 'ACBB', 'UMS', 'MJC']);
const PETITS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'sur', 'en', 'et', 'aux', 'au', 'sous']);
// adresses : « 56  avenue francois vincent raspail » -> « 56 Avenue François Vincent Raspail », « LE KREMLIN BICETRE » -> « Le Kremlin-Bicêtre »
const ACCENTS = { edouard: 'Édouard', francois: 'François', jaures: 'Jaurès', gery: 'Géry', allee: 'Allée', general: 'Général', marechal: 'Maréchal', republique: 'République', leon: 'Léon', emile: 'Émile', frederic: 'Frédéric', etienne: 'Étienne', gerard: 'Gérard', andre: 'André', rene: 'René', helene: 'Hélène', genevieve: 'Geneviève', eglise: 'Église', ecole: 'École', ecoles: 'Écoles', bicetre: 'Bicêtre', chennevieres: 'Chennevières', creteil: 'Créteil', ivry: 'Ivry', hay: 'Haÿ', valerie: 'Valérie', celestin: 'Célestin', aime: 'Aimé', cesaire: 'Césaire', theodore: 'Théodore', clement: 'Clément', pere: 'Père', fontenay: 'Fontenay', champigny: 'Champigny', orly: 'Orly', mande: 'Mandé', thiais: 'Thiais', cachan: 'Cachan', jeanjacques: 'Jean-Jacques', fosses: 'Fossés' };
const ABREV = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', bvd: 'boulevard', rte: 'route', pl: 'place', imp: 'impasse', ch: 'chemin', st: 'saint', ste: 'sainte' };
const mot = w => ACCENTS[w] || (w.charAt(0).toUpperCase() + w.slice(1));
export function rue(s) {
  const ws = String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().split(' ').filter(Boolean).map(w => ABREV[w] || w);
  for (let i = ws.length - 2; i >= 0; i--) if (/^sainte?$/.test(ws[i])) ws.splice(i, 2, ws[i] + '-' + ws[i + 1]);
  return ws.map((w, i) => /^\d/.test(w) ? w : (i > 0 && !/^\d/.test(ws[i - 1]) && PETITS.has(w)) ? w
    : w.split('-').map(p => p.replace(/^(l'|d')?(.+)$/, (m0, ap, r) => (ap ? (ap === "l'" ? "l'" : "d'") : '') + mot(r))).join('-')).join(' ');
}
export function ville(s) {
  const ws = String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().split(/[ -]/).filter(Boolean);
  if (!ws.length) return '';
  if ((ws[0] === 'l' || ws[0] === 'd') && ws.length > 1) ws.splice(0, 2, ws[0] + "'" + ws[1]);
  const art = /^(le|la|les)$/.test(ws[0]) && ws.length > 1 ? mot(ws.shift()) + ' ' : '';
  return art + ws.map((w, i) => i > 0 && PETITS.has(w) ? w : w.replace(/^(l'|d')?(.+)$/, (m0, ap, r) => (ap ? ap[0].toUpperCase() + "'" : '') + mot(r))).join('-');
}
export function nice(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (!s || s !== s.toUpperCase()) return s;
  const ws = s.split(' ');
  return ws.map((w, i) => {
    if (SIGLES.has(w.replace(/[.,()]/g, '')) || /^\(?\d/.test(w)) return w;
    const start = i === 0 || ws[i - 1] === '/';
    return w.toLowerCase().split('-').map((p, j) => (!(start && j === 0) && PETITS.has(p)) ? p
      : p.replace(/^(l'|d')?(.)/, (m0, ap, c) => (ap === "l'" ? "L'" : ap || '') + c.toUpperCase())).join('-');
  }).join(' ');
}
// « la page des U13A », « la page de la R1 » (nom court d'une équipe)
export const deEquipe = c => (/^U/.test(c) ? 'des ' : 'de la ') + c;
// partie d'une adresse après le « # » ; un lien abîmé (« #U13A% ») est rendu tel quel au lieu d'arrêter la page
export const ancre = hash => { const h = String(hash || '').replace(/^#/, ''); try { return decodeURIComponent(h); } catch { return h.replace(/%.*$/, ''); } };
// Recherche du calendrier : chaque mot tapé se trouve dans le nom du club adverse, du gymnase ou de sa ville (sans accents ni tirets).
// Un match compté au Palais (salle pas encore saisie) se trouve aussi par « Palais des Sports ».
const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const cherche = (q, m) => { const t = plat([m.opp, m.salleN, m.villeN, m.pds ? 'Palais des Sports' : ''].join(' ')); return plat(q).split(' ').every(x => t.includes(x)); };
export const hh = s => s.replace(':00', 'h').replace(':', 'h');
