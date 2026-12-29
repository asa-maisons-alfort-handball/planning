import { PLAGES, add, dow, mins, hm, fds, fdc, wkOf, monOf, saisonDe, limiteSaisie, nomLong, nomCourt, fd, CONTRAINTES, pad, MOIS, today } from '../model.js';
// Accueil « lundi matin » : calculs et textes, sans accès à la page (testés dans tests/lundi.test.mjs).

const lundiDe = d => add(d, -((dow(d) + 6) % 7));
const atJ = m => !m.pds && /juilliott/i.test(m.salle || '');
// Planning à la mairie : dû tant qu'aucun envoi n'est noté depuis lundi
export const mairieDue = (envoi, today) => !envoi || !envoi.le || envoi.le < lundiDe(today);

// Sous-onglet « Mairie » : même règle que l'Accueil et la phrase d'état. n : changements depuis le dernier envoi ; reste : matchs à domicile à venir
export const etatMairie = (envoi, today, n, reste) => mairieDue(envoi, today) && reste ? (envoi || dow(today) === 1 ? 'à envoyer' : 'jamais envoyé') : n ? n + ' changement' + (n > 1 ? 's' : '') : 'à jour';

/* ---------- Disponibilités : ce qui empêche d'enregistrer une date ---------- */
// [titre, texte] du message, ou null. debut : premier jour de la saison (les dates plus anciennes ne sont pas gardées)
export const erreurDate = ({ d, de, a }, debut) => d < debut ? ['Cette date est d\'une saison passée.', 'Elle ne serait pas gardée : vérifie l\'année.']
  : a && !de ? ['Il manque l\'heure de début.', 'Indique-la, ou efface l\'heure de fin pour toute la journée.']
  : a && a <= de ? ['L\'heure de fin est avant l\'heure de début.', 'Corrige les heures, puis recommence.'] : null;

/* ---------- Demande groupée à la mairie : un week-end où le Palais est indisponible ----------
   Par jour : matchs à domicile et entraînements au Palais tombant sur l'indisponibilité et non couverts par un prêt.
   Un jour de week-end sans aucun prêt est demandé même si rien n'y est encore fixé. Démarche notée pour ce jour (champ jours) : plus de proposition. */
export function demandesGroupees({ indispos, prets = [], UP, ENT, demandes = [], today }) {
  const W = new Map();
  for (const i of [...indispos].sort((a, b) => a.d.localeCompare(b.d))) {
    const d = i.d, j = dow(d);
    if (d < today || demandes.some(x => (x.jours || []).includes(d))) continue;
    const de = i.de ? mins(i.de) : 0, a = i.a ? mins(i.a) : 24 * 60, pret = prets.find(p => p.d === d);
    const gene = (t, f) => t < a && f > de, couvert = (t, f) => !!pret && t >= mins(pret.de) && (!pret.a || f <= mins(pret.a));
    const matchs = UP.filter(m => m.home && m.dated && m.le === d && (m.pds || atJ(m)) && gene(m.t, m.t + m.dur) && !couvert(m.t, m.t + m.dur))
      .sort((x, y) => x.t - y.t);
    const entr = ((ENT && ENT.equipes) || []).flatMap(e => (e.cr || []).filter(c => c.s === 'PDS' && c.j === j).map(c => ({ label: e.label, t: mins(c.de), f: mins(c.a) })))
      .filter(c => gene(c.t, c.f) && !couvert(c.t, c.f)).sort((x, y) => x.t - y.t);
    const weekend = j === 6 || j === 0;
    if (!matchs.length && !entr.length && !(weekend && !pret)) continue;
    const debuts = [...matchs.map(m => m.t - 60), ...entr.map(c => c.t)], fins = [...matchs.map(m => m.t + m.dur), ...entr.map(c => c.f)];
    const plage = PLAGES[j] || [9 * 60, 22 * 60];
    const creneau = debuts.length ? { de: Math.min(...debuts), a: Math.max(...fins) } : { de: Math.max(de, plage[0]), a: Math.min(a, plage[1]) };
    const cle = weekend ? (j === 6 ? d : add(d, -1)) : d;
    const w = W.get(cle) || { cle, jours: [], motifs: [] };
    w.jours.push({ d, matchs, entr, creneau, pret: pret || null });
    if (i.m && !w.motifs.includes(i.m)) w.motifs.push(i.m);
    W.set(cle, w);
  }
  return [...W.values()];
}
export const liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0] || '';
export function mailJuilliottes(w) {
  const lignes = w.jours.map(x => `• ${fdc(x.d)} : de ${hm(x.creneau.de)} à ${hm(x.creneau.a)}`
    + (x.matchs.length ? `\n  Matchs : ${x.matchs.map(m => `${hm(m.t)} ${nomLong(m.team)} contre ${m.opp}`).join(' ; ')}` : '')
    + (x.entr.length ? `\n  Entraînements : ${x.entr.map(c => `${hm(c.t)}-${hm(c.f)} ${c.label}`).join(' ; ')}` : ''));
  return `Objet : ASA Handball - Demande du gymnase des Juilliottes (${liste(w.jours.map(x => fds(x.d)))})\n\nBonjour,\n\nLe Palais des Sports étant indisponible${w.motifs.length ? ' (' + w.motifs.join(' ; ') + ')' : ''}, pourriez-vous nous mettre à disposition le gymnase des Juilliottes sur les créneaux suivants ?\n\n${lignes.join('\n')}\n\n`
    + (w.jours.some(x => x.matchs.length) ? 'Les horaires comprennent une heure d\'installation avant le premier match.\n\n' : '')
    + 'Merci de votre réponse, avec le courrier officiel qui nous servira de justificatif auprès des instances.\n\nCordialement\nASA MAISONS-ALFORT HANDBALL';
}

/* ---------- Vacances et ponts : matchs à domicile qui y tombent ---------- */
// Congé ou pont qui touche ces jours : { c, pont }, ou null. Un pont : week-end dont le jeudi, le vendredi ou le lundi est férié.
export function congeDe(jours, conges) {
  const c = conges.find(x => jours.some(d => d >= x.du && d <= x.au)); if (c) return { c, pont: false };
  const j0 = jours[0], sam = dow(j0) === 6 ? j0 : dow(j0) === 0 ? add(j0, -1) : null;
  const f = sam && conges.find(x => x.du === x.au && [-2, -1, 2].some(n => add(sam, n) === x.du));
  return f ? { c: f, pont: true } : null;
}
export function alertesVacances(UP, conges, today) {
  const R = new Map(), vus = new Set();
  for (const m of UP) {
    if (!m.home || vus.has(m.code)) continue;
    const jours = m.dated ? [m.le] : m.wk ? [add(monOf(m.wk), 5), add(monOf(m.wk), 6)] : [];
    if (!jours.length || jours[jours.length - 1] < today) continue;
    const g0 = congeDe(jours, conges); if (!g0) continue;
    const { c, pont } = g0, j0 = jours[0], sam = dow(j0) === 6 ? j0 : dow(j0) === 0 ? add(j0, -1) : null;
    vus.add(m.code);
    const d = sam || j0, k = c.du + '|' + d;
    // une ligne par week-end : un week-end de vacances n'a pas les mêmes matchs que le suivant
    const g = R.get(k) || { d, nom: c.m, pont, matchs: [] };
    g.matchs.push(m); R.set(k, g);
  }
  return [...R.values()].sort((a, b) => a.d.localeCompare(b.d));
}

/* ---------- Indisponibilités qui reviennent chaque année ---------- */
// saison pour laquelle demander : celle qui commence au prochain 1er août (en août et septembre, celle qui vient de commencer)
export const saisonADemander = today => { const mo = +today.slice(5, 7), y = +today.slice(0, 4); const a = mo >= 8 && mo <= 9 ? y : mo >= 10 ? y + 1 : y; return a + '-' + (a + 1); };
export function recurrentes(liste_, { indispos, archive, today }) {
  const cible = saisonADemander(today);
  const toutes = [...Object.values((archive && archive.saisons) || {}).flatMap(s => s.indispos || []), ...indispos];
  return { saison: cible, lignes: liste_.map(r => {
    const l = toutes.filter(i => r.re.test(i.m || '')).map(i => i.d).sort();
    return { nom: r.nom, quand: r.quand, notee: l.some(d => saisonDe(d) === cible), dernier: l.filter(d => saisonDe(d) < cible).pop() || null };
  }) };
}
export function mailRecurrentes(R) {
  const l = R.lignes.filter(x => !x.notee);
  return `Objet : ASA Handball - Indisponibilités du Palais des Sports, saison ${R.saison}\n\nBonjour,\n\nPour préparer les calendriers de la saison ${R.saison}, pourriez-vous nous indiquer les dates auxquelles le Palais des Sports sera indisponible, en particulier pour :\n\n${l.map(x => `• ${x.nom} (${x.quand}${x.dernier ? ' ; dernière date connue : ' + fds(x.dernier) + '/' + x.dernier.slice(0, 4) : ''})`).join('\n')}\n\nCes dates nous permettent de les signaler aux instances avant la sortie des calendriers.\n\nCordialement\nASA MAISONS-ALFORT HANDBALL`;
}

/* ---------- Prochain week-end de match ---------- */
export function prochainWeekend(UP, today) {
  const futurs = UP.filter(m => m.dated && m.le >= today).map(m => wkOf(m.le)).sort();
  if (!futurs.length) return null;
  const wk = futurs[0], L = UP.filter(m => (m.dated ? m.le >= today && wkOf(m.le) === wk : m.wk === wk));
  return { wk, dom: L.filter(m => m.dated && m.home).sort((a, b) => a.le.localeCompare(b.le) || a.t - b.t), ext: L.filter(m => m.dated && !m.home).length, sans: L.filter(m => !m.dated).length };
}

/* ---------- cadre de l'admin : pastilles et phrases d'état (affichage dans cadre.js) ---------- */
// Matchs de la prochaine date limite de saisie : ce que comptent la pastille « À conclure » et les phrases d'état
export function prochaineLimite(todo, lim, dec) {
  if (!todo.length) return null;
  const L = todo.map(m => [limiteSaisie(m, lim).d, m]), d = L.map(x => x[0]).sort()[0], M = L.filter(x => x[0] === d).map(x => x[1]);
  return { d, n: M.length, dec: M.filter(m => dec.some(x => x.code === m.code)).length };
}
// « aujourd'hui à 15:48 », « hier à 15:48 », « le 23 déc. à 15:48 »
// heure d'un import, à l'heure de l'appareil
export const moment = at => { const d = new Date(at); return { j: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), le: d.getDate() + ' ' + MOIS[d.getMonth()], h: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; };
export function quandImport(at, jour = today()) {
  const m = moment(at);
  return (m.j === jour ? 'aujourd\'hui' : m.j === add(jour, -1) ? 'hier' : 'le ' + m.le) + ' à ' + m.h;
}

/* ---------- « Fait » : une ligne que le site ne peut pas constater, retirée à la main ----------
   { k : la ligne, sig : l'échéance visée, le : jour du clic }. La ligne revient dès que l'échéance change. */
export const estFait = (faits, k, sig) => !!sig && faits.some(f => f.k === k && f.sig === sig);
export const noterFait = (faits, k, sig, today) => [...faits.filter(f => f.k !== k), { k, sig, le: today }];

/* ---------- Dates des matchs programmés par un autre club (R1) ----------
   changements : data/ffhb.json (`suivreDates`). Une ligne par date fixée, déplacée ou retirée, avec les matchs à conclure
   le même week-end pour les équipes liées par une contrainte d'entraîneur (les U13A pour la R1). */
export function datesAutresClubs(changements, UP, todo, today) {
  return (changements || []).filter(c => !c.le || c.le >= today).flatMap(c => {
    const m = UP.find(x => x.code === c.code); if (!m) return [];
    const liees = CONTRAINTES.filter(k => k.type === 'eviter' && k.avec === m.team).map(k => k.team), wk = c.le ? wkOf(c.le) : m.wk;
    return [{ c, m, equipe: nomCourt(m.team, { seniors: false }), titre: nomCourt(m.team, { seniors: false }) + (!c.le ? ' : date retirée' : (c.avantLe ? ' déplacée au ' : ' fixée le ') + fd(c.le) + (c.h ? ' à ' + c.h : '')),
      lies: todo.filter(x => liees.includes(x.team) && x.wk === wk) }];
  });
}
