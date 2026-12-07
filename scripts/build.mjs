// Construit le site dans _site/ : copie les pages et les données, et génère un agenda .ics par équipe.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { enrich, ics, slug, sortTeams, add, monOf, hm } from '../assets/model.js';

const out = '_site';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + '/ics', { recursive: true });
for (const f of ['index.html', 'admin.html', 'assets', 'data']) cpSync(f, out + '/' + f, { recursive: true });
writeFileSync(out + '/.nojekyll', '');

// Version dans les adresses des fichiers : chaque publication est chargée tout de suite par les navigateurs
const v = (process.env.GITHUB_SHA || String(Date.now())).slice(0, 8);
for (const f of ['index.html', 'admin.html']) {
  const p = out + '/' + f;
  writeFileSync(p, readFileSync(p, 'utf8').replace(/(assets\/[\w-]+\.(?:css|js))"/g, `$1?v=${v}"`));
}
for (const f of ['public.js', 'admin.js', 'ui.js']) {
  const p = out + '/assets/' + f;
  writeFileSync(p, readFileSync(p, 'utf8').replace(/from '\.\/(model|ui)\.js'/g, `from './$1.js?v=${v}'`));
}

const p = JSON.parse(readFileSync('data/planning.json', 'utf8'));
const up = (p.up || []).map(enrich);
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const teams = sortTeams(up);
for (const t of teams) writeFileSync(`${out}/ics/${slug(t.team)}.ics`, ics(up.filter(m => m.team === t.team), t.team, stamp));
writeFileSync(`${out}/ics/club.ics`, ics(up, 'Tous les matchs', stamp));
writeFileSync(`${out}/data/teams.json`, JSON.stringify(teams.map(t => ({ ...t, slug: slug(t.team) })), null, 1));

// Événements prêts à l'emploi pour le script Google Agenda (google/synchro.gs).
const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
const events = up.filter(m => m.code && m.wk).map(m => {
  const s = slug(m.team), title = `${m.team} ${m.home ? 'contre' : 'à'} ${m.opp}` + (m.dated ? '' : ' (date à confirmer)');
  const base = { uid: m.code, cals: [s, 'club'], title, location: [m.salle, m.adr, m.cp, m.ville].filter(Boolean).join(', '),
    description: `${m.home ? 'Domicile' : 'Extérieur'} · ${m.kind} · ${m.comp} · ${m.poule}\nCode rencontre : ${m.code}\n\nPlanning complet : ${SITE}` };
  if (m.dated) return { ...base, allDay: false, start: `${m.le}T${hm(m.t)}:00`, end: `${m.le}T${hm(Math.min(m.t + m.dur, 1439))}:00` };
  const sat = add(monOf(m.wk), 5); return { ...base, allDay: true, start: sat, end: add(sat, 2) };
});
const days = events.map(e => e.start.slice(0, 10)).sort();
writeFileSync(`${out}/data/events.json`, JSON.stringify({
  updated: p.importedAt || '', from: add(days[0], -60), to: add(days[days.length - 1], 60),
  calendars: [...teams.map(t => ({ slug: slug(t.team), name: t.team })), { slug: 'club', name: 'Tous les matchs' }], events
}));
console.log(`${up.length} rencontres, ${teams.length} agendas d'équipe + agenda du club`);
