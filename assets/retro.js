// Rétro d'une équipe : image souvenir (1080 × 1350) dessinée dans le navigateur, à partager ou à télécharger. Calculs dans matchs.js.
import { shade, nomCourt, slug } from './model.js';
import { chiffresRetro } from './matchs.js';

const W = 1080, H = 1350, OR = '#fce094';
const coupe = (g, t, max) => { if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
export async function dessinerRetro(cv, R, k) {
  await Promise.all(['500 96px Oswald', '400 34px Roboto', '700 34px Roboto'].map(f => document.fonts.load(f).catch(() => { })));
  const g = cv.getContext('2d'), [fond, encre] = shade(k, R.team), or = encre.toLowerCase() === '#ffffff' || encre === '#fff' ? OR : encre;
  cv.width = W; cv.height = H;
  g.fillStyle = fond; g.fillRect(0, 0, W, H);
  g.fillStyle = encre; g.textBaseline = 'alphabetic';
  g.font = '500 112px Oswald'; g.fillText(coupe(g, nomCourt(R.team).toUpperCase(), W - 160), 80, 210);
  g.font = '400 40px Roboto'; g.fillText(R.titre + ' · ' + R.saison, 80, 280);
  chiffresRetro(R).forEach(([n, t], i) => {
    const x = 80 + (i % 2) * 480, y = 540 + Math.floor(i / 2) * 320;
    g.fillStyle = or; g.font = '500 170px Oswald'; g.fillText(n, x, y);
    g.fillStyle = encre; g.font = '400 34px Roboto';
    // légende sur deux lignes au plus
    const mots = t.split(' '); let l1 = '';
    while (mots.length && g.measureText((l1 + ' ' + mots[0]).trim()).width <= 440) l1 = (l1 + ' ' + mots.shift()).trim();
    g.fillText(l1, x, y + 56); if (mots.length) g.fillText(coupe(g, mots.join(' '), 440), x, y + 102);
  });
  g.fillStyle = encre; g.fillRect(80, H - 150, W - 160, 3);
  g.font = '700 34px Roboto'; g.fillText('ASA Maisons-Alfort Handball', 80, H - 80);
}
export const fichierRetro = R => `retro-${slug(R.team)}-${R.saison}.png`;
