// À la publication (et chaque nuit) : relit sur ffhandball.fr le calendrier des équipes listées dans data/ffhb.json
// et met le fichier à jour. En cas d'échec, la dernière version connue est gardée.
import { readFileSync, writeFileSync } from 'node:fs';
import { ffhbRows } from './ffhb-core.js';
const f = 'data/ffhb.json', cur = JSON.parse(readFileSync(f, 'utf8'));
const getText = async u => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (planning ASA Maisons-Alfort handball)', 'accept-language': 'fr' } }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
try {
  const up = [], past = [];
  for (const s of cur.sources) { const r = await ffhbRows(getText, s); up.push(...r.up); past.push(...r.past); }
  if (!up.length && !past.length) throw new Error('aucun match lu');
  writeFileSync(f, JSON.stringify({ ...cur, at: new Date().toISOString(), up, past }, null, 1) + '\n');
  console.log(`FFHB : ${up.length} à venir, ${past.length} passés`);
} catch (e) { console.log('FFHB : lecture impossible, version précédente gardée (' + e.message + ')'); }
