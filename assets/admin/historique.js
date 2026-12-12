import { esc } from '../model.js';
import { $, S } from './core.js';

export function historique() {
  const ago = iso => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? 'il y a moins d\'une heure' : h < 48 ? 'il y a ' + Math.round(h) + ' h' : 'il y a ' + Math.round(h / 24) + ' jours'; };
  $('#histNow').textContent = S.HIST.length ? 'Dernier import ' + ago(S.HIST[0].at) + '.' : 'Aucun import enregistré.';
  $('#histList').innerHTML = S.HIST.map(i => `<tr><td>${esc(new Date(i.at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(i.source)}</td><td class="num">${i.up}</td><td class="num">${i.past}</td><td class="num">${i.changes}</td><td class="num">${i.results}</td></tr>`).join('');
}
