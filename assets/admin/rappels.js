import { rappelJeton, rappelConges, sauvegardeEnRetard, CONGES, esc, maj } from '../model.js';
import { ICO } from '../ui.js';
import { JETONS, bloc, vide } from './socle.js';
import { nb } from './changements.js';
import { $, TODAY, S, JETON_EXPIRE, ETAT, SAUVEGARDES, app } from './core.js';

const jjmmaaaa = d => d.split('-').reverse().join('/');

// Lit les dates dans le dépôt d'état (public : le jeton actuel suffit). S.SAUV reste null si on ne peut pas savoir
// (hors ligne, erreur de GitHub) : pas d'alerte dans ce cas. Un fichier absent vaut « jamais signalée ».
export async function lireSauvegardes() {
  try {
    S.SAUV = await Promise.all(SAUVEGARDES.map(async s => {
      const r = await fetch('https://api.github.com/repos/' + ETAT + '/contents/' + s.f, { cache: 'no-store', headers: { Authorization: 'Bearer ' + S.TOKEN, Accept: 'application/vnd.github.raw+json' } });
      if (r.status === 404) return { ...s, date: null };
      if (!r.ok) throw new Error('GitHub ' + r.status);
      const t = (await r.text()).trim();
      return { ...s, date: /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null };
    }));
  } catch { S.SAUV = null; }
  sauvegardes(); app.accueil(); // l'accueil affiche aussi l'état des sauvegardes
}

/* ---------- rappels techniques : lignes de « Maintenant » sur l'Accueil ---------- */
// Chaque rappel : { k, titre, quand, texte, boutons }
export function rappels(jour = TODAY, expiration = JETON_EXPIRE, conges = CONGES, sauv = S.SAUV) {
  const R = [], ext = { attr: 'target="_blank" rel="noopener"' };
  R.push(...(sauv || []).filter(s => sauvegardeEnRetard(jour, s.date)).map(s => ({ k: 'sauv-' + s.f, titre: 'Vérifier la sauvegarde ' + s.nom, quand: 'Aujourd\'hui',
    texte: (s.date ? 'Dernière réussite le ' + jjmmaaaa(s.date) + ', il y a plus de 8 jours.' : 'Aucune réussite signalée.') + ' Dépôt ' + s.depot + '.', boutons: [{ t: 'Voir les passages', href: 'https://github.com/' + s.depot + '/actions', ...ext }] })));
  const j = rappelJeton(jour, expiration), le = jjmmaaaa(expiration);
  if (j) R.push({ k: 'jeton', titre: 'Renouveler le jeton GitHub', quand: j.expire ? 'Date dépassée (' + le + ')' : 'Avant le ' + le,
    texte: j.expire ? 'Si le jeton a déjà été renouvelé, il reste à mettre à jour la date de ce rappel.' : 'Après cette date, l\'admin ne pourra plus rien enregistrer. Renouvelle le jeton, reconnecte-toi avec le nouveau, puis fais mettre à jour la date de ce rappel.',
    boutons: [{ ...JETONS }] });
  // vacances scolaires de la saison suivante à reporter dans le PDF du calendrier (CONGES, assets/reglages.js)
  const v = rappelConges(jour, conges);
  if (v) R.push({ k: 'conges', titre: 'Ajouter les vacances scolaires ' + v + ' au PDF', quand: 'Aujourd\'hui',
    texte: 'Le PDF affiche les vacances (zone C) et les jours fériés de chaque semaine. Ceux de la saison ' + v + ' ne sont pas encore notés : fais compléter la liste CONGES dans assets/reglages.js.', boutons: [] });
  return R;
}

/* ---------- « Sauvegardes » de l'onglet Historique ---------- */
export function sauvegardes() {
  const depuis = d => Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5);
  const z = $('#histSauv'); if (!z) return;
  z.innerHTML = S.SAUV ? bloc(S.SAUV.map(s => { const n = s.date ? depuis(s.date) : null, ok = !sauvegardeEnRetard(TODAY, s.date);
    return `<div class="a-lg a-sa ${ok ? 'a-ok' : 'a-verif'}">${ok ? ICO.ok : '<i></i>'}<span>${esc(maj(s.nom.replace('du ', '')))}</span><small>${n === null ? 'jamais signalée' : n <= 0 ? 'aujourd\'hui' : 'il y a ' + nb(n, 'jour')}</small></div>`; }).join('')) : vide('État des sauvegardes automatiques : non lu (hors ligne ?).');
}
