// File d'attente des modifications faites quand GitHub est injoignable. Sans dépendance au navigateur : testable.
//  base    : dernière copie lue sur GitHub de chaque fichier (texte brut, ou null si le fichier n'existe pas)
//  attente : fichiers modifiés depuis, en attente d'envoi ({ files: { chemin: objet }, msgs: [...], at })
const KEY = 'asa-admin-hors-ligne';
export const ser = o => JSON.stringify(o, null, 1) + '\n'; // même mise en forme que celle écrite sur GitHub

export function createQueue(storage) {
  let st = { base: {}, attente: null, sync: '' };
  try { const j = JSON.parse(storage.getItem(KEY)); if (j && j.base) st = { base: j.base, attente: j.attente || null, sync: j.sync || '' }; } catch { }
  const save = () => storage.setItem(KEY, JSON.stringify(st));
  const soft = () => { try { save(); } catch { } };  // copie de référence : si le stockage est plein, on continue sans
  return {
    has: p => p in st.base,
    complete: paths => paths.every(p => p in st.base),
    remember(p, text) { st.base[p] = text; soft(); },
    synced() { st.sync = new Date().toISOString(); soft(); },
    syncedAt: () => st.sync,
    // contenu local d'un fichier : la version en attente si elle existe, sinon la dernière copie lue ; undefined si jamais lu
    read(p) {
      if (st.attente && p in st.attente.files) return st.attente.files[p];
      const t = st.base[p]; return t == null ? undefined : JSON.parse(t);
    },
    queue(files, message) {
      const prev = st.attente;
      const a = { files: { ...(prev ? prev.files : {}) }, msgs: [...(prev ? prev.msgs : [])], at: prev ? prev.at : new Date().toISOString() }; // copie : rien ne change si l'écriture échoue
      for (const [p, o] of Object.entries(files)) a.files[p] = JSON.parse(JSON.stringify(o));
      a.msgs.push(String(message).split('\n')[0]);
      st.attente = a;
      try { save(); } catch { st.attente = prev; throw new Error('Impossible de garder la modification sur cet appareil (stockage plein ou refusé par le navigateur)'); }
    },
    attente: () => st.attente,
    count: () => st.attente ? st.attente.msgs.length : 0,
    // fichiers dont la version en ligne n'est plus celle sur laquelle on a travaillé ; current : { chemin: texte | null }
    conflicts(current) { return Object.keys(st.attente ? st.attente.files : {}).filter(p => (st.base[p] ?? null) !== (current[p] ?? null)); },
    sent() { if (st.attente) for (const [p, o] of Object.entries(st.attente.files)) st.base[p] = ser(o); st.attente = null; st.sync = new Date().toISOString(); soft(); },
    discard() { st.attente = null; soft(); }
  };
}
