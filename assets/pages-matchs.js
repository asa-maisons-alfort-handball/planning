// Pages des matchs du site public : fiche d'un match, résultats du week-end. Affichage seulement ; calculs dans matchs.js.
import { esc, shade, sty, hm, D, MOIS, JOURS_C, nomCourt, nice, rue, ville, enCours, wkLabel } from './model.js';
import { ficheMatch, positions, invaincueDepuis, resultatsWeekend, titreVedette, saisonClub } from './matchs.js';
import { chip, adresseExt, itinLien, place } from './ui.js';

import { sortTeams } from './model.js';
const court = t => nomCourt(t, { seniors: false });
const jourL = d => { const x = D(d); return `${JOURS_C[x.getUTCDay()]} ${x.getUTCDate()} ${MOIS[x.getUTCMonth()]}`; };
const NOUS = 'ASA Maisons-Alfort';
const rangTxt = r => r ? `${r.p}${r.p === 1 ? 'er' : 'e'} · ${r.pts} point${r.pts > 1 ? 's' : ''}` : '';
const RES = { v: 'victoire', n: 'nul', d: 'défaite' };
const journee = m => /coupe/i.test(m.comp) ? 'Coupe' : m.j ? (+m.j === 1 ? '1re' : +m.j + 'e') + ' journée' : '';
const division = m => m.k === 'N2' ? 'Nationale 2' : m.poule ? nice(m.poule).replace(/departementale/i, 'Départementale').replace(/regionale/i, 'Régionale') : '';

/* ---------- fiche d'un match ---------- */
export function ficheHtml(code, { up, past, classements, TODAY, url }) {
  const F = ficheMatch(code, up, past);
  if (!F) return '<p class="empty">Ce match n\'est plus au calendrier.</p><p class="vertous"><a href="#calendrier">Voir le calendrier des matchs</a></p>';
  const { m, score, derniers, memeJour } = F, s = shade(m.k, m.team);
  const P = positions(m, (classements || {})[m.team]);
  const nom = home => home === m.home ? NOUS : m.opp;
  const equipe = home => `<div class="fmeq"><b>${esc(nom(home))}</b>${P ? `<span>${rangTxt(home === m.home ? P.nous : P.eux)}</span>` : ''}</div>`;
  const prov = !m.dated && m.sug;
  const centre = score ? `<b class="fmh">${m.home ? score.a : score.b}-${m.home ? score.b : score.a}</b><span>${m.le ? jourL(m.le) : ''}</span>`
    : m.dated ? `<b class="fmh">${hm(m.t)}</b><span>${jourL(m.le)}</span>`
    : prov ? `<b class="fmh fmp">${hm(m.sug.t)}</b><span>${jourL(m.sug.d)}</span><span class="tag t-prov">Provisoire</span>`
    : `<b class="fmh fmp">Sans date</b><span>week-end ${esc(wkLabel(m.wk).big)}</span>`;
  const futur = m.dated && !score && m.le >= TODAY;
  const acts = `<div class="fmacts">${futur ? `<button type="button" class="btn pri" data-ics="${esc(m.code)}">Ajouter à mon agenda</button>` : ''}<button type="button" class="btn" data-fpartage="${esc(m.code)}" data-url="${esc(url)}">Partager</button></div>`;
  const carte = (t, c) => `<div class="fmbox"><h3>${t}</h3>${c}</div>`;
  const blocs = [];
  if (P) {
    const ligne = (t, a, b) => `<tr><td><b>${a}</b></td><th scope="row">${t}</th><td><b>${b}</b></td></tr>`;
    const g = m.home ? [P.nous, P.eux] : [P.eux, P.nous], sig = v => (v > 0 ? '+' : '') + v;
    blocs.push(carte('Les deux équipes cette saison', `<table class="fmt">${ligne('Victoires', g[0].g, g[1].g)}${ligne('Nuls', g[0].n, g[1].n)}${ligne('Défaites', g[0].d, g[1].d)}${ligne('Différence de buts', sig(g[0].diff), sig(g[1].diff))}</table>`));
  }
  if (derniers.length) {
    const inv = score ? '' : invaincueDepuis(m, past);
    blocs.push(carte(`${derniers.length > 1 ? `Nos ${['deux', 'trois', 'quatre', 'cinq'][derniers.length - 2]} derniers matchs` : 'Notre dernier match'}`,
      `<ul class="fmf">${derniers.map(x => `<li class="r-${x.r}"><a href="#match=${esc(x.m.code)}"><b>${x.a}-${x.b}</b><span>${esc(x.m.opp)}</span><i>${RES[x.r]}</i></a></li>`).join('')}</ul><p class="note">Du plus récent au plus ancien.${inv ? ` Sans défaite depuis le ${D(inv).getUTCDate()} ${MOIS[D(inv).getUTCMonth()]}.` : ''}</p>`));
  }
  if (m.home || m.salleN || m.adr) {
    const adr = m.home && !adresseExt(m) ? [m.adr ? rue(m.adr) : '', ville(m.ville)].filter(Boolean).join(', ') : [rue(m.adr), [m.cp, ville(m.ville)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const lieu = prov ? 'Palais des Sports' : place(m);
    const lien = `<a class="eqit" href="${esc('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([lieu, adr || 'Maisons-Alfort'].join(', ')))}" target="_blank" rel="noopener">Itinéraire</a>`;
    blocs.push(carte('Où', `<p><b>${esc(lieu)}</b>${adr ? '<br>' + esc(adr) : ''}</p><p>${itinLien(m) || lien}</p>`));
  }
  if (memeJour.length) blocs.push(carte(`Le même jour ${m.pds ? 'au Palais' : 'dans la salle'}`, `<ul class="fmj">${memeJour.map(x => `<li><a href="#match=${esc(x.code)}"><b>${hm(x.t)}</b>${chip(x.k, x.team, court(x.team))}<span>contre ${esc(x.opp)}</span></a></li>`).join('')}</ul>`));
  return `<article class="fm"><div class="fmtop" style="${sty(s)}">${esc([m.team, division(m), journee(m)].filter(Boolean).join(' · '))}${enCours(m) ? ' · en cours' : ''}</div>
  <div class="fmvs">${equipe(true)}<div class="fmc">${centre}</div>${equipe(false)}</div>${acts}</article><div class="fmg">${blocs.join('')}</div>`;
}

/* ---------- résultats d'un week-end passé (onglet Week-end) ---------- */
export function resultatsHtml(wk, { up, past, TODAY }) {
  const R = resultatsWeekend(wk, past, up, TODAY), v = R.vedette;
  const n = (k, mot, cls) => `<div class="rsn ${cls}"><b>${R.n[k]}</b><span>${mot}${R.n[k] > 1 ? 's' : ''}</span></div>`;
  return `${v ? `<a class="rsv" href="#match=${esc(v.m.code)}" style="${sty(shade(v.m.k, v.m.team))}"><small>Le match du week-end</small><b>${esc(titreVedette(v))}</b><span>${v.a}-${v.b} ${v.m.home ? 'contre' : 'à'} ${esc(v.m.opp)}${v.r === 'v' && v.bilan.v > 1 ? `, la ${v.bilan.v}e victoire en ${v.bilan.j} matchs` : ''}.</span></a>` : ''}
  <div class="rsns">${n('v', 'victoire', 'r-v')}${n('n', 'nul', 'r-n')}${n('d', 'défaite', 'r-d')}</div>
  <ul class="rsl">${R.joues.map(x => `<li class="r-${x.r}"><a href="#match=${esc(x.m.code)}">${chip(x.m.k, x.m.team, court(x.m.team))}<span class="rso">${x.m.home ? 'contre' : 'à'} <b>${esc(x.m.opp)}</b></span><b class="rss">${x.a}-${x.b}</b><i>${RES[x.r]}</i></a></li>`).join('')}</ul>
  ${R.sans.map(m => `<p class="note">${esc(court(m.team))} ${m.home ? 'contre' : 'à'} ${esc(m.opp)} : score pas encore connu.</p>`).join('')}
  <div class="rsa"><button type="button" class="btn pri" data-rspartage="${esc(wk)}">Partager les résultats</button></div>`;
}


/* ---------- la saison du club ---------- */
export function saisonHtml(classements, TODAY, nom) {
  const S = saisonClub(classements);
  if (!S.equipes.length) return '<h2 class="ptitle">La saison du club</h2><p class="empty">Classements indisponibles pour le moment.</p>';
  const d = new Date(S.at || TODAY), s = (n, mot) => mot + (n > 1 ? 's' : '');
  const tuile = (n, t) => `<div class="sct"><b>${n}</b><span>${t}</span></div>`;
  const par = new Map(S.equipes.map(e => [e.team, e]));
  const ordre = sortTeams(S.equipes.map(e => ({ team: e.team, k: e.team.startsWith('N2') ? 'N2' : e.team.startsWith('Seniors') ? 'SEN' : e.team.slice(0, 3) })));
  const barre = (e, k, mot) => e[k] ? `<i class="sc-${k}" style="width:${e[k] / S.maxJ * 100}%" title="${e[k]} ${s(e[k], mot)}">${e[k]}</i>` : '';
  return `<h2 class="ptitle">La saison du club</h2>
  <p class="note">Championnats ${esc(nom)}, au ${d.getDate()} ${MOIS[d.getMonth()].replace('.', '')}. Les coupes ne sont pas comptées.</p>
  <div class="scts">${tuile(S.victoires, s(S.victoires, 'victoire') + ' en championnat')}${tuile(S.matchs, `${s(S.matchs, 'match')} joué${S.matchs > 1 ? 's' : ''} par ${S.equipes.length} équipes`)}${tuile(S.premieres, `${s(S.premieres, 'équipe')} ${S.premieres > 1 ? 'premières' : 'première'} de sa poule`.replace('équipes premières de sa', 'équipes premières de leur'))}${tuile(S.podium, `${s(S.podium, 'équipe')} sur ${S.equipes.length} dans les trois premières`)}</div>
  <div class="sch"><h3>Équipe par équipe</h3><span class="sck"><span><i class="sc-v"></i>Victoires</span><span><i class="sc-n"></i>Nuls</span><span><i class="sc-d"></i>Défaites</span></span></div>
  <div class="scl">${ordre.map(o => { const e = par.get(o.team); return `<div class="scr">${chip(o.k, o.team, court(o.team))}<span class="scb">${barre(e, 'v', 'victoire') + barre(e, 'n', 'nul') + barre(e, 'd', 'défaite') || '<em>pas encore joué</em>'}</span><b>${e.j ? `${e.rang}${e.rang === 1 ? 're' : 'e'} sur ${e.sur}` : '-'}</b></div>`; }).join('')}</div>`;
}
