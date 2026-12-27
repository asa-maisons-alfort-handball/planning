import { enrich } from '../assets/model.js';
// Rencontre brute au format Gesthand ; surcharges par champ. Par défaut : U11 à domicile au Palais, samedi 9 janvier 2027 à 14h.
let n = 0;
export const raw = (o = {}) => ({ code: 'T' + (++n), sem: '2027-01', comp: 'championnat -11 ans masculins', poule: 'DEPARTEMENTALE 1', j: '1', le: '2027-01-09', h: '14:00',
  rec: 'ASA MAISONS ALFORT HB', vis: 'US AUTRE HB', salle: 'PALAIS DES SPORTS', adr: '4 rue edouard herriot', cp: '94700', ville: 'MAISONS ALFORT', ...o });
export const mk = o => enrich(raw(o));
export const away = (o = {}) => mk({ rec: 'US AUTRE HB', vis: 'ASA MAISONS ALFORT HB', salle: 'GYMNASE X', ville: 'AUTRE VILLE', ...o });
export const undated = (o = {}) => mk({ le: '', h: '', salle: '', ...o });
export const TODAY = '2026-12-12';
export const t = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Saison d'exemple pour les documents : N2 (championnat et coupe), seniors et jeunes, à venir, joués et sans date
const N2 = { comp: 'nationale 2 masculine 2026-2027', poule: 'POULE 1', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)' }, N2X = { ...N2, rec: 'RUEIL AC', vis: N2.rec, salle: 'GYMNASE X', ville: 'RUEIL' };
export const SAISON = () => [
  raw({ le: '2026-12-19', sem: '2026-51' }), raw({ comp: 'championnat -13 ans masculins', le: '2027-01-16', sem: '2027-02' }), raw({ comp: '+16 ans masculins departemental 1', h: '20:30' }),
  raw({ ...N2, le: '2027-01-16', h: '19:00', sem: '2027-02', j: '12' }), raw({ ...N2, le: '2027-02-06', h: '19:00', sem: '2027-05', j: '14' }), raw({ ...N2, le: '', h: '', salle: '', adr: '', sem: '2027-09', j: '16' }),
  raw({ ...N2X, le: '2027-01-23', h: '20:00', sem: '2027-03', j: '13' }), raw({ ...N2X, comp: 'coupe de france masculine', le: '2026-11-14', sem: '2026-46', scr: '30', scv: '28' }),
  raw({ rec: 'US AUTRE HB', vis: 'ASA MAISONS ALFORT HB', salle: 'GYMNASE X', ville: 'CRETEIL', le: '2026-12-05', sem: '2026-49', scr: '12', scv: '20' })];
export const REGL = { indispos: [{ d: '2027-01-17', m: 'Tournoi' }], prets: [] };
// Entraînements d'exemple : un entraîneur qui enchaîne, un créneau partagé par deux groupes, un créneau « selon dispo », une salle libre
const e = (team, label, coachs, ...cr) => ({ team, label, coachs, cr: cr.map(([j, de, a, s, n]) => ({ j, de, a, s, ...(n ? { n } : {}) })) });
export const ENTR = { salles: { PDS: 'Palais des Sports', DEL: 'Gymnase Delacroix', PEG: 'Gymnase Charles Péguy' }, equipes: [
  e('Seniors D3', 'SM2 D3', ['Paul Z.'], [1, '20:00', '22:00', 'PDS']), e('U13A', 'U13A', ['Hugo T.'], [3, '18:00', '20:00', 'DEL'], [5, '18:00', '20:00', 'PDS']),
  e('U11A', 'U11A', ['Rémi S.'], [2, '18:00', '20:00', 'PEG']), e('U11C', 'U11C', ['Paul Z.'], [1, '18:00', '19:15', 'PDS']),
  e(null, 'École de hand', ['Alice V.', 'Karim B.'], [6, '09:00', '11:00', 'PDS']), e(null, 'Prim Hand', ['Alice V.', 'Karim B.'], [6, '09:00', '11:00', 'PDS']),
  e(null, 'Loisir', ['Omar M.'], [4, '20:30', '22:00', 'DEL', 'selon dispo'], [6, '11:00', '12:30', 'PDS']), e(null, 'Musculation', [], [3, '20:30', '22:00', 'PDS'])] };
