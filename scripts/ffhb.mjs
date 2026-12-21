// À la publication (et chaque nuit) : relit sur ffhandball.fr le calendrier des équipes listées dans data/ffhb.json
// et met le fichier à jour. En cas d'échec, la dernière version connue est gardée.
import { readFileSync, writeFileSync } from 'node:fs';
import { ffhbRows, lireClassements } from './ffhb-core.js';
import { FFHB_EQUIPES } from '../assets/reglages.js';
const f = 'data/ffhb.json', cur = JSON.parse(readFileSync(f, 'utf8'));
const getText = async u => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (planning ASA Maisons-Alfort handball)', 'accept-language': 'fr' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
try {
  const up = [], past = [];
  for (const s of cur.sources) { const r = await ffhbRows(getText, s); up.push(...r.up); past.push(...r.past); }
  if (!up.length && !past.length) throw new Error('aucun match lu');
  writeFileSync(f, JSON.stringify({ ...cur, at: new Date().toISOString(), up, past }, null, 1) + '\n');
  console.log(`FFHB : ${up.length} à venir, ${past.length} passés`);
} catch (e) { console.log('FFHB : lecture impossible, version précédente gardée (' + e.message + ')'); }

// Classements des poules (Mon équipe → Classement) : une équipe dont la lecture échoue garde sa dernière version connue, avec sa date
{
  const fc = 'data/classements.json';
  let prev = {}; try { prev = JSON.parse(readFileSync(fc, 'utf8')); } catch { }
  const { equipes, ko } = await lireClassements(getText, FFHB_EQUIPES, prev, new Date().toISOString());
  if (Object.keys(equipes).length) writeFileSync(fc, JSON.stringify({ equipes }, null, 1) + '\n');
  console.log(`FFHB : ${Object.keys(FFHB_EQUIPES).length - ko.length} classement(s) lu(s)` + (ko.length ? `, échec pour ${ko.join(', ')}` : ''));
}
