// Studio d'affiches : la page (choix, aperçu, téléchargement). Rien n'est envoyé : la photo et l'image restent dans le navigateur.
import { withExt, enrich, esc, today, nowMin } from './model.js';
import { FORMATS, MODELES, choixDe, contenu, pdfAffiche } from './affiches.js';
import { dessiner, POLICES } from './affiches-dessin.js';
import qrcode from './vendor/qrcode.js';

const $ = s => document.querySelector(s), cv = $('#afC');
const E = { modele: 'match', choix: {}, lieu: 'dom', format: '4:5', sans: new Set(), photo: null, cadre: { x: .5, y: .5, z: 1 } };
let DON = null, C = null, logo = null, prevu = 0;

function qr(texte) {
  const q = qrcode(0, 'M'); q.addData(texte); q.make();
  const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
const options = echelle => ({ format: E.format, qr: $('#afQr').checked ? qr(C.qr) : null, logo, photo: E.photo, cadre: E.cadre, message: $('#afMsg').value.trim(), echelle });
function apercu() { if (C) dessiner(cv, C, options(1080)); }
// un dessin par image affichée, même pendant un glissement
const bientot = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; apercu(); }); };

const TITRES = { match: 'Match', weekend: 'Week-end', resultats: 'Week-end', prochains: 'Équipe' };
function appuyer(sel, cle, v) { document.querySelectorAll(sel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[cle] === v))); }
function maj() {
  const l = choixDe(E.modele, DON); if (!l.some(x => x.v === E.choix[E.modele])) E.choix[E.modele] = l.length ? l[0].v : '';
  const v = E.choix[E.modele];
  appuyer('#afMod', 'mod', E.modele); appuyer('#afFor', 'for', E.format); appuyer('#afLieu', 'lieu', E.lieu);
  $('#afChoixT').textContent = TITRES[E.modele];
  $('#afChoix').innerHTML = l.map(x => `<option value="${esc(x.v)}"${x.v === v ? ' selected' : ''}>${esc(x.t)}</option>`).join('');
  $('#afLieu').hidden = E.modele !== 'weekend';
  C = v ? contenu(E.modele, v, DON, { lieu: E.lieu, sans: E.sans }) : null;
  cv.hidden = !C; $('#afVide').hidden = !!C;
  $('#afVide').textContent = E.modele === 'resultats' ? 'Aucun résultat pour le moment.' : 'Aucun match avec une date et un horaire pour le moment.';
  $('#afTel').disabled = $('#afPart').disabled = !C;
  $('#afTous').hidden = !C || !C.tous.length;
  $('#afCases').innerHTML = C ? C.tous.map(x => `<label><input type="checkbox" value="${esc(x.code)}"${x.on ? ' checked' : ''}> ${esc(x.t)}</label>`).join('') : '';
  $('#afNotes').innerHTML = C ? C.notes.map(n => `<p class="info">${esc(n)}</p>`).join('') : '';
  $('#afTel').textContent = E.format === 'a4' ? 'Télécharger le PDF' : 'Télécharger l\'image';
  $('#afEtat').textContent = '';
  if (C) cv.setAttribute('aria-label', 'Aperçu de l\'affiche : ' + C.alt);
  cv.classList.toggle('afm', !!E.photo); $('#afCadre').hidden = !E.photo; $('#afPhotoT').textContent = E.photo ? 'Changer de photo' : 'Ajouter une photo de fond';
  apercu();
}

/* ---------- fichier ---------- */
async function fichier() {
  const c = document.createElement('canvas'), F = FORMATS[E.format], a4 = E.format === 'a4';
  dessiner(c, C, options(F.w));
  const b = await new Promise(r => c.toBlob(r, a4 ? 'image/jpeg' : 'image/png', .93)); if (!b) throw new Error('image');
  const nom = `${C.fichier}-${F.nom}`;
  return a4 ? new File([pdfAffiche(new Uint8Array(await b.arrayBuffer()), c.width, c.height)], nom + '.pdf', { type: 'application/pdf' }) : new File([b], nom + '.png', { type: 'image/png' });
}
async function avec(b, faire) {
  b.disabled = true; $('#afEtat').textContent = '';
  try { faire(await fichier()); } catch { $('#afEtat').textContent = 'L\'affiche n\'a pas pu être créée sur cet appareil. Essayez sans photo, ou depuis un ordinateur.'; }
  b.disabled = false;
}
$('#afTel').addEventListener('click', e => avec(e.currentTarget, f => {
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  $('#afEtat').textContent = 'Téléchargé : ' + f.name;
}));
$('#afPart').addEventListener('click', e => avec(e.currentTarget, f => { navigator.share({ files: [f] }).catch(() => { }); }));
// Partage de fichiers : surtout les téléphones ; ailleurs, le bouton n'est pas montré (`hidden` ne masque pas un .btn)
if (!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }))) $('#afPart').style.display = 'none';

/* ---------- réglages ---------- */
$('#afMod').innerHTML = Object.entries(MODELES).map(([k, t]) => `<button type="button" data-mod="${k}" aria-pressed="false">${t}</button>`).join('');
$('#afP').addEventListener('submit', e => e.preventDefault());
$('#afP').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !DON) return; const d = b.dataset;
  if (d.mod) E.modele = d.mod; else if (d.for) E.format = d.for; else if (d.lieu) E.lieu = d.lieu; else return;
  maj();
});
$('#afChoix').addEventListener('change', e => { E.choix[E.modele] = e.target.value; maj(); });
$('#afCases').addEventListener('change', e => { const c = e.target.value; if (e.target.checked) E.sans.delete(c); else E.sans.add(c); maj(); $(`#afCases input[value="${CSS.escape(c)}"]`).focus(); });
$('#afMsg').addEventListener('input', bientot); $('#afQr').addEventListener('change', bientot);
$('#afZoom').addEventListener('input', e => { E.cadre.z = +e.target.value; bientot(); });
$('#afSansPhoto').addEventListener('click', () => { E.photo = null; $('#afPhoto').value = ''; maj(); });
$('#afPhoto').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { E.photo = await createImageBitmap(f); E.cadre = { x: .5, y: .5, z: 1 }; $('#afZoom').value = 1; maj(); }
  catch { $('#afEtat').textContent = 'Cette photo ne peut pas être lue. Essayez avec une image JPEG ou PNG.'; }
});
// cadrage : la photo suit le doigt ou la souris
let prise = null;
cv.addEventListener('pointerdown', e => { if (E.photo) { prise = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
cv.addEventListener('pointermove', e => {
  if (!prise) return; const r = cv.getBoundingClientRect(), p = E.photo, k = Math.max(r.width / p.width, r.height / p.height) * E.cadre.z;
  const borne = v => Math.min(1, Math.max(0, v)), jx = r.width - p.width * k, jy = r.height - p.height * k;
  if (jx < -.5) E.cadre.x = borne(E.cadre.x + (e.clientX - prise[0]) / jx); if (jy < -.5) E.cadre.y = borne(E.cadre.y + (e.clientY - prise[1]) / jy);
  prise = [e.clientX, e.clientY]; bientot();
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { prise = null; });

/* ---------- données ---------- */
(async () => {
  const lire = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const image = new Image(); image.src = 'assets/img/logo-club.png';
  try {
    const [p, x] = await Promise.all([lire('data/planning.json'), lire('data/ffhb.json').catch(() => ({})), ...POLICES.map(f => document.fonts.load(f, 'Aé0')), image.decode().then(() => { logo = image; }).catch(() => { })]);
    const t = withExt(p, x); DON = { up: (t.up || []).map(enrich), past: (t.past || []).map(enrich), TODAY: today(), now: nowMin() };
  } catch { $('#afVide').textContent = 'Les matchs n\'ont pas pu être chargés. Vérifiez votre connexion, puis rechargez la page.'; return; }
  maj();
})();
