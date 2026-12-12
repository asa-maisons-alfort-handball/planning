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
