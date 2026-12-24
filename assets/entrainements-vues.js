// Entraînements : ce que les deux sites partagent (les cinq vues, et le regroupement par entraîneur).
// Les vues de l'admin sont dans admin/entrainements-vues.js, celles du site public dans entrainements-public.js.
export const VUES_ENTR = ['equipe', 'jour', 'salle', 'coach', 'globale'];

// Un créneau partagé par deux groupes (École de hand et Prim Hand) ne fait qu'une entrée
export function parCoach(plat) {
  const M = new Map();
  for (const c of plat) for (const n of c.coachs) {
    if (!M.has(n)) M.set(n, []);
    const l = M.get(n), x = l.find(y => y.j === c.j && y.t0 === c.t0 && y.t1 === c.t1 && y.s === c.s);
    if (x) x.groupes.push(c); else l.push({ j: c.j, t0: c.t0, t1: c.t1, s: c.s, groupes: [c] });
  }
  return [...M].map(([nom, cr]) => {
    cr.sort((a, b) => a.j - b.j || a.t0 - b.t0);
    // deux groupes différents le même jour, à une heure d'écart au plus
    const enchaine = cr.slice(1).map((b, i) => [cr[i], b]).filter(([a, b]) => a.j === b.j && b.t0 - a.t1 <= 60 && a.groupes[0].label !== b.groupes[0].label);
    return { nom, cr, enchaine };
  });
}
