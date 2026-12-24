import { VUES_ENTR } from '../entrainements-vues.js';
import { vuesEntr } from './entrainements-vues.js';
import { vide } from './socle.js';
import { $, S, app } from './core.js';

// Entraînements de la saison (data/entrainements.json), en cinq vues (entrainements-vues.js). La vue choisie est gardée sur l'appareil.
const CLE = 'asa-admin-vue-entr';
const lue = () => { try { return localStorage.getItem(CLE); } catch { return null; } };
let vue = VUES_ENTR.includes(lue()) ? lue() : matchMedia('(max-width:699px)').matches ? 'jour' : 'equipe';
export const vueEntr = () => vue;

export function entrainements() {
  const el = $('#entr'); if (!el) return;
  document.querySelectorAll('#entSel [data-vue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
  el.innerHTML = S.ENT ? vuesEntr(S.ENT, vue) : vide('Planning des entraînements indisponible.');
}

$('#entSel').addEventListener('click', e => {
  const b = e.target.closest('button[data-vue]'); if (!b) return;
  vue = b.dataset.vue; try { localStorage.setItem(CLE, vue); } catch { }
  entrainements(); app.etat();
});
