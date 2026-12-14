// À exécuter dans un onglet connecté à https://extraction.gesthand.net (session ouverte par une personne,
// qui a coché le « Je ne suis pas un robot »). Récupère les exports « Rencontres à venir » et
// « Rencontres passées » (toutes les semaines), ne garde que les informations sur les matchs, et renvoie
// uniquement les différences avec le planning publié (à appliquer avec scripts/appliquer-import.mjs).
// Aucun nom ni numéro de téléphone d'entraîneur, d'arbitre ou de correspondant ne sort de la page.
(async () => {
  const URLS = {
    up: 'export_csv.php?section=competition&type=rencontre&week=%25&perimetre=0&csv',
    past: 'export_csv.php?section=competition&type=rencontre&joue=1&week=%25&perimetre=0&csv'
  };
  const pad = n => String(n).padStart(2, '0');
  const parse = txt => { // CSV séparé par des points-virgules, champs éventuellement entre guillemets
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ';') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
      else f += c;
    }
    if (f || row.length) { row.push(f); if (row.some(x => x.trim())) rows.push(row); }
    return rows;
  };
  const nk = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const date = s => { s = (s || '').trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]); m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; };
  const heure = s => { const m = (s || '').match(/(\d{1,2})[:h](\d{2})/); return m ? pad(m[1]) + ':' + m[2] : ''; };
  const out = {};
  for (const [k, u] of Object.entries(URLS)) {
    const r = await fetch(u, { credentials: 'include', cache: 'no-store' });
    // session expirée : Gesthand répond par une erreur 500 vide (constaté le 07/12/2026, moins d'une heure sans activité)
    if (!r.ok) throw new Error(r.status === 500 ? 'session expirée : reconnexion nécessaire' : 'export ' + k + ' : HTTP ' + r.status);
    const b = new Uint8Array(await r.arrayBuffer());
    let t = new TextDecoder('utf-8').decode(b); if (t.includes('�')) t = new TextDecoder('windows-1252').decode(b);
    if (/name="password"|g-recaptcha/i.test(t)) throw new Error('session expirée : reconnexion nécessaire');
    const [h, ...rows] = parse(t), H = h.map(nk), g = (r, n) => (r[H.indexOf(n)] ?? '').trim();
    if (!H.includes('club rec') || !H.includes('competition')) throw new Error('format inattendu pour ' + k);
    out[k] = rows.filter(r => g(r, 'competition')).map(r => ({
      code: g(r, 'code renc'), sem: g(r, 'semaine'), comp: g(r, 'competition'), poule: g(r, 'poule'), j: g(r, 'j'),
      le: date(g(r, 'le')), h: heure(g(r, 'horaire')), rec: g(r, 'club rec'), vis: g(r, 'club vis'),
      ...(k === 'past' ? { scr: g(r, 'sc rec'), scv: g(r, 'sc vis') } : { salle: g(r, 'nom salle'), adr: g(r, 'adresse salle'), cp: g(r, 'cp'), ville: g(r, 'ville') })
    }));
  }
  // Comparaison avec le planning publié : seules les différences sortent de la page.
  // Adresse du site : copie de SITE (assets/reglages.js), ce script ne pouvant rien importer. À changer aussi en cas de nouvelle adresse.
  const pub = await fetch('https://asa-maisons-alfort-handball.github.io/planning/data/planning.json?t=' + Date.now()).then(r => r.json());
  const diff = (a, b) => {
    const A = new Map(a.map(m => [m.code, m])), B = new Map(b.map(m => [m.code, m])), r = { ajout: [], retrait: [], modif: [] };
    for (const [c, m] of B) { const x = A.get(c); if (!x) r.ajout.push(m); else if (Object.keys(m).some(k => (x[k] ?? '') !== (m[k] ?? ''))) r.modif.push(m); }
    for (const c of A.keys()) if (!B.has(c)) r.retrait.push(c);
    return r;
  };
  return JSON.stringify({ up: diff(pub.up, out.up), past: diff(pub.past, out.past), total: { up: out.up.length, past: out.past.length } });
})()
