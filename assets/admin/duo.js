// Liste à gauche, fiche à droite (panneau du bas sur téléphone) : sélection commune à l'Accueil, À conclure et Démarches.
// Une ligne qui a une fiche porte data-k ; l'onglet réécrit la liste et le contenu de la fiche, jamais l'élément <aside>.
import { montrerFiche, fermerPanneau } from './socle.js';
import { $ } from './core.js';

// Clé d'une échéance repliée, pour la rouvrir après un enregistrement. Deux sections peuvent avoir le même titre de repli
// (« Afficher » dans Démarches) : le titre de la section en fait partie.
export const cleRepli = d => (d.closest('.a-sec')?.querySelector('h2')?.textContent || '') + '|' + d.querySelector('summary b').textContent;

export function duo(nom, titre) {
  let sel = null, fiches = new Map(), defaut = null, branche = false;
  const ouverts = new Set(), liste = () => $('#' + nom + 'L'), aside = () => $('#' + nom + 'F');
  function fiche() {
    const a = aside(), f = fiches.get(sel);
    a.innerHTML = f ? f() : ''; a.classList.toggle('a-sans', !f);
    for (const l of liste().querySelectorAll('[data-k]')) if (l.dataset.k === sel) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
  }
  // voir : ouvrir l'échéance repliée qui contient la ligne choisie
  function voir() {
    const d = liste().querySelector('[data-k][aria-current="true"]')?.closest('details');
    if (d) { d.open = true; ouverts.add(cleRepli(d)); }
  }
  function brancher() {
    if (branche) return; branche = true;
    liste().addEventListener('click', e => {
      const l = e.target.closest('button[data-k]'); if (!l) return;
      sel = l.dataset.k; fiche(); aside().scrollTop = 0; montrerFiche(aside(), titre);
    });
    liste().addEventListener('toggle', e => { const d = e.target; if (d.matches('details')) ouverts[d.open ? 'add' : 'delete'](cleRepli(d)); }, true);
  }
  return {
    get sel() { return sel; },
    // choisir une ligne depuis le code (après « Décidé », depuis un autre onglet)
    // une clé sans fiche (date passée, absente de la liste) laisse la sélection en place
    choisir(k, { montre = false } = {}) { if (fiches.size && !fiches.has(k)) return; sel = k; if (!liste() || !fiches.size) return; fiche(); voir(); if (montre) { aside().scrollTop = 0; montrerFiche(aside(), titre); } },
    rafraichir: () => fiche(),
    // F : clé -> fonction qui rend le HTML de la fiche ; premier : clé choisie par défaut
    montrer(html, F, premier) {
      brancher();
      const l = liste(), perdu = sel !== null && !F.has(sel), ac = document.activeElement, dansListe = ac && l.contains(ac) && ac.dataset.k, dansFiche = ac && aside().contains(ac);
      fiches = F; defaut = premier;
      if (!F.has(sel)) sel = defaut;
      l.innerHTML = html;
      for (const d of l.querySelectorAll('details')) if (ouverts.has(cleRepli(d))) d.open = true;
      fiche();
      if (perdu) { voir(); if (aside().closest('#panneau')) fermerPanneau(); }
      if (dansListe) l.querySelector('[data-k="' + CSS.escape(dansListe) + '"]')?.focus({ preventScroll: true });
      else if (dansFiche) aside().querySelector('.btn')?.focus({ preventScroll: true });
    }
  };
}
