// Bandeau « hors ligne » et envoi des modifications gardées sur cet appareil.
import { esc } from '../model.js';
import { $, BRANCH, Q, net, app, say, gh, commitOnline, unreachable } from './core.js';

let conflit = null; // fichiers modifiés en ligne depuis la dernière synchro, en attente du choix de l'utilisateur
const NOMS = { 'data/planning.json': 'le planning', 'data/changes.json': 'les changements du dernier import', 'data/settings.json': 'les réglages (salles, conflits, envois)', 'data/imports.json': 'l\'historique des imports', 'data/bilans.json': 'l\'archive des bilans', 'data/journal.json': 'le journal des changements' };

export function banner() {
  const el = $('#hl'), A = Q.attente(), n = Q.count();
  if (!net.off && !A) { el.hidden = true; el.innerHTML = ''; return; }
  const sync = Q.syncedAt() ? new Date(Q.syncedAt()).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  let h;
  if (conflit) {
    h = `<p><b>Attention :</b> ${conflit.map(p => esc(NOMS[p] || p)).join(', ')} ${conflit.length > 1 ? 'ont' : 'a'} été modifié${conflit.length > 1 ? 's' : ''} en ligne depuis ta dernière connexion (par quelqu'un d'autre, ou depuis un autre appareil). Rien n'a été envoyé.</p>
    <div class="hl-b"><button class="btn" id="hlForce" type="button">Envoyer quand même (remplace la version en ligne)</button><button class="btn" id="hlDrop" type="button">Abandonner mes modifications</button></div>`;
  } else if (A) {
    h = `<p><b>${net.off ? 'Hors ligne. ' : ''}${n} modification${n > 1 ? 's' : ''} en attente d'envoi</b>, gardée${n > 1 ? 's' : ''} sur cet appareil :</p>
    <ul>${A.msgs.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
    <div class="hl-b"><button class="btn pri" id="hlSend" type="button">Envoyer à GitHub</button></div>`;
  } else {
    h = `<p><b>Hors ligne.</b> Tu peux continuer à travailler : les modifications sont gardées sur cet appareil et s'enverront ensuite en un clic. Les données Gesthand sont celles de la dernière connexion${sync ? ' (' + esc(sync) + ')' : ''}.</p>
    <div class="hl-b"><button class="btn" id="hlRetry" type="button">Réessayer la connexion</button></div>`;
  }
  el.innerHTML = h; el.hidden = false;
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
    say(unreachable(e) ? 'Toujours pas de connexion avec GitHub. Tes modifications restent sur cet appareil.' : 'Envoi refusé par GitHub (' + e.status + '). Vérifie que ton jeton n\'a pas expiré ; tes modifications restent sur cet appareil.');
  }
}

document.addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'hlSend') envoyer(false);
  else if (id === 'hlForce') envoyer(true);
  else if (id === 'hlDrop') { if (confirm('Abandonner les modifications faites hors ligne ? Elles seront perdues.')) { Q.discard(); conflit = null; location.reload(); } }
  else if (id === 'hlRetry') location.reload();
});
addEventListener('online', () => { if (net.off) say(Q.count() ? 'La connexion est revenue : clique sur « Envoyer à GitHub ».' : 'La connexion est revenue : clique sur « Réessayer la connexion ».'); });
