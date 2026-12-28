// Studio d'affiches (affiches.html, page non référencée) : ce qui figure sur chaque affiche. Calculs seulement, sans accès à la page ;
// le dessin est dans affiches-dessin.js, la page dans affiches-page.js. N'est pas réexporté par model.js : le site public n'en a pas besoin.
import { SITE, LIEU, EQUIPES_ENTENTE, MAILLOTS, D, hm, wkOf, monOf, add, maj, JOURS_L, JOURS_C, nomCourt, rue, ville, MOIS, MOIS_L, notStarted, weekendsJoues, resultatsWeekend, deEquipe, sortTeams, slug } from './model.js';

// Taille des images, en pixels. `sur` : marges à laisser libres en haut et en bas (Instagram pose ses boutons sur les stories)
export const FORMATS = {
  '4:5': { w: 1080, h: 1350, nom: 'publication' },
  story: { w: 1080, h: 1920, nom: 'story', sur: 230 },
  a4: { w: 2480, h: 3508, nom: 'A4' }
};
export const MODELES = { match: 'Un match', weekend: 'Tout le week-end', resultats: 'Résultats', prochains: 'Prochains matchs' };
const RESU = { v: ['Victoire', '#0f7a4a', '#ffffff'], n: ['Nul', '#c9d1da', '#10223a'], d: ['Défaite', '#eef0f3', '#5a6b80'] };
const jour = d => D(d).getUTCDate() === 1 ? '1er' : String(D(d).getUTCDate()), mois = d => MOIS_L[D(d).getUTCMonth()];
export const dateLongue = d => [maj(JOURS_L[D(d).getUTCDay()]), jour(d) + ' ' + mois(d)];
export function weekendLong(wk) {
  const a = add(monOf(wk), 5), b = add(a, 1);
  return mois(a) === mois(b) ? `${jour(a)}-${jour(b)} ${mois(b)}` : `${jour(a)} ${mois(a)} - ${jour(b)} ${mois(b)}`;
}
const quand = m => m.le + hm(m.t), tri = (a, b) => quand(a).localeCompare(quand(b)) || a.team.localeCompare(b.team);
const unique = l => [...new Map(l.map(m => [m.code, m])).values()];
// La N2 et la R1 jouent en entente avec la Stella Saint-Maur : nom complet sur l'affiche d'un match, forme courte dans les listes
const entente = team => EQUIPES_ENTENTE.includes(team), ENTENTE = 'Entente Maisons-Alfort Saint-Maur', ENT = 'Ent. Maisons-Alfort Stella';
// Couleurs du maillot porté : celui de l'entente pour la N2 et la R1, celui du club pour les autres équipes et les affiches de tout le club
const maillot = team => entente(team) ? MAILLOTS.entente : MAILLOTS.club, puce = team => [maillot(team)[1], '#ffffff'];
const contre = m => (m.home ? 'contre ' : 'à ') + m.opp;
export function competition(m) {
  if (/coupe/i.test(m.comp)) return /france/i.test(m.comp) ? 'Coupe de France' : /val.de.marne/i.test(m.comp) ? 'Coupe du Val-de-Marne' : 'Coupe';
  if (m.k === 'N2') return 'Nationale 2';
  const d = (m.comp + ' ' + (m.poule || '')).match(/(departemental|regionale?)e?\s*(\d)/i);
  return d ? (/^d/i.test(d[1]) ? 'Départementale ' : 'Régionale ') + d[2] : m.kind;
}
// Nom de la salle et adresse ; null si la salle n'est pas connue
export function lieuAffiche(m) {
  if (!m.pds && !m.salleN) return null;
  const nom = m.pds ? 'Palais des Sports' : /juilliott/i.test(m.salle) ? 'Gymnase des Juilliottes' : /^municipal$/i.test(m.salleN) ? 'Gymnase municipal' : maj(m.salleN);
  return [nom, [rue(m.adr).replace(/ ,/g, ','), ville(m.ville)].filter(Boolean).join(', ')];
}

/* ---------- ce qu'on peut choisir ---------- */
// Un match sans date ni horaire n'est jamais proposé : une affiche ne doit pas annoncer un horaire provisoire
export const matchsAffichables = (up, TODAY, now) => up.filter(m => m.dated && notStarted(m, TODAY, now)).sort(tri);
const duWeekend = (wk, up, past) => unique([...past, ...up]).filter(m => m.dated && wkOf(m.le) === wk).sort(tri);
export const weekendsAffichables = (up, TODAY) => [...new Set(up.filter(m => m.dated && m.le >= TODAY).map(m => wkOf(m.le)))].sort();
export const equipesAffichables = (up, TODAY, now) => sortTeams(matchsAffichables(up, TODAY, now)).map(t => t.team);
export function choixDe(modele, { up, past, TODAY, now }) {
  if (modele === 'match') return matchsAffichables(up, TODAY, now).map(m => ({ v: m.code, t: `${JOURS_C[D(m.le).getUTCDay()]} ${jour(m.le)} ${mois(m.le)} · ${nomCourt(m.team)} ${contre(m)}` }));
  if (modele === 'weekend') return weekendsAffichables(up, TODAY).map(w => ({ v: w, t: weekendLong(w) }));
  if (modele === 'resultats') return weekendsJoues(past).reverse().map(w => ({ v: w, t: weekendLong(w) }));
  return equipesAffichables(up, TODAY, now).map(t => ({ v: t, t: nomCourt(t) }));
}

/* ---------- contenu d'une affiche ----------
   { modele, maillot [côté gauche, côté droit], sur (petit titre), titre [lignes], recoit et visite (un match : les deux clubs, celui qui reçoit en premier), ..., qr, qrTxt, fichier, alt, notes [remarques pour le panneau], tous [cases à cocher] } */
const accordS = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const lieuCouleurs = home => home ? [LIEU.dom.fond, LIEU.dom.encre] : [LIEU.ext.fond, LIEU.ext.encre];
export function contenu(modele, choix, { up, past, TODAY, now }, { lieu = 'dom', sans = new Set() } = {}) {
  if (modele === 'match') {
    const m = up.find(x => x.code === choix && x.dated); if (!m) return null;
    const L = lieuAffiche(m), titre = dateLongue(m.le), nous = entente(m.team) ? ENTENTE : 'Maisons-Alfort';
    const sur = m.k === 'N2' ? competition(m) : `${m.k === 'SEN' && !/coupe/i.test(m.comp) ? 'Seniors' : nomCourt(m.team)} · ${competition(m)}`;
    return { modele, maillot: maillot(m.team), sur, titre, heure: hm(m.t), home: m.home, lieuMot: m.home ? 'À domicile' : 'À l\'extérieur', lieuC: lieuCouleurs(m.home), nous, recoit: m.home ? nous : m.opp, visite: m.home ? m.opp : nous, lieu: L,
      qr: SITE + '#match=' + m.code, qrTxt: ['Toutes les infos', 'du match'], fichier: `affiche-${slug(nomCourt(m.team))}-${m.le}`,
      alt: `${sur}, ${titre.join(' ').toLowerCase()} à ${hm(m.t)}, ${m.home ? nous : m.opp} reçoit ${m.home ? m.opp : nous}${L ? ', ' + L[0] : ''}`, notes: L ? [] : ['La salle n\'est pas encore connue : elle ne figure pas sur l\'affiche.'], tous: [] };
  }
  const ligne = m => ({ code: m.code, team: nomCourt(m.team), puce: puce(m.team), adv: contre(m), home: m.home, lieuMot: m.home ? 'Domicile' : 'Extérieur', lieuC: lieuCouleurs(m.home), detail: entente(m.team) ? ENT : '' });
  const garder = l => l.filter(m => !sans.has(m.code));
  const fini = c => ({ ...c, modele, alt: [c.sur, c.titre.join(' '), ...c.groupes.flatMap(g => g.lignes.map(l => [g.titre, l.date, l.heure, l.team, l.adv, l.score].filter(Boolean).join(' ')))].join(', ') });
  const cases = (l, txt) => l.map(m => ({ code: m.code, t: txt(m), on: !sans.has(m.code) }));
  if (modele === 'weekend') {
    if (!weekendsAffichables(up, TODAY).includes(choix)) return null;
    const we = duWeekend(choix, up, past), l = lieu === 'dom' ? we.filter(m => m.home) : we, vus = garder(l);
    const flous = up.filter(m => !m.dated && m.wk === choix && (lieu !== 'dom' || m.home)).length;
    // une seule salle pour tous les matchs : elle est écrite une fois, sous le titre ; sinon elle est rappelée sur chaque ligne à domicile
    const dom = vus.filter(m => m.home), noms = new Set(dom.map(m => (lieuAffiche(m) || [''])[0])), seule = dom.length && noms.size === 1 && dom.length === vus.length ? lieuAffiche(dom[0]) : null;
    return fini({ maillot: MAILLOTS.club, sur: lieu === 'dom' ? 'Week-end à domicile' : 'Les matchs du week-end', titre: [weekendLong(choix)], sous: seule,
      groupes: [...new Set(vus.map(m => m.le))].map(d => ({ titre: dateLongue(d).join(' '), lignes: vus.filter(m => m.le === d).map(m => ({ ...ligne(m), heure: hm(m.t), detail: [ligne(m).detail, seule ? '' : m.home ? (lieuAffiche(m) || [''])[0] : ville(m.ville)].filter(Boolean).join(' · ') })) })),
      qr: SITE + '#week-end', qrTxt: ['Tous les matchs', 'du club'], fichier: `affiche-week-end-${add(monOf(choix), 5)}`,
      notes: flous ? [`${accordS(flous, 'match')} de ce week-end n'${flous > 1 ? 'ont' : 'a'} pas encore d'horaire : ${flous > 1 ? 'ils ne figurent' : 'il ne figure'} pas sur l'affiche.`] : [],
      tous: cases(l, m => `${JOURS_C[D(m.le).getUTCDay()]} ${hm(m.t)} · ${nomCourt(m.team)} ${contre(m)}`) });
  }
  if (modele === 'resultats') {
    const R = resultatsWeekend(choix, past, up, TODAY); if (!R.joues.length) return null;
    const vus = R.joues.filter(x => !sans.has(x.m.code)), n = k => vus.filter(x => x.r === k).length;
    return fini({ maillot: MAILLOTS.club, sur: 'Résultats du week-end', titre: [weekendLong(choix)],
      sous: vus.length ? [[n('v') && accordS(n('v'), 'victoire'), n('n') && accordS(n('n'), 'nul'), n('d') && accordS(n('d'), 'défaite')].filter(Boolean).join(' · ')] : null,
      groupes: [{ titre: '', lignes: vus.map(x => ({ ...ligne(x.m), score: `${x.a}-${x.b}`, res: RESU[x.r] })) }],
      qr: SITE + '#resultats', qrTxt: ['Tous les résultats', 'du club'], fichier: `resultats-${add(monOf(choix), 5)}`,
      notes: R.sans.length ? [`Score pas encore connu : ${R.sans.map(m => nomCourt(m.team)).join(', ')}.`] : [],
      tous: cases(R.joues.map(x => x.m), m => { const x = R.joues.find(y => y.m === m); return `${nomCourt(m.team)} ${contre(m)} · ${x.a}-${x.b}`; }) });
  }
  const l = matchsAffichables(up, TODAY, now).filter(m => m.team === choix); if (!l.length) return null;
  const six = l.slice(0, 6), vus = garder(six), c = nomCourt(choix);
  const flous = up.filter(m => m.team === choix && !m.dated && m.wk && m.wk <= wkOf(six[six.length - 1].le) && add(monOf(m.wk), 6) >= TODAY).length;
  return fini({ maillot: maillot(choix), sur: 'Prochains matchs', titre: [c === 'N2' ? 'Nationale 2' : c], sous: entente(choix) ? [ENTENTE] : null,
    groupes: [{ titre: '', lignes: vus.map(m => ({ ...ligne(m), team: '', date: `${JOURS_C[D(m.le).getUTCDay()]} ${jour(m.le)} ${MOIS[D(m.le).getUTCMonth()]}`, heure: hm(m.t), detail: [(lieuAffiche(m) || [''])[0], m.home ? '' : ville(m.ville)].filter(Boolean).join(', ') })) }],
    qr: SITE + '#' + encodeURIComponent(nomCourt(choix, { seniors: false })), qrTxt: ['La page', deEquipe(nomCourt(choix, { seniors: false }))], fichier: `prochains-matchs-${slug(c)}`,
    notes: flous ? [`${accordS(flous, 'match')} sans horaire dans cette période : ${flous > 1 ? 'ils ne figurent' : 'il ne figure'} pas sur l'affiche.`] : [],
    tous: cases(six, m => `${JOURS_C[D(m.le).getUTCDay()]} ${jour(m.le)} ${mois(m.le)} · ${contre(m)}`) });
}

/* ---------- PDF d'une page A4 contenant l'affiche (une image JPEG) : assez simple pour se passer d'une bibliothèque ---------- */
export function pdfAffiche(jpeg, w, h) {
  const enc = new TextEncoder(), bouts = [], pos = []; let n = 0;
  const met = x => { const b = typeof x === 'string' ? enc.encode(x) : x; bouts.push(b); n += b.length; };
  const objet = (i, x) => { pos[i] = n; met(`${i} 0 obj\n`); for (const y of x) met(y); met('\nendobj\n'); };
  const dessin = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
  met('%PDF-1.4\n');
  objet(1, ['<</Type/Catalog/Pages 2 0 R>>']);
  objet(2, ['<</Type/Pages/Kids[3 0 R]/Count 1>>']);
  objet(3, ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>']);
  objet(4, [`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>stream\n`, jpeg, '\nendstream']);
  objet(5, [`<</Length ${dessin.length}>>stream\n${dessin}\nendstream`]);
  const x = n;
  met(`xref\n0 6\n0000000000 65535 f \n${pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  const out = new Uint8Array(n); let o = 0; for (const b of bouts) { out.set(b, o); o += b.length; }
  return out;
}
