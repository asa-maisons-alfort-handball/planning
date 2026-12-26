// Pages des matchs du site public : fiche d'un match, résultats du week-end, saison du club. Affichage seulement ; calculs dans matchs.js.
import { esc, shade, sty, fdc, MOIS, D, nomCourt, nice, rue, ville, sortTeams, catEquipe } from './model.js';
import { MAILLOT_ENTENTE } from './reglages.js';
import { ficheMatch, positions, invaincueDepuis, resultatsWeekend, titreVedette, saisonClub } from './matchs.js';
import { tuileMatch, lieuPic, adresseExt, nomSalle, bloc, grille, nbMatchs, dateReleve } from './ui.js';

const court = t => nomCourt(t, { seniors: false });
// Nos équipes dans « Les deux équipes » : « Ent. N2 », « Ent. R1 » (entente avec Saint-Maur), « ASA U13A »… pour les autres
const nomDuel = t => `${MAILLOT_ENTENTE.includes(t) ? 'Ent.' : 'ASA'} ${court(t)}`;
const journee = m => m.j ? (+m.j === 1 ? '1re' : +m.j + 'e') + ' journée' : '';
const division = m => m.k === 'N2' ? 'Nationale 2' : /^r1m/i.test(m.poule || '') ? 'Régionale 1' : nice(String(m.poule || '').replace(/\s*POULE \w+$/i, '')).replace(/departementale/i, 'Départementale').replace(/regionale/i, 'Régionale');

/* ---------- fiche d'un match ---------- */
// « U13A · Départementale 3 · 3e journée », « D1 · Coupe · 1/8 de finale »
export const sousTitreMatch = m => [court(m.team), ...(/coupe/i.test(m.comp) ? ['Coupe', /^1\/|finale/i.test(m.poule || '') ? String(m.poule).toLowerCase().replace('finales', 'finale') : ''] : [division(m), journee(m)])].filter(Boolean).join(' · ');
export function ficheHtml(code, { up, past, classements }) {
  const F = ficheMatch(code, up, past);
  if (!F) return '<p class="rien">Ce match n\'est plus au calendrier.</p>';
  const { m, score, derniers, memeJour } = F, C = (classements || {})[m.team], P = positions(m, C);
  // Où : lien vers l'itinéraire. Un créneau provisoire n'a pas encore d'adresse : celle du Palais est reprise d'un autre match.
  const palais = m.home && (m.pds || !m.ext) && !/juilliott/i.test(m.salle || ''), ici = m.adr ? m : palais ? [...up, ...past].find(x => x.pds && x.adr) || m : m;
  const lieu = palais ? 'Palais des Sports' : (/juilliott/i.test(m.salle || '') ? 'Gymnase des Juilliottes' : nomSalle(m) || 'Salle à venir').replace(/^Municipal/, 'Gymnase Municipal'), adr = [rue(ici.adr), [palais ? '' : ici.cp, ville(ici.ville)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const ou = palais || m.salleN || m.adr ? bloc('Où', `<a class="tuile ou" href="${esc('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(adresseExt(m) || [lieu, adr || 'Maisons-Alfort'].join(', ')))}" target="_blank" rel="noopener"><span class="tuile-t"><b>${esc(lieu)}</b>${adr ? `<small>${esc(adr)}</small>` : ''}<small class="itin">Itinéraire</small></span><span class="tuile-b ${m.home ? 'dom' : 'ext'}">${lieuPic(m.home)}</span></a>`) : '';
  let deux = '';
  if (P) {
    const [a, b] = m.home ? [P.nous, P.eux] : [P.eux, P.nous], e = n => n + (n === 1 ? 'er' : 'e'), sig = v => (v > 0 ? '+' : '') + v;
    const l = (mot, x, y) => `<tr><td>${x}</td><th scope="row">${mot}</th><td>${y}</td></tr>`, nom = home => esc(home === m.home ? nomDuel(m.team) : m.opp);
    deux = bloc('Les deux équipes', `<table class="duel"><thead><tr><th scope="col">${nom(true)}</th><td></td><th scope="col">${nom(false)}</th></tr></thead><tbody>${l('classement', e(a.p), e(b.p))}${l('points', a.pts, b.pts)}${l('victoires', a.g, b.g)}${a.n + b.n ? l('nuls', a.n, b.n) : ''}${l('défaites', a.d, b.d)}${l('différence', sig(a.diff), sig(b.diff))}</tbody></table>`, dateReleve(C) ? 'au ' + dateReleve(C) : '');
  }
  const inv = score || !derniers.length ? '' : invaincueDepuis(m, past);
  const avant = derniers.length ? bloc(score ? 'Matchs précédents' : derniers.length > 1 ? 'Nos derniers matchs' : 'Notre dernier match', grille(derniers.map(x => tuileMatch(x.m, { past: true })).join(''), deux ? '' : 'une') + (inv ? `<p class="petit">Sans défaite depuis le ${D(inv).getUTCDate()} ${MOIS[D(inv).getUTCMonth()]}</p>` : ''), derniers.length < 2 ? '' : score ? `les ${derniers.length} derniers` : 'du plus récent au plus ancien') : '';
  const jour = memeJour.length ? bloc(`Le même jour ${m.pds ? 'au Palais' : 'dans la salle'}`, grille(memeJour.map(x => tuileMatch(x, { past: !!(x.scr && x.scv) })).join('')), nbMatchs(memeJour.length)) : '';
  return `<div class="colonnes"><div class="pile">${tuileMatch({ ...m, code: '' }, { past: !!score, grand: true })}${ou}</div>${deux || avant}</div>${deux ? avant : ''}${jour}`;
}

/* ---------- résultats d'un week-end passé (page Week-end) ---------- */
export function resultatsHtml(wk, { up, past, TODAY }) {
  const R = resultatsWeekend(wk, past, up, TODAY), v = R.vedette;
  const n = (k, mot) => `<div class="chiffre r-${k}"><b>${R.n[k]}</b><span>${mot}${R.n[k] > 1 ? 's' : ''}</span></div>`;
  const jours = [...new Set(R.joues.map(x => x.m.le))].sort();
  return `<div class="colonnes">${v ? `<a class="vedette" href="#match=${esc(v.m.code)}" style="${sty(shade(v.m.k, v.m.team))}"><small>Le match du week-end</small><b>${esc(titreVedette(v).replace(/^.*? : /, ''))}</b><span>${esc(court(v.m.team))} · ${v.a}-${v.b} ${v.m.home ? 'contre' : 'à'} ${esc(v.m.opp)}</span></a>` : ''}
  <div class="chiffres trois">${n('v', 'victoire')}${n('n', 'nul')}${n('d', 'défaite')}</div></div>
  ${jours.map(d => { const l = R.joues.filter(x => x.m.le === d); return bloc(esc(fdc(d)), grille(l.map(x => tuileMatch(x.m, { past: true })).join('')), nbMatchs(l.length)); }).join('')}
  ${R.sans.length ? bloc('Score pas encore connu', grille(R.sans.map(m => tuileMatch(m, { past: true })).join('')), nbMatchs(R.sans.length)) : ''}
  <button type="button" class="btn pri partres" data-rspartage="${esc(wk)}">Partager les résultats</button>`;
}

/* ---------- la saison du club ---------- */
export const sousTitreSaison = (classements, TODAY) => { const S = saisonClub(classements), d = new Date(S.at || TODAY); return `Championnats au ${d.getDate()} ${MOIS[d.getMonth()]}, hors coupes`; };
export function saisonHtml(classements) {
  const S = saisonClub(classements);
  if (!S.equipes.length) return '<p class="rien">Classements indisponibles pour le moment.</p>';
  const s = (n, mot) => mot + (n > 1 ? 's' : ''), c = (n, t) => `<div class="chiffre"><b>${n}</b><span>${t}</span></div>`;
  const par = new Map(S.equipes.map(e => [e.team, e])), ordre = sortTeams(S.equipes.map(e => ({ team: e.team, k: catEquipe(e.team) })));
  const barre = (e, k, mot) => e[k] ? `<i class="sc-${k}" style="width:${e[k] / S.maxJ * 100}%" title="${e[k]} ${s(e[k], mot)}">${e[k]}</i>` : '';
  return `<div class="chiffres quatre">${c(S.victoires, s(S.victoires, 'victoire') + ' en championnat')}${c(S.matchs, `${s(S.matchs, 'match')} joué${S.matchs > 1 ? 's' : ''} par ${S.equipes.length} équipes`)}${c(S.premieres, S.premieres > 1 ? 'équipes premières de leur poule' : 'équipe première de sa poule')}${c(S.podium, `${s(S.podium, 'équipe')} sur ${S.equipes.length} dans les trois premières`)}</div>
  ${bloc('Équipe par équipe', `<p class="cles"><i class="sc-v"></i>victoires<i class="sc-n"></i>nuls<i class="sc-d"></i>défaites</p>${grille(ordre.map(o => { const e = par.get(o.team); return `<div class="tuile bilan"><span class="tuile-c" style="${sty(shade(o.k, o.team))}"><b>${esc(court(o.team))}</b></span><span class="barres">${barre(e, 'v', 'victoire') + barre(e, 'n', 'nul') + barre(e, 'd', 'défaite') || '<small>pas encore joué</small>'}</span><span class="cla-n">${e.j ? `<b>${e.rang}${e.rang === 1 ? 're' : 'e'}</b><small>sur ${e.sur}</small>` : ''}</span></div>`; }).join(''))}`)}`;
}
