// À la publication (et chaque nuit) : relit sur ffhandball.fr le calendrier des équipes listées dans data/ffhb.json
// et met le fichier à jour. En cas d'échec, la dernière version publiée est gardée
// (relue sur le site en ligne : celle du dépôt peut dater de plusieurs semaines).
import { readFileSync, writeFileSync } from 'node:fs';
import { ffhbRows, lireClassements, fusionClassements, fusionMatchs, suivreDates } from './ffhb-core.js';
import { FFHB_EQUIPES, SITE } from '../assets/reglages.js';
const f = 'data/ffhb.json', cur = JSON.parse(readFileSync(f, 'utf8'));
const getText = async u => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (planning ASA Maisons-Alfort handball)', 'accept-language': 'fr' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
const enLigne = async p => { try { return JSON.parse(await getText(SITE + p + '?t=' + Date.now())); } catch (e) { console.log('Site en ligne : ' + p + ' illisible (' + e.message + ')'); return null; } };
// dernière version publiée : elle sert à repérer les dates nouvelles, et de repli si la fédération ne répond pas
const publie = await enLigne(f), prec = fusionMatchs(cur, publie), suivi = (publie && publie.changements) || cur.changements || [];
try {
  const up = [], past = [];
  for (const s of cur.sources) { const r = await ffhbRows(getText, s); up.push(...r.up); past.push(...r.past); }
  if (!up.length && !past.length) throw new Error('aucun match lu');
  const at = new Date().toISOString();
  // site publié illisible : la copie du dépôt date trop pour dire ce qui est nouveau
  const changements = publie ? suivreDates([...prec.up, ...prec.past], up, suivi, at) : suivi;
  writeFileSync(f, JSON.stringify({ ...cur, at, up, past, changements }, null, 1) + '\n');
  console.log(`FFHB : ${up.length} à venir, ${past.length} passés`);
} catch (e) {
  writeFileSync(f, JSON.stringify({ ...prec, changements: suivi }, null, 1) + '\n');
  console.log('FFHB : lecture impossible, dernière version publiée gardée (' + e.message + ')');
}

// Classements des poules (Mon équipe → Classement) : une équipe dont la lecture échoue garde son dernier classement publié, avec sa date et un bandeau d'explication
{
  const fc = 'data/classements.json';
  let prev = {}; try { prev = JSON.parse(readFileSync(fc, 'utf8')); } catch { }
  prev = fusionClassements(prev, await enLigne(fc));
  const { equipes, ko } = await lireClassements(getText, FFHB_EQUIPES, prev, new Date().toISOString());
  if (Object.keys(equipes).length) writeFileSync(fc, JSON.stringify({ equipes }, null, 1) + '\n');
  console.log(`FFHB : ${Object.keys(FFHB_EQUIPES).length - ko.length} classement(s) lu(s)` + (ko.length ? `, échec pour ${ko.join(', ')}` : ''));
}
