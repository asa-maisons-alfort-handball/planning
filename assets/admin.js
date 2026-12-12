import { sty, CONTRAINTES, aContacter, nice, withExt, keepPlaces, PLAGES, shade, esc, enrich, today, add, monOf, wkOf, wkLabel, dow, fd, fds, hm, fh, mn, pad, analyse, diff, waText, JOURS, hh, crTxt } from './model.js';
import { chip, ha } from './ui.js';

const OWNER = 'asa-maisons-alfort-handball', REPO = 'planning', BRANCH = 'main';
const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
const $ = s => document.querySelector(s);
const TODAY = today();
let TOKEN = null, ST = { up: [], past: [] }, CH = { at: '', items: [], results: [] }, HIST = [], IND = [], PRETS = [], RES = [], UP = [], AN = null, PENDING = null, EXT = {}, ENT = null, N2S = null, MAIR = null, COA = null;

/* ---------- GitHub ---------- */
async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + path, {
    method: opt.method || 'GET', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + TOKEN, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  return opt.raw ? r.text() : r.json();
}
const readJson = async (p, dflt) => { try { return JSON.parse(await gh('/contents/' + p + '?ref=' + BRANCH, { raw: true })); } catch (e) { if (e.status === 404) return dflt; throw e; } };
async function commit(files, message) { // un seul commit pour plusieurs fichiers
  const ref = await gh('/git/ref/heads/' + BRANCH), base = ref.object.sha;
  const c = await gh('/git/commits/' + base);
  const tree = await gh('/git/trees', { method: 'POST', body: { base_tree: c.tree.sha, tree: Object.entries(files).map(([path, o]) => ({ path, mode: '100644', type: 'blob', content: JSON.stringify(o, null, 1) + '\n' })) } });
  const nc = await gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [base] } });
  await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: nc.sha } });
}

// contenu complet de data/settings.json (chaque enregistrement le réécrit en entier)
const stOut = (o = {}) => ({ indispos: IND, prets: PRETS, resolus: RES, ...(N2S ? { n2Envoye: N2S } : {}), ...(MAIR ? { mairie: MAIR } : {}), ...(COA ? { coachs: COA } : {}), ...o });

/* ---------- connexion ---------- */
const store = { get() { try { return localStorage.getItem('asa-admin-token'); } catch { return null; } }, set(v) { try { v ? localStorage.setItem('asa-admin-token', v) : localStorage.removeItem('asa-admin-token'); } catch { } } };
async function login(tok, remember) {
  TOKEN = tok;
  const repo = await gh('');
  if (!repo.permissions || !repo.permissions.push) { const e = new Error('droits'); e.status = 403; throw e; }
  if (remember) store.set(tok);
  $('#login').hidden = true; $('#app').hidden = false;
  await load();
}
$('#loginF').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginMsg').textContent = 'Vérification…';
  try { await login($('#tok').value.trim(), $('#remember').checked); }
  catch (err) { TOKEN = null; $('#loginMsg').textContent = err.status === 401 ? 'Ce jeton n\'est pas valide ou a expiré.' : err.status === 403 || err.status === 404 ? 'Ce jeton ne donne pas le droit de modifier le projet planning.' : 'Connexion impossible : ' + err.message; }
});
document.querySelectorAll('.logout').forEach(b => b.addEventListener('click', e => { e.preventDefault(); store.set(null); TOKEN = null; location.hash = ''; location.reload(); }));

async function load() {
  say('Chargement des données…');
  const [p, c, s, h] = await Promise.all([readJson('data/planning.json', { up: [], past: [] }), readJson('data/changes.json', { at: '', items: [], results: [] }), readJson('data/settings.json', { indispos: [] }), readJson('data/imports.json', { imports: [] })]);
  ST = p; CH = c; IND = s.indispos || []; PRETS = s.prets || []; RES = s.resolus || []; N2S = s.n2Envoye || null; MAIR = s.mairie || null; COA = s.coachs || null; HIST = h.imports || [];
  // matchs lus sur ffhandball.fr à la publication du site (R1 programmée par Saint-Maur) : lecture seule
  try { const r = await fetch('data/ffhb.json', { cache: 'no-cache' }); EXT = r.ok ? await r.json() : {}; } catch { EXT = {}; }
  try { const r = await fetch('data/entrainements.json', { cache: 'no-cache' }); ENT = r.ok ? await r.json() : null; } catch { ENT = null; }
  say(''); render();
}

/* ---------- import ---------- */
let XL = null;
function loadXL() { if (XL) return XL; XL = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/xlsx.full.min.js'; /* SheetJS 0.18.5, hébergé sur le site */ s.onload = () => ok(window.XLSX); s.onerror = () => { XL = null; ko(new Error('lib')); }; document.head.appendChild(s); }); return XL; }
const nk = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
function cd(v) { if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate()); const s = String(v || '').trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]); m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
function ch(v) { if (v instanceof Date) return pad(v.getHours()) + ':' + pad(v.getMinutes()); if (typeof v === 'number' && v < 1) return hm(Math.round(v * 1440)); const t = mn(v); return t == null ? '' : hm(t); }
const sv = v => String(v ?? '').trim();
async function readFile(f) {
  const X = await loadXL(); const buf = await f.arrayBuffer(); let wb;
  if (/\.csv$/i.test(f.name)) {
    let txt = new TextDecoder('utf-8').decode(buf); if (txt.includes(String.fromCharCode(65533))) txt = new TextDecoder('windows-1252').decode(buf);
    const h = txt.split('\n')[0]; wb = X.read(txt, { type: 'string', FS: (h.match(/;/g) || []).length > (h.match(/,/g) || []).length ? ';' : ',', raw: true });
  } else wb = X.read(buf, { type: 'array', cellDates: true });
  for (const n of wb.SheetNames) {
    const rows = X.utils.sheet_to_json(wb.Sheets[n], { defval: '', raw: true }); if (!rows.length) continue;
    const R = rows.map(r => { const o = {}; for (const k in r) o[nk(k)] = r[k]; return o; });
    if (!('club rec' in R[0]) || !('competition' in R[0])) continue;
    const past = 'sc rec' in R[0];
    // On ne garde que les informations sur les matchs : aucun nom ni numéro de personne.
    const out = R.filter(r => r.competition).map(r => ({
      code: sv(r['code renc']), sem: sv(r.semaine), comp: sv(r.competition), poule: sv(r.poule), j: sv(r.j), le: cd(r.le), h: ch(r.horaire), rec: sv(r['club rec']), vis: sv(r['club vis']),
      ...(past ? { scr: sv(r['sc rec']), scv: sv(r['sc vis']) } : { salle: sv(r['nom salle']), adr: sv(r['adresse salle']), cp: sv(r.cp), ville: sv(r.ville) })
    }));
    return { past, out };
  }
  throw new Error('format');
}
async function onFiles(files) {
  if (!files.length) return;
  $('#prev').innerHTML = '<div class="prev">Lecture des fichiers…</div>';
  try {
    let nu = null, np = null; for (const f of files) { const r = await readFile(f); if (r.past) np = r.out; else nu = r.out; }
    const d = diff(ST.up, nu || ST.up, ST.past, np), at = new Date().toISOString();
    PENDING = { planning: { up: nu || ST.up, past: keepPlaces(ST.up, ST.past, np || ST.past), importedAt: at }, changes: { at, items: nu ? d.items : [], results: d.results }, names: files.map(f => f.name) };
    const g = ty => PENDING.changes.items.filter(x => x.ty === ty).length;
    $('#prev').innerHTML = `<div class="prev"><h3 style="font-size:20px">Prêt à publier</h3>
     <p>${nu ? `<b>${nu.length}</b> rencontres à venir` : 'Rencontres à venir : inchangées'} · ${np ? `<b>${np.length}</b> rencontres passées` : 'rencontres passées : inchangées'}</p>
     <p>${g('conclu')} nouvelle(s) conclusion(s), ${g('modif')} changement(s) de date ou d'horaire, ${g('nouveau')} nouveau(x) match(s), ${PENDING.changes.results.length} résultat(s).</p>
     ${!nu || !np ? '<p class="note">Un seul des deux fichiers a été déposé : l\'autre partie du planning reste telle qu\'elle est en ligne.</p>' : ''}
     <div class="acts"><button class="btn pri" id="publish">Publier sur le site</button><button class="btn" id="cancel">Annuler</button></div></div>`;
  } catch (err) {
    PENDING = null;
    $('#prev').innerHTML = `<div class="prev">${err.message === 'format' ? 'Ce fichier ne ressemble pas à un export « Rencontres à venir » ou « Rencontres passées » de Gesthand.' : err.message === 'lib' ? 'Impossible de charger le lecteur de fichiers. Réessaie dans un instant.' : 'Lecture impossible : ' + esc(err.message)}</div>`;
  }
}
async function publish() {
  const b = $('#publish'); b.disabled = true; b.textContent = 'Publication…';
  try {
    const entry = { at: PENDING.changes.at, source: 'fichiers', up: PENDING.planning.up.length, past: PENDING.planning.past.length, changes: PENDING.changes.items.length, results: PENDING.changes.results.length };
    const hist = [entry, ...HIST].slice(0, 100);
    await commit({ 'data/planning.json': PENDING.planning, 'data/changes.json': PENDING.changes, 'data/imports.json': { imports: hist } }, 'Import Gesthand du ' + new Date().toLocaleString('fr-FR') + '\n\nFichiers : ' + PENDING.names.join(', '));
    ST = PENDING.planning; CH = PENDING.changes; HIST = hist; PENDING = null; render();
    $('#prev').innerHTML = `<div class="prev"><h3 style="font-size:20px">Publié</h3><p>Le site et les agendas seront à jour d'ici une à deux minutes. Le message pour les coachs est prêt dans l'onglet « Communication ».</p><div class="acts"><a class="btn pri" href="#communication">Voir le message</a></div></div>`;
  } catch (err) { b.disabled = false; b.textContent = 'Publier sur le site'; say('Publication refusée par GitHub (' + err.message + '). Vérifie que ton jeton n\'a pas expiré.'); }
}
const drop = $('#drop');
$('#file').addEventListener('change', e => { onFiles([...e.target.files]); e.target.value = ''; });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); onFiles([...e.dataTransfer.files]); });

/* ---------- indisponibilités ---------- */
// Disponibilités des salles : indisponibilités du Palais (indispos) et créneaux prêtés aux Juilliottes (prets). Les dates passées sont retirées à chaque enregistrement.
async function saveDisp(ind, prets, what) {
  ind = ind.filter(i => i.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d)); prets = prets.filter(i => i.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d));
  try { await commit({ 'data/settings.json': stOut({ indispos: ind, prets }) }, 'Disponibilités des salles : ' + what); IND = ind; PRETS = prets; render(); say('Enregistré. Le site sera à jour d\'ici une à deux minutes.'); }
  catch (err) { say('Enregistrement refusé par GitHub (' + err.message + ').'); }
}
const juiF = () => { const j = $('#indS').value === 'jui'; $('#indDe').value = j ? ($('#indDe').value || '13:00') : ''; document.querySelectorAll('.fld.jo').forEach(x => { x.hidden = false; }); $('#lDe').textContent = j ? 'De' : 'De (facultatif)'; };
$('#indS').addEventListener('change', juiF);
$('#indForm').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#indD').value; if (!d) return;
  if ($('#indS').value === 'pds') { const m = $('#indM').value.trim() || 'Indisponible', de = $('#indDe').value || null, a = de ? $('#indA').value || null : null; await saveDisp(IND.filter(i => i.d !== d).concat([de ? { d, m, de, a } : { d, m }]), PRETS, 'Palais indisponible le ' + d); }
  else { const de = $('#indDe').value || '13:00', a = $('#indA').value || null, m = $('#indM').value.trim(); await saveDisp(IND, PRETS.filter(i => i.d !== d).concat([{ d, s: 'Juilliottes', de, a, m }]), 'Juilliottes prêtées le ' + d); }
  $('#indForm').reset(); juiF();
});
const atJ = m => m.home && !m.pds && /juilliott/i.test(m.salle || '');
const mins = s => { const [h, mi] = String(s).split(':').map(Number); return h * 60 + (mi || 0); };
const pretOf = d => PRETS.find(p => p.d === d);
const couvre = m => { const p = pretOf(m.le); return !!p && m.t >= mins(p.de) && (!p.a || m.t + m.dur <= mins(p.a)); };

/* ---------- affichage ---------- */
function say(t) { const m = $('#msg'); m.textContent = t; m.classList.toggle('on', !!t); }
function figs() {
  const A = AN.A, C = conflitsOuverts(), nX = Object.values(C).reduce((n, l) => n + l.length, 0);
  $('#figs').innerHTML = `<div class="fig1 ${A.todo.length ? 'hot' : ''}"><b>${A.todo.length}</b><span>matchs à domicile<br class="dbr"> à conclure</span></div>
  <div class="fig1 ${nX ? 'hot' : ''}"><b>${nX}</b><span>conflits<br class="dbr"> (salles, horaires, entraîneurs)</span></div>
  <div class="fig1"><b>${A.wait.length}</b><span>déplacements en attente<br class="dbr"> de l'adversaire</span></div>`;
  $('#nAl').textContent = A.todo.length || ''; $('#nCf').textContent = nX || '';
  const whoT = ST.importedAt ? 'Dernier import : ' + new Date(ST.importedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'Aucun import pour l\'instant'; document.querySelectorAll('#who,.who2').forEach(e => { e.textContent = whoT; });
}
const sansPret = () => UP.filter(m => atJ(m) && m.dated && m.le >= TODAY && !couvre(m));
function alertes() {
  const A = AN.A, line = (m, extra, act) => `<div class="it"><div class="what">${chip(m.k, m.team)} ${ha(m)} ${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b><small>${m.dated ? fd(m.le) + ' à ' + hm(m.t) + ' · ' : 'semaine ' + esc(m.wk.slice(5)) + ' · '}${esc(m.kind)} ${esc(m.poule)} · code ${esc(m.code)}${extra ? ' · ' + extra : ''}</small></div><div class="act">${act || ''}</div></div>`;
  const sec = (t, n, note, body) => n ? `<div class="al"><h3>${t}<small>${n}</small></h3>${note ? `<p class="note">${note}</p>` : ''}${body}</div>` : '';
  const todo = A.todo.map(m => { const s = AN.sug[m.code]; const txt = s ? `${m.code} ; ${s.d.split('-').reverse().join('/')} ; ${hm(s.t)} ; Palais des Sports` : '';
    const ac = aContacter(m), dl = add(add(monOf(m.wk), 5), -21), urg = dl <= add(TODAY, 7); // date limite de saisie estimée : 3 semaines avant le match (à confirmer dans Gesthand)
    return line(m, [s && s.note ? esc(s.note) : '', `<span${urg ? ' style="color:#b4540f;font-weight:700"' : ''}>à conclure avant le ${fds(dl)}${dl < TODAY ? ' (dépassé)' : ''}</span>`].filter(Boolean).join(' · ') + (ac ? '<br><b style="color:#b4540f">' + esc(ac) + '</b>' : ''), s ? `<span class="prop">${fds(s.d)} · ${hm(s.t)}</span><button class="cp" data-copy="${esc(txt)}">Copier</button>` : '<span class="tag t-todo">Pas de créneau libre ce week-end</span>'); }).join('');
  $('#alerts').innerHTML = (sec('À conclure par nous', A.todo.length, 'Matchs à domicile sans date ni horaire. Le créneau proposé respecte le règlement de la catégorie, les plages du Palais des Sports, les indisponibilités et les matchs déjà fixés. C\'est une proposition de départ : la décision revient au coach, au-delà du règlement. La date limite de saisie est estimée à trois semaines avant le match, en attendant de la lire dans Gesthand. « Copier » donne une ligne code ; date ; heure ; salle à reporter dans Gesthand.', todo)
    + sec('Déplacements en attente de l\'adversaire', A.wait.length, 'C\'est au club qui reçoit de conclure. À relancer s\'ils approchent.', A.wait.map(m => line(m)).join(''))) || '<p class="empty">Rien à conclure.</p>';
  const C = conflitsOuverts(), bt = c => `<button class="cp" data-res="${esc(c.k)}" data-d="${esc(c.desc)}" data-ty="${c.ty}">Résolu</button>`, rows = l => l.map(c => line(c.m, c.extra, bt(c))).join('');
  const hist = RES.length ? `<div class="al"><h3>Conflits résolus<small>${RES.length}</small></h3><p class="note">Gardés ici pour mémoire. « Rouvrir » le remet dans la liste des conflits.</p>${[...RES].sort((x, y) => (y.at || '').localeCompare(x.at || '')).map(r => `<div class="it"><div class="what">${esc(r.desc)}<small>${esc(CT[r.ty] || '')} · résolu le ${r.at ? fds(r.at) : ''}${r.c ? ' · ' + esc(r.c) : ''}</small></div><div class="act"><button class="cp" data-reopen="${esc(r.k)}">Rouvrir</button></div></div>`).join('')}</div>` : '';
  const open = sec('Contraintes des entraîneurs', C.coach.length, 'Matchs déjà fixés qui tombent sur un entraînement (de l\'équipe, de son entraîneur, ou au Palais), ou qui ne respectent pas une contrainte d\'entraîneur (décrites en tête de assets/model.js).', rows(C.coach))
    + sec('Chevauchements au Palais des Sports', C.clash.length, '', rows(C.clash))
    + sec('Sur une indisponibilité du Palais des Sports', C.ind.length, 'À moins d\'un mois : en discuter avec la mairie et demander le gymnase des Juilliottes (horaires souhaités). Sinon, inversion ou report à demander au club adverse, COC en copie, avec le courrier de la mairie.', rows(C.ind))
    + sec('Aux Juilliottes sans créneau prêté', C.jui.length, 'Match prévu au gymnase des Juilliottes sans créneau prêté par la mairie ce jour-là, ou en dehors du créneau. À noter dans Disponibilités une fois confirmé.', rows(C.jui))
    + sec('Horaire hors règlement', C.rule.length, 'Heures de début autorisées par les instances (tableau Planification).', rows(C.rule))
    + sec('Hors des plages du Palais des Sports', C.plage.length, '', rows(C.plage));
  $('#conflits').innerHTML = (open || (hist ? '<p class="empty">Aucun conflit en cours.</p>' : '<p class="empty">Aucun conflit.</p>')) + hist;
}
// Conflits ouverts (hors ceux déclarés résolus). La clé change si le match change de date ou d'heure : un nouveau conflit réapparaît alors.
const CT = { coach: 'Contrainte d\'entraîneur', clash: 'Chevauchement au Palais', ind: 'Palais indisponible', jui: 'Juilliottes sans créneau prêté', rule: 'Horaire hors règlement', plage: 'Hors des plages du Palais' };
function conflitsOuverts() {
  const A = AN.A, who = m => `${m.team} ${m.home ? 'contre' : 'à'} ${m.opp} · ${fds(m.le)} ${hm(m.t)}`, k = (ty, m, ...x) => [ty, m.code, m.le, m.t, ...x].join('|');
  const mk = (ty, m, extra, x = '', more = '') => ({ ty, m, extra, k: k(ty, m, x), desc: who(m) + more });
  const C = {
    coach: A.coach.map(([m, why]) => mk('coach', m, esc(why), why)),
    clash: A.clash.map(([a, b]) => mk('clash', a, 'chevauche ' + esc(b.team) + ' à ' + hm(b.t), b.code + '|' + b.t, ' / ' + b.team + ' ' + hm(b.t))),
    ind: A.ind.map(m => mk('ind', m, esc((IND.find(i => i.d === m.le) || {}).m || '') + (m.le < add(TODAY, 30) ? ' · <b style="color:#b4540f">moins d\'un mois : demander les Juilliottes</b>' : ''))),
    jui: sansPret().map(m => { const p = pretOf(m.le); return mk('jui', m, p ? 'prêté de ' + p.de + (p.a ? ' à ' + p.a : '') : 'aucun créneau prêté ce jour-là'); }),
    rule: A.rule.map(m => mk('rule', m, '')),
    plage: A.plage.map(m => mk('plage', m, 'fin à ' + hm(m.t + m.dur)))
  };
  for (const t in C) C[t] = C[t].filter(c => !RES.some(r => r.k === c.k));
  return C;
}
async function saveRes(res, what) {
  try { await commit({ 'data/settings.json': stOut({ resolus: res }) }, 'Conflits : ' + what); RES = res; render(); say('Enregistré. Le site sera à jour d\'ici une à deux minutes.'); }
  catch (err) { say('Enregistrement refusé par GitHub (' + err.message + ').'); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-res],[data-resok],[data-resno],[data-reopen]'); if (!t) return;
  if (t.dataset.res) { const act = t.closest('.act'); act.innerHTML = `<input class="rc" type="text" maxlength="200" placeholder="Commentaire (facultatif)" style="min-height:36px;min-width:220px;border:1px solid var(--line);border-radius:8px;padding:0 10px;font-size:14px;background:var(--bg);color:var(--ink)"><button class="cp" data-resok="${esc(t.dataset.res)}" data-d="${esc(t.dataset.d)}" data-ty="${esc(t.dataset.ty)}">Valider</button><button class="cp" data-resno="1">Annuler</button>`; act.style.flexWrap = 'wrap'; act.querySelector('input').focus(); }
  else if (t.dataset.resno) render();
  else if (t.dataset.resok) { const c = t.closest('.act').querySelector('input').value.trim(); saveRes(RES.filter(r => r.k !== t.dataset.resok).concat([{ k: t.dataset.resok, ty: t.dataset.ty, desc: t.dataset.d, at: TODAY, c }]), 'conflit résolu'); }
  else if (t.dataset.reopen) saveRes(RES.filter(r => r.k !== t.dataset.reopen), 'conflit rouvert');
});
const AVEC = Object.entries(CONTRAINTES.filter(c => c.type === 'eviter').reduce((o, c) => ((o[c.avec] = o[c.avec] || []).push(c), o), {}));
function palais() {
  const ind = new Set(IND.filter(i => !i.de).map(i => i.d)), cur = wkOf(TODAY), J = UP.filter(m => atJ(m) && m.dated && m.le >= TODAY);
  const wks = [...new Set([...UP.filter(m => m.pds && (m.dated ? m.le >= TODAY : true)).map(m => m.wk), ...IND.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...PRETS.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...J.map(m => m.wk)])].filter(k => k >= cur).sort();
  const blk = (s, e, m, p, span, extra = '') => { const l = Math.max(0, (s - p[0]) / span * 100), w = Math.max(2, (Math.min(e, p[1]) - Math.max(s, p[0])) / span * 100), sh = shade(m.k, m.team);
    const tn = m.team.replace(' · équipe ', ' éq.').replace(' ans', '').replace(' (Entente)', ''), who = (m.home ? '' : 'à ') + m.opp;
    return `<span class="blk ${extra}${m.home ? '' : ' ext'}" style="left:${l}%;width:${w}%;${sty(sh)}" title="${esc(hm(s) + ' ' + m.team + (m.home ? ' contre ' : ' à ') + m.opp)}"><b>${esc(tn)}</b> <span class="bt">${esc(hm(s))}</span><span class="bo">${m.sug ? 'proposé · ' : ''}${esc(who)}</span>${m.home ? '' : '<i class="xb">EXT</i>'}</span>`; };
  // une couleur pastel par salle (le Palais garde l'orangé) ; rayures de même largeur partout
  const SALLES = { Juilliottes: '#3b82f6' }, AUTRES = ['#8b5cf6', '#10b981', '#ec4899', '#14b8a6', '#a16207', '#6366f1'];
  const salleC = n => SALLES[n] || AUTRES[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % AUTRES.length]; // couleur stable pour une salle donnée
  const pastel = c => `color-mix(in srgb, ${c} 28%, var(--soft))`;
  const frame = d => { const p0 = PLAGES[dow(d)] || [18 * 60, 22 * 60 + 30], p = [p0[0], dow(d) === 6 ? 23 * 60 : p0[1]]; let ticks = ''; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ticks += `<span class="tick" style="left:${(h - p[0]) / (p[1] - p[0]) * 100}%"><i>${h / 60}h</i></span>`; return { p0, p, span: p[1] - p[0], ticks }; };
  // une journée = un bloc : axe des heures commun en haut, puis les frises (Palais, Juilliottes, matchs des coachs) collées
  const lane = d => { const { p, span } = frame(d), ax = []; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ax.push(`<i style="left:${(h - p[0]) / span * 100}%">${h / 60}h</i>`);
    return `<div class="dayb"><div class="dayh"><b>${fds(d)}</b><div class="axis">${ax.join('')}</div></div><div class="dbox">${lane0(d)}</div></div>`; };
  const lane0 = d => {
    const { p0, p, span, ticks } = frame(d), lb = fh(p0[0]) + '-' + fh(p0[1]);
    const pds = ind.has(d) ? `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}</small></b><div class="track off"><span class="off-l">Indisponible : ${esc((IND.find(i => i.d === d) || {}).m)}</span></div></div>`
      : `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}${IND.some(i => i.d === d && i.de) ? '<br>indispo. ' + IND.filter(i => i.d === d && i.de).map(i => i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : '+')).join(', ') : ''}</small></b><div class="track">${IND.filter(i => i.d === d && i.de).map(i => { const a0 = mins(i.de), a1 = i.a ? mins(i.a) : p[1]; return `<span class="hors" style="left:${Math.max(0, (a0 - p[0]) / span * 100)}%;width:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="Indisponible : ${esc(i.m)}"></span>`; }).join('')}${ticks}${(AN.booked[d] || []).map(([s, e, m]) => blk(s, e, m, p, span, (m.sug ? 'sug' : '') + (AN.clash.has(m.code) && !m.sug ? ' clash' : ''))).join('')}</div></div>`;
    // matchs des équipes dont un entraîneur joue (ex. R1 pour le coach des U13 éq. 1) : le créneau et la marge de trajet, en hachuré
    const oth = AVEC.flatMap(([team, cs]) => UP.filter(o => o.team === team && o.dated && o.le === d && !o.pds).map(o => [o, cs])).map(([o, cs]) => {
      const c = cs[0], whole = c.avantExt == null && !o.home, a0 = whole ? p[0] : o.t - (c.avantExt ?? c.avant), a1 = whole ? p[1] : o.t + o.dur + (c.apresExt ?? c.apres);
      const vc = salleC(nice(o.ville || o.salle || '?')), sh0 = shade(o.k, o.team), z = `<span class="hors" style="--hc:${pastel(vc)};--tc:${sh0[2] || sh0[0]};left:${Math.max(0, (a0 - p[0]) / span * 100)}%;width:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="${esc('Entraîneur indisponible : ' + c.raison)}"></span>`;
      return `<div class="lane sub co"><b style="background:color-mix(in srgb, ${vc} 10%, var(--bg))"><span class="d0">${fds(d)}</span><span class="sl">${esc(o.team)}</span><small>${o.home ? 'domicile' : 'à ' + esc(nice(o.ville || o.salle || '?'))} · coach ${esc(cs.map(x => x.team.replace(' · équipe ', ' éq.')).join(', '))}</small></b><div class="track">${z}${ticks}${o.t < p[1] ? blk(o.t, o.t + o.dur, o, p, span) : ''}</div></div>`; }).join('');
    const pr = pretOf(d), jm = J.filter(m => m.le === d);
    if (!pr && !jm.length) return pds + oth;
    const a0 = pr ? mins(pr.de) : p[1], a1 = pr && pr.a ? mins(pr.a) : p[1];
    const jc = pastel(salleC('Juilliottes')), hors = `<span class="hors" style="--hc:${jc};left:0;width:${Math.max(0, (a0 - p[0]) / span * 100)}%"></span>` + (a1 < p[1] ? `<span class="hors" style="--hc:${jc};left:${(a1 - p[0]) / span * 100}%;right:0"></span>` : '');
    const sub = pr ? 'prêté ' + (pr.a ? 'de ' + pr.de.replace(':00', 'h') + ' à ' + pr.a.replace(':00', 'h') : 'dès ' + pr.de.replace(':00', 'h')) : 'non prêté';
    return pds + `<div class="lane sub"><b><span class="d0">${fds(d)}</span><span class="sl">Gymnase des Juilliottes</span><small>${sub}</small></b><div class="track">${hors}${ticks}${jm.map(m => blk(m.t, m.t + m.dur, m, p, span, couvre(m) ? '' : 'clash')).join('')}</div></div>` + oth;
  };
  $('#pds').innerHTML = wks.length ? wks.map(k => { const sat = add(monOf(k), 5), todo = AN.A.todo.filter(m => m.wk === k);
    const L = wkLabel(k);
    const wd = [...new Set(UP.filter(m => m.wk === k && m.dated && m.home && m.le !== sat && m.le !== add(sat, 1)).map(m => m.le))].sort(); // match à domicile en semaine (rare)
    return `<div class="week" style="margin-top:26px"><h2>${L.big}<small>${L.small}</small></h2>${wd.map(lane).join('')}${lane(sat)}${lane(add(sat, 1))}
    ${todo.length ? `<ul class="sugl">${todo.map(m => { const s = AN.sug[m.code]; return `<li>${esc(m.team)} contre ${esc(m.opp)} : ${s ? 'proposé <b>' + fds(s.d) + ' à ' + hm(s.t) + '</b>' + (s.note ? ' (' + esc(s.note) + ')' : '') : '<b>aucun créneau libre ce week-end</b>'}</li>`; }).join('')}</ul>` : ''}</div>`; }).join('') : '<p class="empty">Aucun match à domicile à venir.</p>';
}
// Grille des entraînements de la saison (data/entrainements.json) : jours, horaires, salles, entraîneurs (prénom et initiale)
function entrainements() {
  const el = $('#entr'); if (!el) return;
  if (!ENT) { el.innerHTML = '<p class="empty">Planning des entraînements indisponible.</p>'; return; }
  const sl = ENT.salles, order = Object.keys(sl);
  const rows = ENT.equipes.map(e => { const kk = e.team && (/^N2/.test(e.team) ? 'N2' : /^Seniors/.test(e.team) ? 'SEN' : e.team.slice(0, 3));
    const lab = e.team ? chip(kk, e.team) : `<span class="tm" style="background:var(--soft);color:var(--ink)">${esc(e.label)}</span>`;
    const cells = [1, 2, 3, 4, 5, 6].map(j => `<td>${e.cr.filter(c => c.j === j).map(c => `<span class="trs s-${c.s}" title="${esc(sl[c.s])}${c.n ? ' · ' + esc(c.n) : ''}">${esc(hh(c.de) + '-' + hh(c.a))}${c.n ? '*' : ''}</span>`).join('')}</td>`).join('');
    return `<tr><th>${lab}<small>${esc(e.label)}</small></th>${cells}<td class="co">${esc(e.coachs.join(', ') || '')}</td></tr>`; }).join('');
  el.innerHTML = `<div class="trw"><table class="trt"><thead><tr><th></th>${JOURS.slice(1, 7).map(j => `<th>${j.replace('.', '')}</th>`).join('')}<th>Entraîneurs</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="trl">${order.map(c => `<span class="trs s-${c}">${esc(sl[c])}</span>`).join('')}</div>
  <p class="note">Source : ${esc(ENT.source)}. Les matchs qui tombent sur un de ces créneaux (équipe, entraîneur ou Palais) apparaissent dans Conflits. * selon disponibilité.</p>`;
}
/* ---------- Planning pour la mairie (envoi hebdomadaire) ----------
   Matchs à domicile au Palais des Sports et aux Juilliottes. Les matchs ajoutés ou modifiés depuis le dernier envoi sont en rouge
   (demande du service des sports, 15/09/2026) ; les matchs retirés sont listés à part. L'état du dernier envoi est gardé dans settings.json. */
const lieuM = m => m.pds ? 'Palais des Sports' : atJ(m) ? 'Gymnase des Juilliottes' : '';
const cleM = m => [m.le, m.t, lieuM(m)].join('|');
const mairieMatchs = () => UP.filter(m => m.home && m.dated && m.le >= TODAY && lieuM(m)).sort((a, b) => (a.le + String(a.t).padStart(5, '0')).localeCompare(b.le + String(b.t).padStart(5, '0')));
function mairieEtat() {
  const L = mairieMatchs(), snap = MAIR && MAIR.m ? MAIR.m : null;
  const ajoutes = [], modifies = [], retires = [], mapNow = new Map(L.map(m => [m.code, m]));
  if (snap) {
    for (const m of L) { if (!(m.code in snap)) ajoutes.push(m); else if (snap[m.code].k !== cleM(m)) modifies.push([m, snap[m.code]]); }
    for (const code in snap) { const o = snap[code]; if (o.k.split('|')[0] >= TODAY && !mapNow.has(code)) retires.push(o); }
  }
  return { L, snap, ajoutes, modifies, retires, rouge: new Set([...ajoutes, ...modifies.map(x => x[0])].map(m => m.code)) };
}
const horaire = m => hm(m.t) + '-' + hm(m.t + m.dur);
function mairieHtml(E) {
  const row = m => { const r = E.rouge.has(m.code), mod = E.modifies.find(x => x[0].code === m.code);
    return `<tr class="${r ? 'r' : ''}"><td>${esc(fd(m.le))}</td><td>${esc(horaire(m))}</td><td>${esc(lieuM(m))}</td><td>${esc(m.team)}</td><td>${esc(m.opp)}</td><td>${r ? (mod ? 'MODIFIÉ (avant : ' + esc(fd(mod[1].k.split('|')[0]) + ' ' + hm(+mod[1].k.split('|')[1]) + ', ' + mod[1].k.split('|')[2]) + ')' : 'AJOUTÉ') : ''}</td></tr>`; };
  const ret = E.retires.map(o => { const [d, t, l] = o.k.split('|'); return `<tr class="r"><td>${esc(fd(d))}</td><td>${esc(hm(+t))}</td><td>${esc(l)}</td><td>${esc(o.team)}</td><td>${esc(o.opp)}</td><td>RETIRÉ</td></tr>`; }).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><base href="${location.href.split('#')[0]}"><title>Planning ASA Handball - ${TODAY}</title><style>
@font-face{font-family:Roboto;font-weight:400;src:url(assets/fonts/roboto-latin-400-normal.woff2) format('woff2')}@font-face{font-family:Roboto;font-weight:700;src:url(assets/fonts/roboto-latin-700-normal.woff2) format('woff2')}
@page{size:A4 portrait;margin:12mm}body{font:12px/1.35 Roboto,Arial,sans-serif;color:#111;margin:0}h1{font-size:18px;margin:0 0 2px}p{margin:2px 0 10px;color:#444}
table{width:100%;border-collapse:collapse}th{text-align:left;background:#eee;padding:5px 6px;border-bottom:2px solid #999}td{padding:4px 6px;border-bottom:1px solid #ddd}tr.r td{color:#d10000;font-weight:700}</style></head><body>
<h1>ASA Maisons-Alfort Handball : matchs à domicile</h1><p>Palais des Sports et gymnase des Juilliottes · mis à jour le ${esc(fd(TODAY))} ${TODAY.slice(0, 4)}${E.snap ? ' · en rouge : matchs ajoutés, modifiés ou retirés depuis le ' + esc(fd(MAIR.le)) : ''}</p>
<table><thead><tr><th>Date</th><th>Créneau</th><th>Salle</th><th>Équipe</th><th>Adversaire</th><th></th></tr></thead><tbody>${E.L.map(row).join('')}${ret}</tbody></table></body></html>`;
}
// Destinataires des mails à la mairie (adresses professionnelles du service des sports, d'après les envois de 2026). Les adresses personnelles
// (membres du club) ne sont pas dans le code, qui est public : le champ « Cc du club » est mémorisé dans ce navigateur seulement.
const MA = { marc: 'marc.deniel@maisons-alfort.fr', fred: 'frederique.molle@maisons-alfort.fr' };
const DEST = { n2Dest: { a: [MA.marc, MA.fred], cc: [] }, mairieDest: { a: [MA.marc, MA.fred], cc: [] } };
const ccClub = { get() { try { return localStorage.getItem('asa-cc-club') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('asa-cc-club', v); } catch { } } };
function destinataires() {
  for (const id in DEST) { const el = $('#' + id); if (!el) continue; const d = DEST[id];
    el.innerHTML = `<p class="dest"><b>À :</b> <span class="da">${esc(d.a.join('; '))}</span> <button class="cp" type="button" data-copy="${esc(d.a.join('; '))}">Copier</button><br><b>Cc :</b> <span class="dc">${esc(ccClub.get() || '—')}</span> <button class="cp" type="button" data-ccb="${id}">Copier</button><br><label class="dl">Cc du club, facultatif (gardé dans ce navigateur) <input class="ccin" type="text" value="${esc(ccClub.get())}" placeholder="adresses séparées par des points-virgules"></label></p>`; }
}
document.addEventListener('input', e => { if (!e.target.classList.contains('ccin')) return; ccClub.set(e.target.value.trim()); document.querySelectorAll('.ccin').forEach(i => { if (i !== e.target) i.value = e.target.value; }); document.querySelectorAll('.dest .dc').forEach(x => { x.textContent = e.target.value.trim() || '—'; }); });
document.addEventListener('click', async e => { const b = e.target.closest('[data-ccb]'); if (!b) return; const d = DEST[b.dataset.ccb], t = [...d.cc, ...(ccClub.get() ? [ccClub.get()] : [])].join('; '); try { await navigator.clipboard.writeText(t); b.textContent = 'Copié'; } catch { b.textContent = 'Copie refusée'; } });
function mairie() {
  const el = $('#mairieInfo'); if (!el) return;
  const E = mairieEtat(), n = E.ajoutes.length + E.modifies.length + E.retires.length;
  $('#mairieInfo').innerHTML = E.snap
    ? `Dernier envoi : <b>${esc(fd(MAIR.le))}</b> · depuis : <b>${E.ajoutes.length}</b> ajouté${E.ajoutes.length > 1 ? 's' : ''}, <b>${E.modifies.length}</b> modifié${E.modifies.length > 1 ? 's' : ''}, <b>${E.retires.length}</b> retiré${E.retires.length > 1 ? 's' : ''} (en rouge dans le document). ${E.L.length} matchs à venir au total.`
    : `Aucun envoi enregistré : le premier document ne contient aucun surlignage (${E.L.length} matchs à venir).`;
  const t = 'Objet : ASA Handball - Planning des matchs à domicile (mise à jour du ' + fd(TODAY) + ')\n\nBonjour,\n\nVeuillez trouver ci-joint le planning mis à jour des matchs de l\'ASA Handball au Palais des Sports et au gymnase des Juilliottes.' + (E.snap ? '\nLes matchs ajoutés, modifiés ou retirés depuis le dernier envoi (' + fd(MAIR.le) + ') sont indiqués en rouge' + (n ? ' (' + n + ').' : ' (aucun changement).') : '') + '\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  $('#mairieMail').textContent = t; $('#mairieCopy').dataset.copy = t;
}
document.addEventListener('click', async e => {
  if (e.target.id === 'mairiePrint') { const w = window.open('', '_blank'); if (!w) { say('Le navigateur a bloqué la fenêtre : autorise-la puis recommence.'); return; } w.document.write(mairieHtml(mairieEtat())); w.document.close(); setTimeout(() => w.print(), 500); }
  if (e.target.id === 'mairieDone') {
    const L = mairieMatchs(), old = MAIR; MAIR = { le: TODAY, m: Object.fromEntries(L.map(m => [m.code, { k: cleM(m), team: m.team, opp: m.opp }])) };
    try { await commit({ 'data/settings.json': stOut() }, 'Planning envoyé à la mairie (' + TODAY + ')'); render(); say('Enregistré : les prochains changements seront comptés à partir d\'aujourd\'hui.'); } catch (err) { MAIR = old; say('Enregistrement refusé par GitHub (' + err.message + ').'); }
  }
});
// Saison du calendrier N2 : celle des matchs N2 connus (de juillet à juin)
const saisonN2 = () => { const mo0 = +TODAY.slice(5, 7); if (mo0 >= 5 && mo0 <= 8) { const a = +TODAY.slice(0, 4); return { a, txt: a + '-' + (a + 1) }; } const d = UP.filter(m => m.k === 'N2' && m.dated).map(m => m.le).sort()[0] || TODAY, y = +d.slice(0, 4), mo = +d.slice(5, 7); const a = mo >= 7 ? y : y - 1; return { a, txt: a + '-' + (a + 1) }; };
function mailN2() {
  const t = 'Objet : ASA Handball - Planning des matchs Nationale 2\n\nBonjour,\n\nVous trouverez ci-joint le planning des matchs de Nationale 2 pour la saison ' + saisonN2().txt + ' de handball, également disponible ici : ' + SITE + 'calendrier-n2.pdf\nMerci de bien vouloir prendre en compte ce planning pour la mise à disposition du Palais des Sports sur l\'ensemble de la saison.\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  const pre = $('#n2Mail'); if (pre) { pre.textContent = t; $('#n2Copy').dataset.copy = t; }
  // rappel : de mai à août, tant que le calendrier de la saison à venir n'est pas marqué comme envoyé
  const y = +TODAY.slice(0, 4), mo = +TODAY.slice(5, 7), r = $('#rappel'), tab = document.querySelector('[data-v=indispos]');
  const dû = mo >= 5 && mo <= 8 && !(N2S && N2S.saison === y);
  if (r) r.innerHTML = dû ? `<div class="rap"><b>Calendrier N2 à envoyer à la mairie</b><span>Dès que la fédération publie le calendrier N2 ${y}-${y + 1} (l'an dernier : 20 juillet), envoyer le PDF à la mairie pour qu'elle bloque les dates du Palais des Sports.</span><a class="btn" href="#communication">Voir le mail</a></div>` : '';
  const ok = $('#n2Done'); if (ok) { ok.hidden = !dû; ok.dataset.y = y; }
  if (tab) tab.dataset.rap = dû ? '1' : '';
}
function indispos() {
  const rows = [...IND.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'pds' })), ...PRETS.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'jui' }))].sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t));
  $('#indList').innerHTML = rows.map(i => `<li><b style="white-space:nowrap;min-width:9.5em">${fd(i.d)}</b><span class="sal">${i.t === 'pds' ? 'Palais des Sports' : 'Gymnase des Juilliottes'}</span><span class="typ ${i.t === 'pds' ? 'off' : 'on'}">${i.t === 'pds' ? 'Indisponible' : 'Créneau prêté'}</span><span style="flex:1">${i.de ? (i.a ? 'De ' + i.de + ' à ' + i.a : 'À partir de ' + i.de) + (i.m ? ' · ' : '') : i.t === 'pds' ? 'Toute la journée · ' : ''}${esc(i.m || '')}</span><button class="cp" data-del="${i.t}|${esc(i.d)}">Retirer</button></li>`).join('') || '<li class="note">Aucune date à venir.</li>';
}
// Message WhatsApp : tous les changements depuis le dernier envoi (état enregistré avec « Marquer comme envoyé »), sinon ceux du dernier import
const coachsEtat = () => { const W = withExt({ up: ST.up || [], past: ST.past || [] }, { up: EXT.up, past: EXT.past }); return { up: W.up, past: W.past }; };
function coachsChanges() {
  if (!COA) return CH;
  const W = coachsEtat(), d = diff(Object.entries(COA.up).map(([code, [le, h]]) => ({ code, le, h })), W.up, COA.past.map(code => ({ code })), W.past);
  return { at: new Date().toISOString(), ...d };
}
function message() {
  const C = coachsChanges();
  $('#chAt').textContent = COA ? 'Changements depuis le dernier envoi (' + fd(COA.le) + ')' : (CH.at ? 'Aucun envoi enregistré : changements du dernier import (' + new Date(CH.at).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' }) + '). Après l\'envoi, « Marquer comme envoyé » permet de n\'envoyer ensuite que les nouveautés.' : '');
  $('#wa').textContent = waText(C, SITE);
}
function historique() {
  const ago = iso => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? 'il y a moins d\'une heure' : h < 48 ? 'il y a ' + Math.round(h) + ' h' : 'il y a ' + Math.round(h / 24) + ' jours'; };
  $('#histNow').textContent = HIST.length ? 'Dernier import ' + ago(HIST[0].at) + '.' : 'Aucun import enregistré.';
  $('#histList').innerHTML = HIST.map(i => `<tr><td>${esc(new Date(i.at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(i.source)}</td><td class="num">${i.up}</td><td class="num">${i.past}</td><td class="num">${i.changes}</td><td class="num">${i.results}</td></tr>`).join('');
}
function render() { UP = (withExt({ up: ST.up || [] }, { up: EXT.up }).up).map(enrich); AN = analyse(UP, IND, TODAY, ENT); figs(); alertes(); palais(); entrainements(); mailN2(); mairie(); destinataires(); indispos(); message(); historique(); }

document.addEventListener('click', async e => {
  if (e.target.id === 'waDone') {
    const W = coachsEtat(), old = COA;
    COA = { le: TODAY, up: Object.fromEntries(W.up.filter(m => m.code).map(m => [m.code, [m.le || '', m.h || '']])), past: W.past.map(m => m.code).filter(Boolean) };
    try { await commit({ 'data/settings.json': stOut() }, 'Message WhatsApp aux coachs envoyé (' + TODAY + ')'); render(); say('Enregistré : le prochain message ne contiendra que les changements à partir d\'aujourd\'hui.'); } catch (err) { COA = old; say('Enregistrement refusé par GitHub (' + err.message + ').'); }
    return;
  }
  if (e.target.id === 'n2Done') { const y = +e.target.dataset.y; try { N2S = { saison: y, le: TODAY }; await commit({ 'data/settings.json': stOut() }, 'Calendrier N2 envoyé à la mairie (' + y + '-' + (y + 1) + ')'); render(); say('Enregistré : le rappel ne s\'affichera plus.'); } catch (err) { N2S = null; say('Enregistrement refusé par GitHub (' + err.message + ').'); } return; }
  const cp = e.target.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = 'Copié'; } catch { cp.textContent = 'Copie refusée'; } return; }
  const de = e.target.closest('[data-del]'); if (de) { const [t, d] = de.dataset.del.split('|'); await saveDisp(t === 'pds' ? IND.filter(i => i.d !== d) : IND, t === 'jui' ? PRETS.filter(i => i.d !== d) : PRETS, 'retrait du ' + d); return; }
  if (e.target.id === 'publish') publish();
  if (e.target.id === 'cancel') { PENDING = null; $('#prev').innerHTML = ''; }
});
$('#waCopy').addEventListener('click', async e => { try { await navigator.clipboard.writeText($('#wa').textContent); e.target.textContent = 'Message copié'; } catch { e.target.textContent = 'Copie refusée : sélectionne le texte'; } });

const VIEWS = ['importer', 'a-conclure', 'conflits', 'palais', 'entrainements', 'indispos', 'communication', 'historique'];
function route() { if (location.hash === '#a-traiter') history.replaceState(null, '', '#a-conclure'); if (location.hash === '#message') history.replaceState(null, '', '#communication'); const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'importer'; for (const x of VIEWS) $('#v-' + x).hidden = x !== v; document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-current', t.dataset.v === v ? 'page' : 'false')); }
window.addEventListener('hashchange', route); route();

(async () => { const t = store.get(); if (t) { try { await login(t, true); return; } catch { store.set(null); } } $('#login').hidden = false; })();
