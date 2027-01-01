// Bandeau « hors ligne » et envoi des modifications gardées sur cet appareil.
import { esc, maj } from '../model.js';
import { JETONS } from './socle.js';
import { $, BRANCH, Q, net, app, say, bloque, gh, commitOnline, unreachable } from './core.js';

let conflit = null; // fichiers modifiés en ligne depuis la dernière synchro, en attente du choix de l'utilisateur
const NOMS = { 'data/planning.json': 'le planning', 'data/changes.json': 'les changements du dernier import', 'data/settings.json': 'les réglages (salles, conflits, envois)', 'data/imports.json': 'l\'historique des imports', 'data/bilans.json': 'l\'archive des bilans', 'data/journal.json': 'le journal des changements', 'data/entrainements.json': 'les créneaux d\'entraînement' };

export function banner() {
  const el = $('#hl'), A = Q.attente(), n = Q.count();
  if (!net.off && !A) { el.hidden = true; el.innerHTML = ''; return; }
  const sync = Q.syncedAt() ? new Date(Q.syncedAt()).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  const garde = `${n} modification${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''} sur cet appareil`, liste = A ? `<ul>${A.msgs.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '';
  const mes = (cl, texte, boutons) => `<div class="a-mes${cl}"><div><p>${texte}</p>${liste}</div>${boutons}</div>`;
  el.innerHTML = conflit
    ? mes(' a-rouge', `<b>Rien n'a été envoyé.</b> ${esc(maj(conflit.map(p => NOMS[p] || p).join(', ')))} ${conflit.length > 1 ? 'ont' : 'a'} changé en ligne depuis ta dernière connexion.`, '<button class="btn" id="hlDrop" type="button">Abandonner mes modifications</button><button class="btn" id="hlForce" type="button">Remplacer la version en ligne</button>')
    : A ? mes('', `<b>${net.off ? 'Hors ligne.' : 'À envoyer.'}</b> ${garde} :`, '<button class="btn pri" id="hlSend" type="button">Envoyer à GitHub</button>')
      : mes('', `<b>Hors ligne.</b> Tu peux continuer, tout est gardé sur cet appareil.${sync ? ' Données du ' + esc(sync) + '.' : ''}`, '<button class="btn" id="hlRetry" type="button">Réessayer</button>');
  el.hidden = false;
}
app.banner = banner;

export async function envoyer(force) {
  const A = Q.attente(); if (!A) return;
  const b = $('#hlSend') || $('#hlForce'); if (b) { b.disabled = true; b.textContent = 'Envoi…'; }
  try {
    if (!force) {
      const cur = {};
      for (const p of Object.keys(A.files)) { try { cur[p] = await gh('/contents/' + p + '?ref=' + BRANCH, { raw: true }); } catch (e) { if (e.status === 404) cur[p] = null; else throw e; } }
      const bad = Q.conflicts(cur);
      if (bad.length) { conflit = bad; banner(); return; }
    }
    const n = Q.count();
    await commitOnline(A.files, 'Modifications faites hors ligne (' + n + ')\n\n- ' + A.msgs.join('\n- '), true);
    Q.sent(); conflit = null; net.off = false;
    await app.reload();
    say('Envoyé : le site sera à jour d\'ici une à deux minutes.');
  } catch (e) {
    banner();
    if (unreachable(e)) bloque('Toujours pas de connexion avec GitHub.', 'Tes modifications restent sur cet appareil.', { orange: true });
    else bloque('Envoi impossible.', 'GitHub ' + e.status + '. Vérifie que ton jeton n\'a pas expiré ; tes modifications restent sur cet appareil.', { b: JETONS });
  }
}

document.addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'hlSend') envoyer(false);
  else if (id === 'hlForce') envoyer(true);
  else if (id === 'hlDrop') { if (confirm('Abandonner les modifications faites hors ligne ? Elles seront perdues.')) { Q.discard(); conflit = null; location.reload(); } }
  else if (id === 'hlRetry') location.reload();
});
addEventListener('online', () => { if (net.off) say(Q.count() ? 'La connexion est revenue : clique sur « Envoyer à GitHub ».' : 'La connexion est revenue : clique sur « Réessayer ».'); });
