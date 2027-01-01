import { esc, add, maj, nomCourt, nomLong, limiteSaisie, fd, fds, hm, DEM_TY, DEM_ST, CONGES } from '../model.js';
import { $, TODAY, S, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';
import { ligneMatch, ligne, signal, rond, section, bloc, vide, repli, ficheHtml } from './socle.js';
import { duo } from './duo.js';
import { nb } from './changements.js';
import { jourMois } from './messages.js';
import { inversion, mailInversion, mailInversionHtml } from './inversion.js';
import { conclure, ligneGesthand, competition, decide, delai, creneauDe, coach, copierLignes } from './conclure.js';

/* ---------- À conclure : « Maintenant » (première date limite de saisie), puis les échéances suivantes repliées ---------- */
const ecran = duo('cc', 'Match');
const ALT = {}; // code -> autre créneau choisi dans la fiche, pas enregistré : « Décidé » ou « Copier » le prennent
const propose = m => creneauDe(S.AN.sug[m.code]);
const creneau = m => decide(m) || ALT[m.code] || propose(m);
function sigDe(m) {
  const s = S.AN.sug[m.code];
  if (decide(m)) return rond('fait', 'Décidé');
  if (!s) return rond('urgent', 'Aucun créneau libre');
  if (s.inc.length) return rond('verif', 'En attente de la ' + s.inc.map(t => nomCourt(t, { seniors: false })).join(' et de la '));
  return s.sv ? rond('verif', coach(m, s) ? 'Coach à consulter' : 'À vérifier') : '';
}
const { fiche } = conclure(ecran, 'cc', {
  vue: m => ({ an: S.AN, cr: creneau(m), prop: propose(m), alt: !decide(m) && ALT[m.code], dc: decide(m) }),
  choisir(c, le, h) { const p = S.AN.sug[c]; if (p && p.d === le && hm(p.t) === h) delete ALT[c]; else ALT[c] = { le, h }; aConclure(); },
  suivant, note(c) { delete ALT[c]; }
});
function aConclure() {
  const { todo, wait } = S.AN.A, F = new Map(), G = new Map();
  for (const m of todo) { const { d, estimee } = limiteSaisie(m, S.LIM), g = G.get(d) || { d, L: [], estimee: false }; g.L.push(m); g.estimee ||= estimee; G.set(d, g); }
  const groupes = [...G.values()].sort((a, b) => a.d.localeCompare(b.d));
  const l = m => { F.set(m.code, () => fiche(m)); return ligneMatch(m, { creneau: creneau(m), sig: sigDe(m), attr: `data-k="${esc(m.code)}"` }); };
  const p = groupes[0], lignes = p ? p.L.filter(creneau).map(m => ligneGesthand(m, creneau(m))) : [];
  let html = section('Maintenant', p ? bloc(p.L.map(l).join('')) : vide('Rien à conclure.', true), copierLignes(lignes));
  let tard = groupes.slice(1).map(g => repli('Avant le ' + jourMois(g.d), [nb(g.L.length, 'match'), Date.parse(g.d) - Date.parse(TODAY) <= 7 * 864e5 ? delai(g.d) : '', g.estimee ? 'estimé' : ''].filter(Boolean).join(' · '), g.L.map(l).join(''))).join('');
  if (wait.length) tard += repli('En attente de l\'adversaire', nb(wait.length, 'déplacement'), wait.map(m => { F.set(m.code, () => ficheHtml({ m, limite: 'C\'est au club qui reçoit de conclure.', pied: competition(m) })); return ligneMatch(m, { attr: `data-k="${esc(m.code)}"` }); }).join(''));
  if (tard) html += section('Plus tard', bloc(tard));
  ecran.montrer(html, F, todo.length ? todo.find(m => limiteSaisie(m, S.LIM).d === p.d).code : F.keys().next().value);
}
// Après « Décidé » : le match suivant qui n'est pas encore décidé, dans l'ordre de la liste
function suivant(c) {
  const L = [...S.AN.A.todo].sort((a, b) => limiteSaisie(a, S.LIM).d.localeCompare(limiteSaisie(b, S.LIM).d)), i = L.findIndex(m => m.code === c);
  const m = L.slice(i + 1).concat(L.slice(0, i)).find(m => !decide(m));
  return m ? m.code : null;
}
/* ---------- Conflits : la liste (« Maintenant », puis les résolus) et la fiche ---------- */
const CT = { coach: 'Contrainte d\'entraîneur', clash: 'Chevauchement au Palais', ind: 'Palais indisponible', jui: 'Juilliottes sans créneau prêté', rule: 'Horaire hors règlement', plage: 'Hors des plages du Palais' };
const COURT = { coach: 'Entraîneur', clash: 'Chevauchement', ind: 'Palais indisponible', jui: 'Sans créneau prêté', rule: 'Horaire hors règlement', plage: 'Hors des plages' };
const conf = duo('co', 'Conflit');
let RESOUT = null; // conflit en train d'être déclaré résolu (commentaire facultatif)
const phrase = t => maj(t) + (/[.!?]$/.test(t) ? '' : '.');
// « Inversion possible ? » : réponse affichée avant d'écrire au club adverse, avec le mail quand le Palais est libre à la date retour
function avisInversion(m) {
  const x = inversion(m, { UP: S.UP, AN: S.AN, conges: CONGES, today: TODAY });
  if (!x) return null;
  const dire = (niveau, titre, detail) => `<p class="a-fe">${signal(niveau, titre)}</p><p class="a-gris">${esc(detail)}</p>`;
  if (!x.retour) return { avis: dire('urgent', 'Inversion impossible', 'Aucun match à venir chez ce club dans la poule : reste le report.') };
  const r = x.retour, quandR = r.dated ? 'le ' + fd(r.le) : 'la semaine ' + r.wk.slice(5);
  if (!x.creneau) return { avis: dire('urgent', 'Inversion impossible', `Match chez eux ${quandR} : aucun créneau libre au Palais ce week-end-là. Reste le report.`) };
  const sv = [...x.creneau.sv, x.conge].filter(Boolean);
  return { avis: dire(sv.length ? 'verif' : 'info', sv.length ? 'Inversion possible, à vérifier' : 'Inversion possible', `Match chez eux ${quandR} : Palais libre ${fd(x.creneau.d)} à ${hm(x.creneau.t)}.${sv.length ? ' ' + phrase(sv.join(' ; ')) : ''}`), mail: mailInversion(m, x.creneau) };
}
function ficheConflit(c) {
  const m = c.m, pied = competition(m);
  if (RESOUT === c.k) return ficheHtml({ m, pied, corps: '<div class="a-saisie"><label>Commentaire (facultatif)<input class="a-com" type="text" maxlength="200"></label></div>', paire: true,
    boutons: [{ t: 'Valider', attr: `data-resok="${esc(c.k)}"` }, { t: 'Annuler', attr: 'data-resno="1"' }] });
  const d = c.ty === 'ind' && demDe(m.code), resolu = { t: 'Résolu', attr: `data-res="${esc(c.k)}"` };
  const inv = c.ty === 'ind' ? avisInversion(m) : null;
  const boutons = c.ty !== 'ind' ? [resolu] : [d ? { t: 'Voir la démarche en cours', href: '#demarches', attr: `data-aller="d:${esc(d.id)}"` } : { t: 'Créer une démarche', attr: `data-suivre="${esc(m.code)}"` }, ...(inv?.mail ? [{ t: 'Copier le mail d\'inversion', attr: `data-copy="${esc(inv.mail)}"` }] : []), { t: 'Trouver une date', attr: `data-rep="${esc(m.code)}"` }, resolu];
  const conseil = c.ty === 'ind' && !d && m.le < add(TODAY, 30) ? '<p class="a-gris">À moins d\'un mois : demander les Juilliottes à la mairie. Sinon, inversion ou report avec l\'adversaire, COC en copie.</p>' : '';
  return ficheHtml({ m, pied, boutons, corps: `<p class="a-rge">${esc(c.extra)}</p>${d ? `<p class="a-gris">Démarche en cours : ${esc(DEM_TY[d.ty] || d.ty)}, ${esc((DEM_ST[d.st] || '').toLowerCase())}.</p>` : conseil}${inv ? inv.avis : ''}`,
    apres: inv?.mail ? mailInversionHtml(m, inv.mail) : '' });
}
// Conflit résolu : la clé garde le code, la date et l'heure qu'avait le match
const ligneResolue = (r, F) => {
  const [, code, le, t] = r.k.split('|'), m = S.UP.find(x => x.code === code), cr = le ? { le, h: hm(+t) } : null, attr = `data-k="${esc('r:' + r.k)}"`;
  const quandR = r.at ? signal('info', 'le ' + jourMois(r.at)) : '', corps = r.c ? `<p class="a-gris">${esc(r.c)}</p>` : '';
  const texte = `${CT[r.ty] || 'Conflit'}${r.at ? ', résolu le ' + fd(r.at) : ''}.`, boutons = [{ t: 'Rouvrir', attr: `data-reopen="${esc(r.k)}"` }];
  F.set('r:' + r.k, () => ficheHtml(m ? { m, creneau: cr, texte, corps, boutons, principal: false, pied: competition(m) } : { titre: r.desc, texte, corps, boutons, principal: false }));
  return m ? ligneMatch(m, { creneau: cr, sig: quandR, attr }) : ligne({ texte: r.desc, sig: quandR, attr });
};
function conflits() {
  const L = Object.values(conflitsOuverts()).flat(), F = new Map();
  const now = L.map(c => { F.set(c.k, () => ficheConflit(c)); return ligneMatch(c.m, { sig: signal('urgent', COURT[c.ty]), attr: `data-k="${esc(c.k)}"` }); }).join('');
  let html = section('Maintenant', L.length ? bloc(now) : vide('Rien à régler : salles, horaires et entraîneurs sont bons.', true));
  if (S.RES.length) {
    const vus = [...S.RES].sort((x, y) => (y.at || '').localeCompare(x.at || '')).map(r => ligneResolue(r, F)).join('');
    html += L.length ? `<section class="a-sec">${bloc(repli('Résolus', String(S.RES.length), vus))}</section>` : section('Résolus', bloc(vus));
  }
  conf.montrer(html, F, L.length ? L[0].k : F.keys().next().value);
}
export function alertes() { aConclure(); conflits(); }
// Conflits ouverts (hors ceux déclarés résolus). La clé change si le match change de date ou d'heure : un nouveau conflit réapparaît alors.
export const conflitsN = C => Object.values(C).reduce((n, l) => n + l.length, 0);
export function conflitsOuverts() {
  const A = S.AN.A, who = m => `${nomLong(m.team)} ${m.home ? 'contre' : 'à'} ${m.opp} · ${fds(m.le)} ${hm(m.t)}`, k = (ty, m, ...x) => [ty, m.code, m.le, m.t, ...x].join('|');
  const mk = (ty, m, extra, x = '', more = '') => ({ ty, m, extra, k: k(ty, m, x), desc: who(m) + more });
  const C = {
    coach: A.coach.map(([m, why]) => mk('coach', m, phrase(why), why)),
    clash: A.clash.map(([a, b]) => mk('clash', a, `Chevauche ${nomCourt(b.team)} à ${hm(b.t)} au Palais.`, b.code + '|' + b.t, ' / ' + nomLong(b.team) + ' ' + hm(b.t))),
    ind: A.ind.map(m => { const motif = (S.IND.find(i => i.d === m.le) || {}).m; return mk('ind', m, 'Palais des Sports indisponible ce jour-là' + (motif ? ' : ' + phrase(motif) : '.')); }),
    jui: sansPret().map(m => { const p = pretOf(m.le); return mk('jui', m, p ? `Hors du créneau prêté aux Juilliottes : de ${p.de}${p.a ? ' à ' + p.a : ''}.` : 'Aucun créneau prêté aux Juilliottes ce jour-là.'); }),
    rule: A.rule.map(m => mk('rule', m, 'Heure de début hors règlement.')),
    plage: A.plage.map(m => mk('plage', m, `Fin à ${hm(m.t + m.dur)}, hors des plages du Palais des Sports.`))
  };
  for (const t in C) C[t] = C[t].filter(c => !S.RES.some(r => r.k === c.k));
  return C;
}
const saveRes = (res, what) => saveSettings({ RES: res }, 'Conflits : ' + what, 'Enregistré. Le site sera à jour d\'ici une à deux minutes.');
// autre ligne touchée : la saisie en cours est abandonnée (avant que duo.js affiche la fiche)
document.addEventListener('click', e => { if (e.target.closest('#coL [data-k]')) RESOUT = null; }, true);
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-res],[data-resok],[data-resno],[data-reopen]'); if (!t) return;
  if (t.dataset.res) { RESOUT = t.dataset.res; conf.rafraichir(); $('#coF .a-com')?.focus(); }
  else if (t.dataset.resno) { RESOUT = null; conf.rafraichir(); }
  else if (t.dataset.resok) {
    const k = t.dataset.resok, c = Object.values(conflitsOuverts()).flat().find(x => x.k === k); if (!c) return;
    const com = t.closest('.a-fiche').querySelector('.a-com').value.trim();
    RESOUT = null;
    if (!await saveRes(S.RES.filter(r => r.k !== k).concat([{ k, ty: c.ty, desc: c.desc, at: TODAY, c: com }]), 'conflit résolu')) RESOUT = k;
  } else saveRes(S.RES.filter(r => r.k !== t.dataset.reopen), 'conflit rouvert');
});
