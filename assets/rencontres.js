import { CATS, DUR, TEAM_CAT_ORDER, PALETTE } from './reglages.js';
import { add, monOf, wkOf, normWk, mn, hm, today, nowMin } from './dates.js';
import { nice } from './texte.js';
// Rencontres : équipe, catégorie, couleurs, ordre d'affichage, matchs à venir et en cours, scores

// match pas encore commencé : le « prochain match » passe au suivant dès l'heure du coup d'envoi (le match en cours reste dans le calendrier)
export const notStarted = (m, TODAY, now = nowMin()) => m.le > TODAY || (m.le === TODAY && m.t > now);
// « Prochain match », fixé ou non : rang dans le temps (date fixée, sinon créneau provisoire, sinon fin du samedi de sa semaine)
export const rang = m => m.dated ? m.le + hm(m.t) : m.sug ? m.sug.d + hm(m.sug.t) : add(monOf(m.wk), 5) + '~';
// à venir : fixé et pas commencé, ou pas encore fixé et week-end pas terminé
export const aVenir = (m, TODAY, now = nowMin()) => m.dated ? notStarted(m, TODAY, now) : !!m.wk && add(monOf(m.wk), 6) >= TODAY;
export const prochains = (list, TODAY, now = nowMin()) => list.filter(m => aVenir(m, TODAY, now)).sort((a, b) => rang(a).localeCompare(rang(b)));
// « Prochain match » des tuiles : seulement un match fixé (date et heure connues), jamais un horaire provisoire ni un week-end sans date
export const prochainsFixes = (list, TODAY, now = nowMin()) => list.filter(m => m.dated && notStarted(m, TODAY, now)).sort((a, b) => rang(a).localeCompare(rang(b)));
// match en cours : coup d'envoi passé, durée prévue pas encore écoulée
export const enCours = (m, TODAY = today(), now = nowMin()) => !!m.dated && m.le === TODAY && m.t <= now && now < m.t + (m.dur || 90);
/* ---------- Rencontres ---------- */
export const us = s => /MAISONS/i.test(s || '');
export function cat(c) {
  c = (c || '').toLowerCase();
  if (/nationale 2|coupe de france/.test(c)) return 'N2';
  if (/-\s?11/.test(c)) return 'U11';
  if (/-\s?13/.test(c)) return 'U13';
  if (/-\s?15/.test(c)) return 'U15';
  if (/-\s?18/.test(c)) return 'U18';
  if (/\+16|departemental|senior/.test(c)) return 'SEN';
  return 'AUT';
}
export function enrich(m) {
  const k = cat(m.comp), home = us(m.rec), mine = home ? m.rec : m.vis, opp = home ? m.vis : m.rec;
  let team;
  if (k === 'N2') team = 'N2 (Entente)';
  // Coupes : c'est toujours l'équipe 1 de la catégorie qui joue (Gilles, 09/12/2026) ; chez les seniors, c'est la D1
  // R1 (ex-Pré-Nat) : équipe de l'Entente programmée par Saint-Maur, lue sur ffhandball.fr (m.ext)
  else if (k === 'SEN') team = /regionale 1/i.test(m.comp) ? 'Seniors R1' : /departemental 3/i.test(m.comp) ? 'Seniors D3' : 'Seniors D1';
  else team = CATS[k][0] + String.fromCharCode(64 + +(String(mine).match(/HB\s*(\d)\s*$/) || [0, '1'])[1]);
  const t = mn(m.h), dated = !!(m.le && t != null);
  const wk = m.le ? wkOf(m.le) : normWk(m.sem);
  const pds = home && (/palais des sports/i.test(m.salle || '') || (!m.salle && !m.ext));
  const kind = /coupe/i.test(m.comp) ? 'Coupe' : /delayage/i.test(m.comp) ? 'Brassage' : 'Championnat';
  return { ...m, k, home, opp: nice(opp) || '?', salleN: nice(m.salle), villeN: nice(m.ville), team, t, dated, wk, pds, kind, dur: DUR[k] || 90 };
}
// Ajoute les matchs lus sur ffhandball.fr (data/ffhb.json) à ceux de Gesthand, sans doublon
export const withExt = (p, x) => { const have = new Set([...(p.up || []), ...(p.past || [])].map(m => m.code)), add2 = l => (l || []).filter(m => !have.has(m.code));
  return { ...p, up: [...(p.up || []), ...add2(x && x.up)], past: [...(p.past || []), ...add2(x && x.past)] }; };
export const tnOf = team => { const n = String(team).match(/^U\d+([A-Z])$/); return n ? n[1].charCodeAt(0) - 64 : (/D3/.test(team) ? 2 : /R1/.test(team) ? 3 : 1); };
// Catégorie d'après le nom d'équipe seul (entraînements, frise de la Planification) : « U18A » -> U18, « Seniors R1 » -> SEN ; sans nom -> AUT
export const catEquipe = team => !team ? 'AUT' : /^N2/.test(team) ? 'N2' : /^Seniors/.test(team) ? 'SEN' : (String(team).match(/^U\d+/) || ['AUT'])[0];
// Nom d'équipe d'avant le 16/12/2026 (« U13 · équipe 1 », et « -13 ans · équipe 1 » dans les tout premiers imports) -> nom actuel (« U13A ») ; tout autre nom est rendu tel quel
export const nomActuel = team => String(team).replace(/^(?:U|-)(\d+)(?: ans)? · équipe (\d)$/, (_, c, n) => 'U' + c + String.fromCharCode(64 + +n));
export const rankTeam = team => /R1/.test(team) ? 0 : /D1/.test(team) ? 1 : /D3/.test(team) ? 2 : 0;
// [fond, texte] : texte blanc pour toutes les équipes à partir des U13
export function shade(k, team) {
  if (k === 'AUT') return ['#5b6776', '#fff'];
  const n = k === 'SEN' ? rankTeam(team) + 1 : tnOf(team);
  const fond = PALETTE[k][3 - Math.min(Math.max(n, 1), 3)];
  return [fond, k === 'U11' ? '#230508' : '#fff'];
}
export const catShade = k => shade(k, k === 'SEN' ? 'Seniors D1' : k === 'N2' ? 'N2 (Entente)' : CATS[k][0] + 'A');
// Couleurs du haut de page d'une équipe (bandeau, bande d'onglets, onglet actif, grand maillot), tirées de sa couleur. Texte blanc : le bandeau
// est assombri jusqu'à ce que le texte se lise (contraste d'au moins 4,6) ; texte foncé (U11) : la couleur reste telle quelle.
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const foncer = (h, p) => '#' + rvb(h).map(v => Math.round(v * (1 - p)).toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, v, b] = rvb(h).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
export function couleursBandeau(k, team) {
  const [c, encre] = shade(k, team);
  if (encre !== '#fff') return { fond: c, encre, bande: foncer(c, .1), actif: foncer(c, .24), dessin: foncer(c, .13) };
  let fond = c; while (contraste(fond, '#ffffff') < 4.6) fond = foncer(fond, .02);
  return { fond, encre: '#ffffff', bande: foncer(fond, .28), actif: foncer(fond, .47), dessin: foncer(fond, .16) };
}
// Deux équipes suivies : ardoise ; pages du club : noir
export const BANDEAU_DUO = { fond: '#3d4b61', encre: '#ffffff', bande: '#2f3b4e', actif: '#1a2230', dessin: '#d8201b' };
export const BANDEAU_CLUB = { fond: '#1f1f1f', encre: '#ffffff', bande: '#3d3d3d', actif: '#141414', dessin: '#d8201b' };
// style d'une pastille ou d'un bloc d'équipe (fond, texte) ; acc : couleur d'accent (barres, points)
export const sty = s => `background:${s[0]};color:${s[1]}`;
export const acc = s => s[0];
// Adresse stable des agendas (des abonnés l'utilisent) : « U11A » donne toujours moins-11-ans-equipe-1
export const slug = team => team.replace(/^(U\d+)([A-Z])$/, (_, c, l) => `${c} équipe ${l.charCodeAt(0) - 64}`).replace(/^U(\d+)\b/, '-$1 ans').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^-/, 'moins-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const stOf = (m, past) => past ? 'done' : !m.dated ? (m.home && !m.ext ? 'todo' : 'wait') : 'done';
export const sortTeams = list => [...new Set(list.map(m => m.team))].map(team => ({ team, k: list.find(m => m.team === team).k }))
  .sort((a, b) => TEAM_CAT_ORDER.indexOf(a.k) - TEAM_CAT_ORDER.indexOf(b.k) || rankTeam(a.team) - rankTeam(b.team) || a.team.localeCompare(b.team));
// score connu : les deux valeurs renseignées (un match reporté peut être « passé » sans score)
export const aScore = m => String(m.scr ?? '').trim() !== '' && String(m.scv ?? '').trim() !== '';
export function resultat(m) {
  if (!aScore(m)) return '';
  const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr);
  return `${a > b ? 'Victoire' : a < b ? 'Défaite' : 'Nul'} ${a}–${b}`;
}
