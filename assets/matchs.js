import { aScore, us } from './rencontres.js';
import { hm } from './dates.js';
import { nomCourt } from './texte.js';
// Pages des matchs : résultats d'un week-end, fiche d'un match

/* ---------- résultats d'un week-end ---------- */
const points = m => { const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr); return { a, b, r: a > b ? 'v' : a < b ? 'd' : 'n' }; };
// Week-ends qui ont au moins un score, du plus ancien au plus récent
export const weekendsJoues = past => [...new Set(past.filter(m => m.wk && aScore(m)).map(m => m.wk))].sort();
export function resultatsWeekend(wk, past, up, TODAY) {
  const ordre = { v: 0, n: 1, d: 2 };
  const joues = past.filter(m => m.wk === wk && aScore(m)).map(m => ({ m, ...points(m) }))
    .sort((x, y) => ordre[x.r] - ordre[y.r] || (y.a - y.b) - (x.a - x.b));
  const codes = new Set(joues.map(x => x.m.code));
  // matchs du week-end déjà passés mais sans score (la R1, lue sur le site de la fédération, ou une saisie en retard)
  const sans = [...new Map([...past, ...up].filter(m => m.wk === wk && m.dated && m.le < TODAY && !codes.has(m.code)).map(m => [m.code, m])).values()];
  const n = { v: 0, n: 0, d: 0 }; for (const x of joues) n[x.r]++;
  // Match du week-end : une victoire d'un ou deux buts ; sinon la victoire au plus grand écart ; sinon le nul le plus prolifique
  const vic = joues.filter(x => x.r === 'v').sort((x, y) => (x.a - x.b) - (y.a - y.b));
  const serre = vic.find(x => x.a - x.b <= 2) || vic[vic.length - 1] || joues.filter(x => x.r === 'n').sort((x, y) => y.a - x.a)[0];
  return { joues, sans, n, vedette: serre ? { ...serre, bilan: bilanEquipe(serre.m, past) } : null };
}
// Victoires de l'équipe sur ses matchs joués, jusqu'à ce match compris
function bilanEquipe(m, past) {
  const l = past.filter(x => x.team === m.team && aScore(x) && x.le <= m.le);
  return { v: l.filter(x => points(x).r === 'v').length, j: l.length };
}
const court = t => nomCourt(t, { seniors: false });
export function titreVedette(x) {
  const d = x.a - x.b;
  return court(x.m.team) + ' : ' + (x.r === 'n' ? 'match nul' : d === 1 ? 'victoire d\'un but' : 'victoire de ' + d + ' buts');
}
export function texteResultats(titre, R, url) {
  const l = R.joues.map(x => `${x.r === 'v' ? '✅' : x.r === 'n' ? '🟰' : '❌'} ${court(x.m.team)} ${x.m.home ? 'contre' : 'à'} ${x.m.opp} : ${x.a}-${x.b}`);
  return [`Résultats du week-end ${titre} · ASA Maisons-Alfort Handball`, ...l, '', url].join('\n');
}

/* ---------- fiche d'un match ---------- */
const cle = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
// Notre ligne et celle de l'adversaire dans le classement de la poule ; null si l'une manque (coupe, autre poule)
export function positions(m, C) {
  const rows = (C && C.rows) || [], adv = cle(us(m.rec) ? m.vis : m.rec);
  const nous = rows.find(r => r.nous), eux = rows.find(r => !r.nous && cle(r.e) === adv);
  return nous && eux && !/coupe/i.test(m.comp) ? { nous, eux } : null;
}
export function ficheMatch(code, up, past) {
  const m = past.find(x => x.code === code && aScore(x)) || up.find(x => x.code === code) || past.find(x => x.code === code);
  if (!m) return null;
  const derniers = past.filter(x => x.team === m.team && aScore(x) && x.code !== code && (!m.le || x.le <= m.le))
    .sort((a, b) => (a.le + hm(a.t || 0)).localeCompare(b.le + hm(b.t || 0))).slice(-5).map(x => ({ m: x, ...points(x) }));
  const memeJour = m.dated && m.home ? [...new Map([...past, ...up].filter(x => x.code !== code && x.dated && x.home && x.le === m.le && !!x.pds === !!m.pds).map(x => [x.code, x])).values()].sort((a, b) => a.t - b.t) : [];
  return { m, score: aScore(m) ? points(m) : null, derniers, memeJour };
}
// Depuis quand l'équipe n'a plus perdu (au moins trois matchs), à partir des derniers résultats du plus ancien au plus récent
export function invaincueDepuis(m, past) {
  const l = past.filter(x => x.team === m.team && aScore(x)).sort((a, b) => a.le.localeCompare(b.le));
  let i = l.length; while (i && points(l[i - 1]).r !== 'd') i--;
  return l.length - i >= 3 ? l[i].le : '';
}

