import { SITE, JOURS_CHANGEMENTS, enrich, diff, changementsRecents, nomCourt, nice, D, hm } from '../model.js';
// Messages aux coachs (un par coach) : textes et calculs, sans accès à la page (testés dans tests/messages.test.mjs).
// Aucun numéro de téléphone : le lien WhatsApp ouvre le message déjà écrit, le destinataire se choisit dans WhatsApp.

export const lienWa = texte => 'https://wa.me/?text=' + encodeURIComponent(texte);
const court = team => nomCourt(team, { seniors: false });
const jeunes = team => /^U/.test(court(team));
// « samedi 6 mars », « dimanche 1er mars »
export const dateLongue = s => D(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/ 1 /, ' 1er ');
export const jourMois = s => dateLongue(s).replace(/^\S+ /, '');
// « Florent F. » -> « Florent »
const prenom = n => n.replace(/ \S\.$/, '');
export const prenoms = noms => noms.map(prenom).join(' et ');

// Un destinataire par coach : toutes ses équipes ensemble ; deux coachs d'une même équipe reçoivent le même message
export function destinatairesCoachs(ENT) {
  const R = new Map();
  for (const e of (ENT && ENT.equipes) || []) {
    if (!e.team || !(e.coachs || []).length) continue;
    const id = e.coachs.join(' et ');
    if (!R.has(id)) R.set(id, { id, noms: e.coachs, teams: [] });
    R.get(id).teams.push(e.team);
  }
  return [...R.values()];
}
export const coachsDe = (ENT, team) => ((((ENT && ENT.equipes) || []).find(e => e.team === team)) || {}).coachs || [];

/* ---------- Nouveautés d'un coach depuis son dernier message ----------
   État envoyé (settings.json, clé `coachs`) : { eq: { équipe: { le, up: { code: [date, heure] }, past: [codes] } } }, sans nom de personne.
   L'ancien format ({ le, up, past }, un seul envoi pour tous) sert de point de départ aux équipes jamais marquées. */
export const etatEnvoye = (envois, team) => (envois && envois.eq && envois.eq[team]) || (envois && envois.up ? envois : null);
const deLEquipe = (l, team) => l.filter(m => m.code && enrich(m).team === team);
export function marquerEnvoye(envois, teams, W, today) {
  const eq = { ...(envois && envois.eq) };
  for (const t of teams) eq[t] = { le: today, up: Object.fromEntries(deLEquipe(W.up, t).map(m => [m.code, [m.le || '', m.h || '']])), past: deLEquipe(W.past, t).map(m => m.code) };
  return { ...envois, eq };
}
// Sans envoi enregistré : les changements des imports récents. Un match déjà passé n'est jamais annoncé.
export function nouveautes(teams, envois, W, CH, today) {
  const items = [], results = [];
  for (const t of teams) {
    const E = etatEnvoye(envois, t);
    const d = E ? diff(Object.entries(E.up).map(([code, [le, h]]) => ({ code, le, h })), deLEquipe(W.up, t), E.past.map(code => ({ code })), deLEquipe(W.past, t))
      : { items: changementsRecents(CH, [t], today, JOURS_CHANGEMENTS), results: ((CH && CH.results) || []).filter(r => r.team === t) };
    items.push(...d.items.filter(c => !(c.le && c.le < today))); results.push(...d.results);
  }
  return { items, results };
}
export const REGLAGES = { dates: true, nouveaux: true, resultats: false };
export function texteCoach(C, N, R = REGLAGES) {
  const ligne = x => `• ${court(x.team)} ${x.home ? 'contre' : 'à'} ${x.opp} : ${x.txt.replace(/ · ([^(]+?)(?= \(|$)/, (m0, s) => ' · ' + nice(s))}`;
  const bloc = (titre, l) => l.length ? `\n\n*${titre}*\n` + l.map(ligne).join('\n') : '';
  const g = ty => N.items.filter(x => x.ty === ty);
  const corps = (R.dates ? bloc('Dates fixées', g('conclu')) + bloc('Changements', g('modif')) : '') + (R.nouveaux ? bloc('Nouveaux matchs', g('nouveau')) : '') + (R.resultats ? bloc('Résultats', N.results) : '');
  if (!corps) return '';
  return `Bonjour ${prenoms(C.noms)}, voici du nouveau sur le calendrier :` + corps + '\n\n' + C.teams.map(t => `Calendrier ${court(t)} : ${SITE}#${encodeURIComponent(court(t))}`).join('\n');
}
// Nouveautés que les réglages cachent : à signaler, car « Marquer comme envoyé » les compterait comme annoncées
export const masquees = (N, R) => N.items.filter(x => !(x.ty === 'nouveau' ? R.nouveaux : R.dates)).length + (R.resultats ? 0 : N.results.length);

/* ---------- Question au coach avant de conclure : un ou deux créneaux possibles ---------- */
export function questionCoach(m, noms, creneaux, limite, today) {
  if (!creneaux.length) return '';
  const e = court(m.team), l = creneaux.map(c => `${dateLongue(c.d)} à ${hm(c.t)}`);
  return `Bonjour${noms.length ? ' ' + prenoms(noms) : ''}, ${jeunes(m.team) ? `les ${e} reçoivent` : `la ${e} reçoit`} ${m.opp} au Palais des Sports. `
    + (l.length > 1 ? `Tu préfères quoi ?\n${l.map((x, i) => `*${i + 1}.* ${x}`).join('\n')}\n` : `${l[0][0].toUpperCase() + l[0].slice(1)}, ça te va ?\n`)
    + (limite < today ? 'À conclure au plus vite.' : `À conclure avant le ${jourMois(limite)}.`) + ' Merci !';
}
