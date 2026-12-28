// Studio d'affiches : dessin d'une affiche dans un canevas (aperçu et image téléchargée : le même dessin).
// Toutes les mesures sont écrites pour une largeur de 1080 et mises à l'échelle du format.
import { PICTO } from './model.js';
import { FORMATS } from './affiches.js';
import { PINCEAU } from './affiches-maillot.js';
import { DESSINS } from './dessins.js';

const OSW = (p, g = 600) => `${g} ${p}px Oswald, sans-serif`, ROB = (p, g = 500) => `${g} ${p}px Roboto, sans-serif`;
export const POLICES = [OSW(20, 500), OSW(20, 600), ROB(20, 400), ROB(20, 500), ROB(20, 700)];
const M = 72, L = 1080, BLANC = '#ffffff', DOUX = 'rgba(255,255,255,.86)';
const LIEU_L = 138; // listes : largeur de la case « Domicile » ou « Extérieur »
const AXE = .6; // place de la séparation sur la largeur de l'affiche

export function dessiner(cv, C, { format, qr, logo, photo, cadre = { x: .5, y: .5, z: 1 }, message = '', echelle }) {
  const F = FORMATS[format], u = (echelle || F.w) / L, H = F.h * L / F.w, sur = F.sur || 0, g = cv.getContext('2d');
  cv.width = Math.round(L * u); cv.height = Math.round(H * u);
  g.setTransform(u, 0, 0, u, 0, 0); g.textBaseline = 'alphabetic';
  const large = (t, f) => { g.font = f; return g.measureText(t).width; };
  // plus grande taille (au plus max) à laquelle toutes les lignes tiennent dans la largeur
  const tient = (lignes, f, max, w) => Math.min(max, ...lignes.map(t => max * w / Math.max(1, large(t, f(max)))));
  const ecrit = (t, x, y, f, c, a = 'left') => { g.font = f; g.fillStyle = c; g.textAlign = a; g.fillText(t, x, y); };
  const coupe = (t, f, w) => { if (large(t, f) <= w) return t; let s = t; while (s.length > 1 && large(s + '…', f) > w) s = s.slice(0, -1).trimEnd(); return s + '…'; };
  const haut = t => t.toLocaleUpperCase('fr');
  // sur une ligne si elle reste grande, sinon sur deux, coupée au plus équilibré (jamais « contre » ou « à » seul)
  const surDeux = (t, f, max, w, seuil = .82) => {
    const p = tient([t], f, max, w); if (p >= max * seuil) return { l: [t], p };
    const mots = t.split(' '); let mieux = { l: [t], p };
    for (let i = mots.length > 2 ? 2 : 1; i < mots.length; i++) { const l = [mots.slice(0, i).join(' '), mots.slice(i).join(' ')], q = tient(l, f, max, w); if (q > mieux.p) mieux = { l, p: q }; }
    return mieux;
  };
  const picto = (home, x, y, t, c) => { // pictogrammes du site (grille de 24) : tracés pleins, ronds des roues à part
    g.save(); g.translate(x, y); g.scale(t / 24, t / 24); g.fillStyle = g.strokeStyle = c;
    for (const [tag] of (home ? PICTO.dom : PICTO.ext).matchAll(/<(?:path|circle)[^>]*>/g)) {
      const at = n => (tag.match(new RegExp('\\b' + n + '="([^"]*)"')) || [])[1];
      if (tag.startsWith('<path')) g.fill(new Path2D(at('d')), at('fill-rule') || 'nonzero');
      else { g.beginPath(); g.arc(+at('cx'), +at('cy'), +at('r'), 0, 7); if (at('fill') === 'none') { g.lineWidth = +at('stroke-width'); g.stroke(); } else g.fill(); }
    }
    g.restore();
  };

  /* ---------- fond : les deux côtés du maillot, séparés par son coup de pinceau, et demi-terrain ; ou photo voilée ---------- */
  const hb = qr ? 212 : 150, yb = H - sur - hb;
  // côté droit (noir ou bleu), de 215 à 1565 dans le tracé : le coup de pinceau seul, sans l'encolure ni le bas du maillot
  const droite = new Path2D(), kp = H / 1350; droite.addPath(new Path2D(PINCEAU), new DOMMatrix([kp * .76, 0, 0, kp, L * AXE, -215 * kp]));
  const maillot = q => { q.fillStyle = C.maillot[0]; q.fillRect(0, 0, L, H); q.fillStyle = C.maillot[1]; q.fill(droite); };
  // calque de la taille de l'affiche, et dégradé de transparence appliqué à ce qui y est dessiné
  const calque = () => { const v = document.createElement('canvas'), q = v.getContext('2d'); v.width = cv.width; v.height = cv.height; q.setTransform(u, 0, 0, u, 0, 0); return [v, q]; };
  const fondre = (q, x1, y1, x2, y2, arrets) => { const d = q.createLinearGradient(x1, y1, x2, y2); for (const [p, o] of arrets) d.addColorStop(p, `rgba(0,0,0,${o})`); q.globalCompositeOperation = 'destination-in'; q.fillStyle = d; q.fillRect(0, 0, L, H); q.globalCompositeOperation = 'source-over'; };
  if (photo) {
    const k = Math.max(L / photo.width, H / photo.height) * cadre.z, w = photo.width * k, h = photo.height * k;
    g.drawImage(photo, (L - w) * cadre.x, (H - h) * cadre.y, w, h);
    // voile aux couleurs du maillot : le texte reste lisible, la photo ressort surtout en haut à droite
    const [v, q] = calque(), voiler = (x, y2, arrets) => { maillot(q); fondre(q, 0, 0, x, y2, arrets); g.drawImage(v, 0, 0, L, H); };
    if (C.modele === 'match') { voiler(L, 0, [[0, .92], [.45, .8], [1, .08]]); voiler(0, H, [[0, .35], [.2, 0], [.42, 0], [.6, .86], [1, .92]]); }
    else { voiler(L, 0, [[0, .9], [.5, .78], [1, .3]]); voiler(0, H, [[0, .2], [.4, .1], [1, .7]]); }
  } else {
    maillot(g);
    // demi-terrain du bandeau « Week-end » (assets/dessins.js), but à droite, coupé en bas par la bande blanche.
    // Zone et lignes sur le côté droit du maillot seulement ; la ligne de touche du haut continue sur le rouge, en s'effaçant, et sert de cadre
    // Tracé à part en blanc plein, puis rendu transparent d'un bloc : les croisements des lignes gardent la même teinte
    const [v, q] = calque(), k = (yb - sur + 30) / 110;
    q.beginPath(); q.rect(0, 0, L, yb); q.clip(); q.fillStyle = q.strokeStyle = BLANC; q.lineWidth = .8; q.lineCap = q.lineJoin = 'round';
    for (const [tag] of DESSINS.weekend.matchAll(/<path[^>]*>/g)) {
      const p = new Path2D(tag.match(/ d="([^"]*)"/)[1]);
      q.save(); if (!tag.includes('L0.00')) q.clip(droite); // L0.00 : le contour, avec la ligne de touche
      q.translate(L - 40 - 135 * k, sur + 34 - 7 * k); q.scale(k, k);
      if (tag.includes('fill-opacity')) { q.globalAlpha = .4; q.translate(118.5, 62); q.scale(1.0174, 1.0069); q.translate(-118.495, -62); q.fill(p); } // voile élargi jusqu'au trait, plus fin ici
      else { q.setLineDash(tag.includes('dasharray') ? [7, 6] : []); q.stroke(p); }
      q.restore();
    }
    const x = n => L - 40 - (135 - n) * k; fondre(q, x(30), 0, x(135), 0, [[0, 0], [.45, .11], [1, .22]]); g.drawImage(v, 0, 0, L, H);
  }

  /* ---------- pied : bande blanche, logo et QR code ---------- */
  g.fillStyle = '#ffffff'; g.fillRect(0, yb, L, sur ? hb : hb + 4);
  if (logo) { const h = qr ? 124 : 104, w = h * logo.width / logo.height; g.imageSmoothingQuality = 'high'; g.drawImage(logo, M - 6, yb + (hb - h) / 2, w, h); }
  if (qr) {
    // carrés calés sur les pixels de l'image, pour rester nets et lisibles par un téléphone
    const n = qr.length, px = Math.max(1, Math.floor(172 * u / n)), t = n * px, x0 = Math.round((L - M) * u) - t, y0 = Math.round((yb + hb / 2) * u - t / 2);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1f1f1f';
    qr.forEach((r, i) => r.forEach((on, j) => { if (on) g.fillRect(x0 + j * px, y0 + i * px, px, px); })); g.restore();
    C.qrTxt.forEach((s, i) => ecrit(s, x0 / u - 32, yb + hb / 2 - 6 + i * 36, ROB(28, i ? 400 : 700), '#1f1f1f', 'right'));
  }

  /* ---------- texte ---------- */
  const w = L - 2 * M, bas = yb - 56; let y = sur + M;
  let fin = bas;
  if (message) { const m = surDeux(message, p => ROB(p, 500), 40, w); m.l.slice().reverse().forEach((s, i) => ecrit(s, M, bas - i * m.p * 1.25, ROB(m.p, 500), BLANC)); fin = bas - m.l.length * m.p * 1.25 - 22; }

  if (C.modele === 'match') {
    const e = haut(C.sur), pe = tient([e], p => OSW(p, 500), 50, w); y += pe * .85; ecrit(e, M, y, OSW(pe, 500), DOUX);
    // le bas d'abord (équipes, adversaire, salle) : la date et l'horaire prennent ensuite la place qui reste
    const pied = (txt, f, max, ap) => { const q = tient([txt], f, max, w); ecrit(txt, M, fin, f(q), BLANC); fin -= ap; };
    if (C.lieu) { if (C.lieu[1]) pied(C.lieu[1], q => ROB(q, 400), 34, 48); pied(C.lieu[0], q => ROB(q, 700), 40, 72); }
    // le club qui reçoit en premier ; même taille pour les deux, notre nom plus gras
    const clubs = [haut(C.recoit + ' reçoit'), haut(C.visite)], pn = tient(clubs, OSW, 72, w), gras = c => OSW(pn, c === C.nous ? 600 : 500);
    ecrit(clubs[1], M, fin, gras(C.visite), BLANC); fin -= pn * 1.2; ecrit(clubs[0], M, fin, gras(C.recoit), BLANC);
    // hauteur prise par la date (deux lignes) et le pavé : 1,2 + 1,2 + 0,25 + 1,12 fois la taille du texte
    const t = C.titre.map(haut), p = Math.min(tient(t, OSW, 208, w), (fin - pn * .9 - 44 - y) / 3.77);
    for (const s of t) { y += p * 1.2; ecrit(s, M, y, OSW(p), BLANC); }
    // horaire : pavé plus foncé que le maillot, à moitié transparent ; à côté, domicile ou extérieur en toutes lettres, aux couleurs du lieu
    const ph = p * .86, hh = ph * 1.3, ic = ph * .74; y += p * .25;
    const lh = large(C.heure, OSW(ph)) + 60, mot = haut(C.lieuMot), pm = tient([mot], OSW, ph * .47, w - lh - ic - 78), x = M + lh;
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(M, y, lh, hh); ecrit(C.heure, M + 30, y + hh / 2 + ph * .405, OSW(ph), BLANC);
    g.fillStyle = C.lieuC[0]; g.fillRect(x, y, ic + large(mot, OSW(pm)) + 78, hh);
    picto(C.home, x + 28, y + (hh - ic) / 2, ic, C.lieuC[1]); ecrit(mot, x + ic + 50, y + hh / 2 + pm * .405, OSW(pm), C.lieuC[1]);
    return;
  }

  y += 40; ecrit(haut(C.sur), M, y, OSW(46, 500), DOUX);
  const t = C.titre.map(haut), p = tient(t, OSW, format === '4:5' ? 136 : 160, w); y += 14;
  for (const s of t) { y += p * 1.08; ecrit(s, M, y, OSW(p), BLANC); }
  if (C.sous) { y += 58; const s = C.sous.join(' · '), q = tient([s], x => ROB(x, 500), 34, w); ecrit(s, M, y, ROB(q, 500), BLANC); }
  y += 44;
  const lignes = C.groupes.reduce((n, x) => n + x.lignes.length, 0), tetes = C.groupes.filter(x => x.titre).length;
  if (!lignes) { ecrit('Aucun match à afficher.', M, y + 50, ROB(38, 400), BLANC); return; }
  // hauteur des lignes : ce que la place permet, sans dépasser une taille confortable
  const ht = Math.min(64, (fin - y) / (lignes + tetes) * .8), h = Math.min(C.groupes[0].lignes[0].date ? 150 : 124, (fin - y - tetes * ht) / lignes), e = Math.min(12, h * .12), b = h - e;
  const toutes = C.groupes.flatMap(x => x.lignes), pt = Math.min(48, b * .5), q1 = l => haut(l.date || l.team);
  const lp = Math.max(...toutes.map(l => large(q1(l), OSW(pt * .82, 500)))) + 44, lh = Math.max(...toutes.map(l => large(l.heure || l.score, OSW(pt)))) + 56;
  // une seule taille pour tous les adversaires ; un nom trop long passe sur deux lignes, et n'est coupé qu'en dernier recours
  const nom = q => ROB(q, 700), fixe = toutes[0].heure ? lp + lh + LIEU_L + 20 : lp + 28 + lh + large('VICTOIRE', OSW(pt * .56, 500)) + 56, max = Math.min(38, b * .4), pa = Math.max(max * .8, tient(toutes.map(l => l.adv), nom, max, w - fixe - 6));
  for (const G of C.groupes) {
    if (G.titre) { ecrit(haut(G.titre), M, y + ht * .68, OSW(Math.min(38, ht * .6), 500), BLANC); y += ht; }
    for (const l of G.lignes) {
      const c = y + b / 2;
      g.fillStyle = '#ffffff'; g.fillRect(M + lp - 1, y, w - lp + 1, b);
      g.fillStyle = l.puce[0]; g.fillRect(M, y, lp, b); ecrit(q1(l), M + lp / 2, c + pt * .82 * .405, OSW(pt * .82, 500), l.puce[1], 'center');
      let x = M + lp, d = M + w;
      if (l.heure) {
        const lc = LIEU_L; d -= lc; g.fillStyle = l.lieuC[0]; g.fillRect(d, y, lc, b); const ic = Math.min(58, b * .46); picto(l.home, d + (lc - ic) / 2, y + (b - ic) / 2 - b * .15, ic, l.lieuC[1]); ecrit(haut(l.lieuMot), d + lc / 2, y + b * .86, OSW(Math.min(25, b * .24)), l.lieuC[1], 'center');
        ecrit(l.heure, x + lh / 2, c + pt * .405, OSW(pt), '#1f1f1f', 'center'); x += lh;
      } else {
        const pr = pt * .56, lr = large('VICTOIRE', OSW(pr, 500)) + 36; d -= lr; g.fillStyle = l.res[1]; g.fillRect(d, y, lr, b); ecrit(haut(l.res[0]), d + lr / 2, c + pr * .405, OSW(pr, 500), l.res[2], 'center');
        d -= lh; ecrit(l.score, d + lh / 2, c + pt * .405, OSW(pt), '#1f1f1f', 'center'); x += 28;
      }
      const dw = d - x - 20, pd = Math.min(27, b * .27), fd = l.detail ? ROB(Math.max(pd * .8, tient([l.detail], x => ROB(x, 400), pd, dw - 4)), 400) : '', detail = l.detail && b > 58 ? coupe(l.detail, fd, dw) : '';
      let noms = [l.adv], q = pa;
      if (large(l.adv, nom(pa)) > dw) { const place = Math.min(pa * .85, (b * .88 - (detail ? pd * 1.3 : 0)) / 2.3), s = surDeux(l.adv, nom, place, dw, .98); noms = s.l; q = Math.max(s.p, place * .8); }
      // bloc de texte centré dans la ligne, à l'œil (hauteur des majuscules)
      const inter = q * 1.15, tot = q * .72 + inter * (noms.length - 1) + (detail ? pd * 1.35 : 0); let yt = c - tot / 2 + q * .72;
      for (const s of noms) { ecrit(coupe(s, nom(q), dw), x, yt, nom(q), '#1f1f1f'); yt += inter; }
      if (detail) ecrit(detail, x, yt - inter + pd * 1.35, fd, '#4a5562');
      y += h;
    }
  }
}
