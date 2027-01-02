// Construit le site dans _site/ : copie les pages et les données, et génère un agenda .ics par équipe.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { imprimable } from './imprimable.mjs';
import { calendrierN2 } from './calendrier-n2.mjs';
import { versionImports } from './versions.mjs';
import { pageEquipe, carteEquipe, carteClub, couleurCarte, balisesClub, dossier, CARTE_CSS } from './partage.mjs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { withExt, enrich, ics, slug, sortTeams, shade, add, monOf, hm, agendaList, evTitle, evDesc, SITE } from '../assets/model.js';

const out = '_site';
rmSync(out, { recursive: true, force: true });
mkdirSync(out + '/ics', { recursive: true });
for (const f of ['index.html', 'admin.html', 'affiches.html', 'manifest-admin.webmanifest', 'assets', 'data']) cpSync(f, out + '/' + f, { recursive: true });
writeFileSync(out + '/.nojekyll', '');

// Version dans les adresses des fichiers : chaque publication est chargée tout de suite par les navigateurs
const v = (process.env.GITHUB_SHA || String(Date.now())).slice(0, 8);
for (const f of ['index.html', 'admin.html', 'affiches.html']) {
  const p = out + '/' + f;
  writeFileSync(p, readFileSync(p, 'utf8').replace(/(assets\/[\w/.-]+\.(?:css|js))"/g, `$1?v=${v}"`).replace(/href="calendrier\.pdf"/g, `href="calendrier.pdf?v=${Date.now().toString(36)}"`));
}
// …et dans tous les imports entre modules (admin/*.js compris) : sinon un module resté dans le cache du navigateur
// peut être chargé avec un autre à jour, et une même bibliothèque l'être deux fois (avec et sans « ?v= »)
const modules = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'vendor' ? [] : modules(d + '/' + e.name)) : /\.js$/.test(e.name) ? [d + '/' + e.name] : []);
for (const p of modules(out + '/assets')) writeFileSync(p, versionImports(readFileSync(p, 'utf8'), v));

const p = withExt(JSON.parse(readFileSync('data/planning.json', 'utf8')), existsSync('data/ffhb.json') ? JSON.parse(readFileSync('data/ffhb.json', 'utf8')) : {});
const up = (p.up || []).map(enrich);
const all = agendaList(p.up || [], p.past || []).map(enrich); // à venir + passées, pour les agendas
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const teams = sortTeams(all);
for (const t of teams) writeFileSync(`${out}/ics/${slug(t.team)}.ics`, ics(all.filter(m => m.team === t.team), t.team, stamp));
writeFileSync(`${out}/ics/club.ics`, ics(all, 'Tous les matchs', stamp));
writeFileSync(`${out}/data/teams.json`, JSON.stringify(teams.map(t => ({ ...t, slug: slug(t.team) })), null, 1));

// Aperçu des liens partagés : une page et une image par équipe, une pour le club (voir partage.mjs)
mkdirSync(out + '/partage');
writeFileSync(`${out}/partage/carte.css`, CARTE_CSS);
const cartes = [['club', carteClub(), ['#1f1f1f', '#fff']], ...teams.map(t => [dossier(t), carteEquipe(t), shade(t.k, t.team)])];
for (const t of teams) { mkdirSync(`${out}/${dossier(t)}`); writeFileSync(`${out}/${dossier(t)}/index.html`, pageEquipe(t, v)); }
const index = `${out}/index.html`;
writeFileSync(index, readFileSync(index, 'utf8').replace('</title>', '</title>\n' + balisesClub(v)));
const chrome = '/usr/bin/google-chrome';
// Deuxième essai si Chrome échoue : une image ratée ne doit pas bloquer la mise en ligne d'un horaire
const photo = args => { try { execFileSync(chrome, args, { stdio: 'ignore', timeout: 60000 }); } catch { execFileSync(chrome, args, { stdio: 'ignore', timeout: 60000 }); } };
for (const [nom, html, couleur] of cartes) {
  writeFileSync(`${out}/partage/${nom}.html`, html); writeFileSync(`${out}/partage/c-${nom}.css`, couleurCarte(couleur));
  if (existsSync(chrome)) photo(['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630',
    '--virtual-time-budget=5000', `--screenshot=${resolve(out, 'partage', nom + '.png')}`, 'file://' + resolve(out, 'partage', nom + '.html')]);
}
if (!existsSync(chrome)) { if (process.env.CI) throw new Error('Chrome introuvable : images de partage non créées'); console.log('Chrome absent : images de partage non créées'); }

// Événements prêts à l'emploi pour le script Google Agenda (google/synchro.gs).
const events = all.filter(m => m.code && m.wk).map(m => {
  const s = slug(m.team), title = evTitle(m);
  const base = { uid: m.code, cals: [s, 'club'], title, location: [m.salle, m.adr, m.cp, m.ville].filter(Boolean).join(', '),
    description: evDesc(m, SITE) };
  if (m.dated) return { ...base, allDay: false, start: `${m.le}T${hm(m.t)}:00`, end: `${m.le}T${hm(Math.min(m.t + m.dur, 1439))}:00` };
  const sat = add(monOf(m.wk), 5); return { ...base, allDay: true, start: sat, end: add(sat, 2) };
});
const days = events.map(e => e.start.slice(0, 10)).sort(), now = new Date().toISOString().slice(0, 10);
if (!days.length) days.push(now); // aucune rencontre (début de saison) : plage autour d'aujourd'hui
writeFileSync(`${out}/data/events.json`, JSON.stringify({
  updated: p.importedAt || '', from: add(days[0], -60), to: add(days[days.length - 1], 60),
  calendars: [...teams.map(t => ({ slug: slug(t.team), name: t.team })), { slug: 'club', name: 'Tous les matchs' }], events
}));
// Version imprimable (le PDF en est tiré par la publication)
const paris = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const fmt = d => { const o = Object.fromEntries(paris.formatToParts(d).map(x => [x.type, x.value])); return { iso: `${o.year}-${o.month}-${o.day}`, txt: `${o.day}/${o.month}/${o.year} à ${o.hour}:${o.minute}` }; };
const settings = existsSync('data/settings.json') ? JSON.parse(readFileSync('data/settings.json', 'utf8')) : {};
writeFileSync(`${out}/calendrier-imprimable.html`, imprimable(all, settings, fmt(new Date(p.importedAt || Date.now())).txt, fmt(new Date()).iso));
writeFileSync(`${out}/calendrier-n2.html`, calendrierN2(all, fmt(new Date()).txt.split(' à ')[0]));
// Service worker : liste des fichiers à garder sur l'appareil pour l'utilisation hors connexion (les PDF sont ajoutés après coup par la publication)
const fichiers = [];
const parcourir = d => { for (const e of readdirSync(`${out}/${d}`, { withFileTypes: true })) { const f = `${d}/${e.name}`; if (e.isDirectory()) parcourir(f); else if (!/LICENSE/.test(f)) fichiers.push(f); } };
parcourir('assets'); parcourir('data');
fichiers.push('./', 'index.html', 'admin.html', 'affiches.html', 'manifest-admin.webmanifest', 'calendrier.pdf', 'calendrier-n2.pdf', 'calendrier-imprimable.html', 'calendrier-n2.html');
writeFileSync(`${out}/sw.js`, readFileSync('sw.js', 'utf8').replace('/*V*/', v).replace(/\/\*FILES\*\/\[\]\/\*FILES\*\//, JSON.stringify(fichiers)));
console.log(`${up.length} rencontres à venir, ${all.length} dans les agendas, ${teams.length} agendas d'équipe + agenda du club`);
