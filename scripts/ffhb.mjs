// À la publication (et chaque nuit) : relit sur ffhandball.fr le calendrier des équipes listées dans data/ffhb.json
// et met le fichier à jour. En cas d'échec, la dernière version connue est gardée.
import { readFileSync, writeFileSync } from 'node:fs';
import { ffhbRows, ffhbClassement } from './ffhb-core.js';
import { FFHB_EQUIPES } from '../assets/reglages.js';
const f = 'data/ffhb.json', cur = JSON.parse(readFileSync(f, 'utf8'));
const getText = async u => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (planning ASA Maisons-Alfort handball)', 'accept-language': 'fr' } }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
try {
  const up = [], past = [];
  for (const s of cur.sources) { const r = await ffhbRows(getText, s); up.push(...r.up); past.push(...r.past); }
  if (!up.length && !past.length) throw new Error('aucun match lu');
  writeFileSync(f, JSON.stringify({ ...cur, at: new Date().toISOString(), up, past }, null, 1) + '\n');
  console.log(`FFHB : ${up.length} à venir, ${past.length} passés`);
} catch (e) { console.log('FFHB : lecture impossible, version précédente gardée (' + e.message + ')'); }

// Classements des poules (Mon équipe → Classement) : une équipe dont la lecture échoue garde sa dernière version connue
{
  const fc = 'data/classements.json';
  let prev = {}; try { prev = JSON.parse(readFileSync(fc, 'utf8')).equipes || {}; } catch { }
  const equipes = {}, ko = [];
  for (const [team, url] of Object.entries(FFHB_EQUIPES)) {
    try { equipes[team] = await ffhbClassement(getText, url); } catch (e) { ko.push(team); if (prev[team] && prev[team].url === url) equipes[team] = prev[team]; }
  }
  if (Object.keys(equipes).length) writeFileSync(fc, JSON.stringify({ at: new Date().toISOString(), equipes }, null, 1) + '\n');
  console.log(`FFHB : ${Object.keys(equipes).length - ko.length} classement(s) lu(s)` + (ko.length ? `, échec pour ${ko.join(', ')}` : ''));
}
