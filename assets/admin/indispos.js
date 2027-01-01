import { esc, fd, debutSaison, entrainementsTouches, RECURRENTES } from '../model.js';
import { recurrentes, mailRecurrentes, erreurDate } from './lundi.js';
import { $, TODAY, S, bloque, saveSettings } from './core.js';
import { ligne, signal, section, bloc, vide, ficheHtml, btn, telephone, ouvrirPanneau, fermerPanneau } from './socle.js';
import { duo } from './duo.js';
import { contraintes } from './contraintes.js';
import { etatPage } from './cadre.js';

/* ---------- indisponibilités ---------- */
// Disponibilités des salles : indisponibilités du Palais (indispos) et créneaux prêtés aux Juilliottes (prets). Les dates passées sont gardées jusqu'à la fin de la saison (bilan), puis retirées.
async function saveDisp(ind, prets, what) {
  ind = ind.filter(i => i.d >= debutSaison(TODAY)).sort((a, b) => a.d.localeCompare(b.d)); prets = prets.filter(i => i.d >= debutSaison(TODAY)).sort((a, b) => a.d.localeCompare(b.d));
  return saveSettings({ IND: ind, PRETS: prets }, 'Disponibilités des salles : ' + what, 'Enregistré. Le site sera à jour d\'ici une à deux minutes.');
}
const ecran = duo('dp', 'Date');
const SALLES = { pds: 'Palais des Sports', jui: 'Gymnase des Juilliottes' };
export const reviennent = () => recurrentes(RECURRENTES, { indispos: S.IND, archive: S.BIL, today: TODAY });
const horaire = i => i.de ? (i.a ? 'de ' + i.de + ' à ' + i.a : 'à partir de ' + i.de) : i.t === 'pds' ? 'toute la journée' : '';
const etatDe = i => i.t === 'pds' ? ['verif', 'Indisponible'] : ['fait', 'Prêté'];
// entraînements du Palais pris ce jour-là et pas encore annulés : l'admin propose de les annuler
const touches = i => i && S.ENT ? entrainementsTouches(S.ENT, i, S.ANN) : [];
const aAnnuler = d => ({ t: 'Annuler les entraînements', attr: `data-eaprop="${esc(d)}"` });
const ficheDate = i => ficheHtml({ titre: fd(i.d), principal: false,
  etat: `${esc(SALLES[i.t])}<br><span class="${i.t === 'pds' ? 'a-orange' : 'a-bien'}">${esc([i.t === 'pds' ? 'Indisponible' : 'Créneau prêté par la mairie', horaire(i)].filter(Boolean).join(' · '))}</span>`,
  texte: i.m || '', boutons: [...(i.t === 'pds' && touches(i).length ? [aAnnuler(i.d)] : []), { t: 'Retirer', attr: `data-del="${i.t}|${esc(i.d)}"` }] });
const copier = (R, t) => ({ t, attr: `data-copy="${esc(mailRecurrentes(R))}"` });
const ficheRec = (R, x) => ficheHtml({ titre: x.nom,
  etat: `<span class="${x.notee ? 'a-bien' : 'a-orange'}">${x.notee ? 'Notée' : 'À demander'}</span>`,
  texte: x.quand[0].toUpperCase() + x.quand.slice(1) + '.' + (x.dernier ? ' Dernière fois : ' + fd(x.dernier) + ' ' + x.dernier.slice(0, 4) + '.' : ''),
  corps: '<p class="a-gris">Passe à « notée » dès qu\'une date porte ce motif.</p>',
  boutons: x.notee ? [] : [copier(R, 'Copier le mail à la mairie')] });

/* ---------- deux volets sous le titre : les salles, les coachs ---------- */
const fichesC = duo('dc', 'Coach');
let VOLET = 'salles';
export const voletDispo = () => VOLET;
export function montrerVolet(v) {
  VOLET = v;
  for (const b of document.querySelectorAll('#dvolets button')) b.setAttribute('aria-pressed', String(b.dataset.dv === v));
  for (const k of ['salles', 'coachs']) $('#dv-' + k).hidden = k !== v;
}
const ficheCoach = c => ficheHtml({ titre: c.equipe, etat: `${esc(c.coachs || 'Entraîneur non renseigné')}<br><span class="a-orange">${esc(c.court[0].toUpperCase() + c.court.slice(1))}</span>`,
  texte: c.phrase, corps: c.consulter ? '<p class="a-gris">À consulter avant de conclure un créneau à surveiller.</p>' : '' });
function coachs(nDates) {
  const L = contraintes(S.ENT), F = new Map();
  const l = L.map((c, i) => { const k = 'c:' + i; F.set(k, () => ficheCoach(c)); return ligne({ texte: c.equipe, fort: true, detail: c.coachs, sig: signal('info', c.court[0].toUpperCase() + c.court.slice(1)), attr: `data-k="${k}"` }); }).join('');
  fichesC.montrer(section('Contraintes connues', l ? bloc(l) : vide('Aucune contrainte.')), F, F.keys().next().value);
  $('#dvolets').innerHTML = [['salles', 'Salles', nDates], ['coachs', 'Coachs', L.length]].map(([k, t, n]) => `<button type="button" data-dv="${k}">${t} · ${n}</button>`).join('');
  montrerVolet(VOLET);
}
$('#dvolets').addEventListener('click', e => { const b = e.target.closest('[data-dv]'); if (!b) return; fermerDate(); montrerVolet(b.dataset.dv); etatPage(); $(`#dvolets [data-dv="${VOLET}"]`).focus(); });

export function indispos() {
  if (!$('#dpL') || !S.AN) return;
  const F = new Map(), R = reviennent(), reste = R.lignes.some(x => !x.notee);
  const dates = [...S.IND.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'pds' })), ...S.PRETS.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'jui' }))];
  dates.sort((a, b) => a.d.localeCompare(b.d) || (a.t === 'pds' ? -1 : 1));
  const lDates = dates.map(i => { const k = 'i:' + i.t + '|' + i.d; F.set(k, () => ficheDate(i)); return ligne({ texte: fd(i.d), fort: true, detail: SALLES[i.t], sig: signal(...etatDe(i)), attr: `data-k="${esc(k)}"` }); }).join('');
  const lRec = R.lignes.map(x => { const k = 'r:' + x.nom; F.set(k, () => ficheRec(R, x)); return ligne({ texte: x.nom, sig: signal(x.notee ? 'fait' : 'info', x.notee ? 'Notée' : 'À demander'), attr: `data-k="${esc(k)}"` }); }).join('');
  const html = section('Dates notées', (lDates ? bloc(lDates) : vide('Aucune date à venir.')) + '<p class="a-plus"><button class="btn" type="button" id="dpNouv">+ Ajouter une date</button></p>')
    + section('Saison ' + R.saison + (reste ? ', à demander à la mairie' : ', tout est noté'), bloc(lRec), reste ? btn(copier(R, 'Copier le mail')) : '');
  ecran.montrer(html, F, F.keys().next().value);
  coachs(dates.length);
}

/* ---------- formulaire : dans le panneau du bas sur téléphone ; ailleurs, à la place de la fiche ---------- */
const juiF = () => { const j = $('#indS').value === 'jui'; $('#indDe').value = j ? ($('#indDe').value || '13:00') : ''; $('#lDe').textContent = j ? 'De' : 'De (facultatif)'; };
function ouvrir() {
  const z = $('#dpNew'); z.hidden = false; $('#dpF').hidden = true;
  if (telephone()) ouvrirPanneau(z, { titre: 'Ajouter une date', ferme: ranger });
  else { z.scrollTop = 0; $('#indS').focus(); }
}
function ranger() { $('#dpNew').hidden = true; $('#dpF').hidden = false; }
export function fermerDate() { if (!$('#dpNew') || $('#dpNew').hidden) return; if ($('#dpNew').closest('#panneau')) fermerPanneau(); ranger(); }
const annuler = () => { fermerDate(); $('#indForm').reset(); juiF(); $('#dpNouv')?.focus(); };
$('#indS').addEventListener('change', juiF);
$('#indNo').addEventListener('click', annuler);
$('#dpNew').addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#dpNew').closest('#panneau')) annuler(); });
$('#dpL').addEventListener('click', e => { if (e.target.closest('[data-k]')) fermerDate(); }, true); // toucher une ligne : la fiche reprend la place du formulaire
$('#indForm').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#indD').value; if (!d) return;
  const ko = erreurDate({ d, de: $('#indDe').value, a: $('#indA').value }, debutSaison(TODAY)); if (ko) { bloque(...ko, { orange: true }); return; }
  let ok, k;
  if ($('#indS').value === 'pds') { const m = $('#indM').value.trim() || 'Indisponible', de = $('#indDe').value || null, a = $('#indA').value || null; k = 'i:pds|' + d; ok = await saveDisp(S.IND.filter(i => i.d !== d).concat([de ? { d, m, de, a } : { d, m }]), S.PRETS, 'Palais indisponible le ' + d); }
  else { const de = $('#indDe').value || '13:00', a = $('#indA').value || null, m = $('#indM').value.trim(); k = 'i:jui|' + d; ok = await saveDisp(S.IND, S.PRETS.filter(i => i.d !== d).concat([{ d, s: 'Juilliottes', de, a, m }]), 'Juilliottes prêtées le ' + d); }
  if (!ok) return; // en cas d'échec, la saisie reste dans le formulaire
  fermerDate(); $('#indForm').reset(); juiF(); ecran.choisir(k);
  const n = k.startsWith('i:pds|') ? touches(S.IND.find(i => i.d === d)).length : 0;
  if (n) bloque('Date enregistrée.', n + (n > 1 ? ' entraînements tombent' : ' entraînement tombe') + ' au Palais à ce moment-là.', { b: aAnnuler(d), orange: true });
});
document.addEventListener('click', async e => {
  if (e.target.closest('#dpNouv')) { ouvrir(); return; }
  const de = e.target.closest('[data-del]'); if (de) { const [t, d] = de.dataset.del.split('|'); await saveDisp(t === 'pds' ? S.IND.filter(i => i.d !== d) : S.IND, t === 'jui' ? S.PRETS.filter(i => i.d !== d) : S.PRETS, 'retrait du ' + d); }
});
