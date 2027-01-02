// Conclure un match : même fiche et mêmes actions dans « À conclure » et « Planification ».
// Créneau décidé, avant sa saisie dans Gesthand : noté dans settings.json, contrôlé à l'import suivant (assets/admin/importer.js).
// « Décidé » demande confirmation, puis enregistre le créneau affiché ; « Changer l'horaire » (ou « Décidé » sans créneau) ouvre la saisie de la date et de l'heure.
import { aContacter, esc, limiteSaisie, fd, hm, mins, maj, deEquipe, nomCourt } from '../model.js';
import { pouleTxt } from '../ui.js';
import { $, TODAY, S, bloque, saveSettings } from './core.js';
import { signal, rond, ficheHtml } from './socle.js';
import { questionCoach, coachsDe, lienWa, jourMois } from './messages.js';

export const ligneGesthand = (m, cr) => `${m.code} ; ${cr.le.split('-').reverse().join('/')} ; ${cr.h} ; Palais des Sports`;
export const competition = m => [[m.kind, m.poule && pouleTxt(m.poule)].filter(Boolean).join(' '), m.code].filter(Boolean).join(' · ');
export const decide = m => S.DEC.find(x => x.code === m.code);
export const delai = d => { const j = Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5); return j < 0 ? 'dépassée' : j ? 'J-' + j : 'aujourd\'hui'; };
export const creneauDe = s => s ? { le: s.d, h: hm(s.t) } : null;
const court = c => maj(fd(c.le).split(' ')[0]) + ' ' + c.h;
const pareil = (a, b) => !!a && !!b && a.le === b.le && a.h === b.h;
// coach à consulter : seulement si le créneau s (analyse) est à surveiller, ou s'il n'y en a pas
export const coach = (m, s) => !s || s.sv ? aContacter(m) : '';
// rond d'un créneau proposé, le même dans À conclure et Planification : match de l'autre équipe de l'entraîneur pas encore fixé (R1…), sinon coach à consulter ou à vérifier
export const rondCreneau = (m, s) => s.inc.length ? rond('verif', 'En attente de la ' + s.inc.map(t => nomCourt(t, { seniors: false })).join(' et de la '))
  : s.sv ? rond('verif', coach(m, s) ? 'Coach à consulter' : 'À vérifier') : '';
// boutons « Copier les N lignes » en tête de liste
export const copierLignes = l => l.length ? `<button class="btn" type="button" data-copy="${esc(l.join('\n'))}">Copier ${l.length > 1 ? 'les ' + l.length + ' lignes' : 'la ligne'}</button>` : '';

/* ecran : duo() de l'onglet ; nom : son préfixe (ccF, plF).
   vue(m) : { an, cr, prop, alt, dc, essai } = analyse utilisée, créneau affiché, proposition du site, créneau choisi à la place (ou null), décision en vigueur, vrai si alt est un essai de Planification
   choisir(code, le, h) : un « autre créneau » est touché. suivant(code) : match à montrer après « Décidé ». note(code) : appelé après l'enregistrement. */
export function conclure(ecran, nom, { vue, choisir, suivant, note = () => { } }) {
  let SAISIE = null, CONFIRME = null; // code du match dont la date est en cours de saisie, ou dont « Décidé » attend sa confirmation
  function fiche(m) {
    const { an, cr, prop, alt, dc, essai = false } = vue(m), s = an.sug[m.code], { d, estimee } = limiteSaisie(m, S.LIM);
    const limite = (dc ? 'À saisir avant le ' : 'À conclure avant le ') + jourMois(d) + ' · ' + delai(d) + (estimee ? ' · date estimée' : ''), pied = competition(m);
    const data = `data-dec="${esc(m.code)}" data-le="${cr ? esc(cr.le) : ''}" data-h="${cr ? esc(cr.h) : ''}"`;
    if (SAISIE === m.code) return ficheHtml({ m, creneau: cr, limite, pied, corps: `<div class="a-saisie"><label>Date<input class="rcom rcd" type="date" value="${cr ? esc(cr.le) : ''}"></label><label>Heure<input class="rcom rch" type="time" step="900" value="${cr ? esc(cr.h) : ''}"></label></div>`,
      boutons: [{ t: 'Valider', attr: `data-decok="${esc(m.code)}"` }, { t: 'Annuler', attr: 'data-decx="1"' }], paire: true });
    if (CONFIRME === m.code && cr && !dc) return ficheHtml({ m, creneau: cr, limite, pied, texte: 'Noter ce créneau comme décidé ?',
      boutons: [{ t: 'Confirmer', attr: `data-decconf="${esc(m.code)}" data-le="${esc(cr.le)}" data-h="${esc(cr.h)}"` }, { t: 'Annuler', attr: 'data-decx="1"' }], paire: true });
    const q = dc ? '' : questionCoach(m, coachsDe(S.ENT, m.team), an.choix(m, S.DEC), d, TODAY);
    const copier = cr && { t: 'Copier', attr: `data-copy="${esc(ligneGesthand(m, cr))}"` };
    const wa = q && { t: 'Demander au coach', href: lienWa(q), attr: `target="_blank" rel="noopener" title="${esc(q)}"` };
    const trouver = { t: 'Trouver une date', attr: `data-rep="${esc(m.code)}"` }, bDec = { t: 'Décidé', attr: data }, stop = { t: 'Annuler l\'essai', attr: `data-plno="${esc(m.code)}"` };
    const pl = nom === 'pl', v = alt || pl && dc ? an.verifier(m, cr.le, mins(cr.h)) : null, non = v && pl ? v.non : [];
    // autres créneaux : dans À conclure, seulement quand la proposition est à surveiller ; toujours dans Planification
    const L = pl || !s || s.sv ? an.autres(m).map(c => ({ ...creneauDe(c), sv: c.sv })) : [];
    const autres = (alt && prop && !L.some(c => pareil(c, prop)) ? [prop] : []).concat(L).filter(c => !pareil(c, cr))
      .map(c => ({ t: court(c), attr: `data-alt="${esc(m.code)}" data-le="${esc(c.le)}" data-h="${esc(c.h)}"${c.sv && c.sv.length ? ` title="${esc('À vérifier : ' + c.sv.join(' ; '))}"` : ''}` }));
    if (dc) return ficheHtml({ m, creneau: cr, limite, pied, etat: signal(non.length ? 'urgent' : 'fait', non.length ? 'Créneau décidé, mais plus possible' : 'Créneau décidé, à saisir dans Gesthand. Le prochain import vérifiera.'), points: v ? [...non, ...v.sv] : [],
      boutons: [copier, { t: 'Changer l\'horaire', attr: data }, { t: 'Oublier', attr: `data-decno="${esc(m.code)}"` }, ...(non.length ? [trouver] : [])], autres: pl ? autres : [] });
    const aDire = coach(m, s), points = (v ? [...non, ...v.sv, essai && aDire] : s && s.sv ? [s.note, aDire] : !s ? ['aucun créneau libre ce week-end-là', aDire] : []).filter(Boolean);
    const avant = essai ? `<b>Horaire à l'essai</b>, rien n'est enregistré.${prop && !pareil(prop, cr) ? ' Avant : ' + esc(prop.le === cr.le ? prop.h : fd(prop.le) + ' à ' + prop.h) + '.' : ''}` : '';
    const boutons = !cr ? [trouver, bDec, wa] : non.length ? [stop, bDec, copier, trouver] : essai ? (aDire && wa ? [wa, copier, bDec, stop] : [bDec, copier, wa, stop]) : aDire && wa && !alt ? [wa, copier, bDec] : [bDec, copier, wa];
    return ficheHtml({ m, creneau: cr, limite, pied, etat: (non.length ? signal('urgent', 'Horaire impossible') + '<br>' : '') + avant, points, texte: !v && s && !s.sv && s.note ? maj(s.note) + '.' : '', boutons: boutons.filter(Boolean), autres });
  }
  async function noter(c, le, h) {
    const m = S.UP.find(x => x.code === c), apres = suivant(c);
    if (!await saveSettings({ DEC: S.DEC.filter(d => d.code !== c).concat([{ code: c, le, h, at: TODAY }]) }, 'Créneau décidé', 'Créneau ' + (m ? deEquipe(nomCourt(m.team, { seniors: false })) + ' ' : '') + 'enregistré.')) return;
    SAISIE = CONFIRME = null; note(c);
    if (apres) ecran.choisir(apres); else ecran.rafraichir();
  }
  const F = '#' + nom + 'F ';
  document.addEventListener('click', e => {
    const t = e.target.closest(['dec', 'decconf', 'decok', 'decno', 'decx', 'alt'].map(a => F + '[data-' + a + ']').join() + `,#${nom}L [data-k]`); if (!t) return;
    const x = t.dataset;
    if (x.k) { if (CONFIRME || SAISIE) { CONFIRME = SAISIE = null; ecran.rafraichir(); } } // autre ligne touchée : la demande en cours est abandonnée
    else if (x.decconf) noter(x.decconf, x.le, x.h);
    else if (x.alt) choisir(x.alt, x.le, x.h);
    else if (x.dec) { if (x.le && x.h && !vue(S.UP.find(m => m.code === x.dec)).dc) { CONFIRME = x.dec; ecran.rafraichir(); $(F + '.btn')?.focus(); } else { SAISIE = x.dec; ecran.rafraichir(); $(F + 'input')?.focus(); } }
    else if (x.decx) { SAISIE = CONFIRME = null; ecran.rafraichir(); }
    else if (x.decok) {
      const [le, h] = [...t.closest('.a-fiche').querySelectorAll('input')].map(i => i.value);
      if (!le || !h) { bloque('Il manque la date ou l\'heure.', 'Indique les deux, puis valide.', { orange: true }); return; }
      noter(x.decok, le, h);
    } else saveSettings({ DEC: S.DEC.filter(d => d.code !== x.decno) }, 'Créneau décidé retiré', 'Créneau retiré du contrôle.');
  });
  return { fiche, abandonner() { SAISIE = CONFIRME = null; } };
}
