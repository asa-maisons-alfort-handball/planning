import { esc, dow } from '../model.js';
import { vuesEntr, VUES_ENTR } from '../entrainements-vues.js';
import { $, S, TODAY } from './core.js';

// Entraînements de la saison (data/entrainements.json), en cinq vues : par équipe, par jour, par salle, par entraîneur, vue globale.
// La vue choisie est gardée sur l'appareil ; le jour et la salle choisis restent seulement le temps de la page.
const CLE = 'asa-admin-vue-entr', VUES = VUES_ENTR;
const lue = () => { try { return localStorage.getItem(CLE); } catch { return null; } };
let vue = VUES.includes(lue()) ? lue() : matchMedia('(max-width:699px)').matches ? 'jour' : 'equipe';
let jour = dow(TODAY) >= 1 ? dow(TODAY) : 1, salle = '';

export function entrainements() {
  const el = $('#entr'); if (!el) return;
  document.querySelectorAll('#entSel [data-vue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
  if (!S.ENT) { el.innerHTML = '<p class="empty">Planning des entraînements indisponible.</p>'; return; }
  const st = { vue, jour, salle }, corps = vuesEntr(S.ENT, st, { coachs: true }); salle = st.salle;
  el.innerHTML = `${corps}<p class="note">Source : ${esc(S.ENT.source)}. Les matchs qui tombent sur un de ces créneaux (équipe, entraîneur ou Palais) apparaissent dans Conflits. * selon disponibilité.</p>`;
}

// choix de la vue, du jour ou de la salle (les onglets sont recréés à chaque affichage : on rend le focus à celui qui vient d'être choisi)
document.addEventListener('click', e => {
  const b = e.target.closest('#v-entrainements button[data-vue],#v-entrainements button[data-jour],#v-entrainements button[data-salle]'); if (!b) return;
  if (b.dataset.vue) { vue = b.dataset.vue; try { localStorage.setItem(CLE, vue); } catch { } }
  else if (b.dataset.jour) jour = +b.dataset.jour;
  else salle = b.dataset.salle;
  entrainements();
  const att = b.dataset.vue ? 'data-vue' : b.dataset.jour ? 'data-jour' : 'data-salle', n = document.querySelector('#v-entrainements [' + att + '="' + CSS.escape(b.getAttribute(att)) + '"]'); if (n) n.focus();
});
