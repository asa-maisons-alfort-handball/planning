// Construit le site dans _site/ : copie les pages et les données, et génère un agenda .ics par équipe.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { enrich, ics, slug, sortTeams } from '../assets/model.js';

const out = '_site';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + '/ics', { recursive: true });
for (const f of ['index.html', 'admin.html', 'assets', 'data']) cpSync(f, out + '/' + f, { recursive: true });
writeFileSync(out + '/.nojekyll', '');

const p = JSON.parse(readFileSync('data/planning.json', 'utf8'));
const up = (p.up || []).map(enrich);
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const teams = sortTeams(up);
for (const t of teams) writeFileSync(`${out}/ics/${slug(t.team)}.ics`, ics(up.filter(m => m.team === t.team), t.team, stamp));
writeFileSync(`${out}/ics/club.ics`, ics(up, 'Tous les matchs', stamp));
writeFileSync(`${out}/data/teams.json`, JSON.stringify(teams.map(t => ({ ...t, slug: slug(t.team) })), null, 1));
console.log(`${up.length} rencontres, ${teams.length} agendas d'équipe + agenda du club`);
