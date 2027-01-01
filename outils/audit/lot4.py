# Importer, Conflits, Historique et Connexion : états et actions des fiches, à 390, 820 et 1440 px (GitHub simulé).
# Usage, depuis la racine du dépôt : python3 outils/audit/lot4.py <dossier _site> [dossier de captures]
import csv, json, pathlib, subprocess, sys, tempfile, time, urllib.parse
from playwright.sync_api import sync_playwright
site = sys.argv[1]; out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
if out: out.mkdir(parents=True, exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8772', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
B = 'http://localhost:8772/admin.html'; ecrits = {}; arbre = []; rate = []; errs = []
lire = lambda p: ecrits.get(p) or pathlib.Path(site, p).read_text()
def ok(nom, v):
    if not v: rate.append(nom)
def gh(route):
    u = urllib.parse.urlparse(route.request.url); q = urllib.parse.parse_qs(u.query); m = route.request.method
    j = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o))
    if 'planning-sauvegarde-etat' in u.path: return route.fulfill(status=200, body='2026-12-21')
    if m == 'GET' and u.path.endswith('/commits'):
        return j([{'sha': l.split('|')[0], 'commit': {'committer': {'date': l.split('|')[1]}}} for l in git('log', '--format=%H|%cI', '--', q['path'][0]).split()])
    if m == 'GET' and '/contents/data/' in u.path:
        p, ref = u.path.split('/contents/')[1], q.get('ref', ['main'])[0]
        return route.fulfill(status=200, body=lire(p) if ref in ('main', 'a', 'c2') else git('show', f'{ref}:{p}'))
    if m == 'GET' and u.path.endswith('/repos/asa-maisons-alfort-handball/planning'): return j({'permissions': {'push': True}})
    if '/git/ref/heads' in u.path: return j({'object': {'sha': 'c2' if arbre else 'a'}})
    if m == 'GET' and '/git/commits/' in u.path: return j({'tree': {'sha': 't'}})
    if m == 'POST' and u.path.endswith('/git/trees'): arbre.append(json.loads(route.request.post_data)['tree']); return j({'sha': 't2'}, 201)
    if m == 'POST': return j({'sha': 'c2'}, 201)
    if m == 'PATCH': ecrits.update({t['path']: t['content'] for t in arbre[-1]}); return j({})
    return j({}, 404)
H = dict(code='Code renc', sem='Semaine', comp='Competition', poule='Poule', j='J', le='Le', h='Horaire', rec='Club rec', vis='Club vis')
def export(nom, l, extra):
    K = {**H, **extra}; f = pathlib.Path(tempfile.mkdtemp(), nom)
    with open(f, 'w', newline='') as o: w = csv.writer(o, delimiter=';'); w.writerow(K.values()); w.writerows([[m.get(k, '') for k in K] for m in l])
    return str(f)
UP = dict(salle='Nom salle', adr='Adresse salle', cp='CP', ville='Ville'); PA = dict(scr='Sc rec', scv='Sc vis')
P = json.loads(lire('data/planning.json'))
neuf = json.loads(json.dumps(P['up'])); x = next(m for m in neuf if not m['le'] and 'MAISONS' in m['rec']); x.update(le='2027-03-06', h='14:00')
# un créneau décidé que Gesthand ne reprend pas, et un Palais indisponible un jour de match : de quoi remplir Créneaux décidés et Conflits
ST = json.loads(lire('data/settings.json'))
ST['decides'] = [{'code': x['code'], 'le': '2027-03-06', 'h': '18:00', 'at': '2026-12-20'}]
# à plus d'un mois (inversion, pas Juilliottes) et avec un match retour à venir
retour = lambda m: any(o['vis'] == m['rec'] and o['rec'] == m['vis'] and o['comp'] == m['comp'] and o['poule'] == m['poule'] and o['sem'] >= '2027-09' for o in P['up'])
dom = next(m for m in P['up'] if m['le'] >= '2027-01-23' and 'MAISONS' in m['rec'] and retour(m))
ST.setdefault('indispos', []).append({'t': 'pds', 'd': dom['le'], 'm': 'gala'})
ecrits['data/settings.json'] = json.dumps(ST)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in ((390, 844), (820, 1180), (1440, 900)):
            arbre.clear(); ecrits.pop('data/planning.json', None); ecrits['data/settings.json'] = json.dumps(ST)
            def shot(nom):
                if not out: return
                pg.wait_for_timeout(250)
                # page entière : la fenêtre est agrandie, pour que la barre du bas reste en bas
                if not pg.locator('dialog[open]').count(): pg.set_viewport_size({'width': w, 'height': max(h, pg.evaluate('document.documentElement.scrollHeight'))})
                pg.screenshot(path=str(out / f'{nom}-{w}.png'))
                ok(f'{nom} {w} : déborde', pg.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0); pg.set_viewport_size({'width': w, 'height': h})
            # connexion
            ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=401, body='{}'))
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(B); pg.wait_for_selector('#tok')
            pg.fill('#tok', 'github_pat_faux'); pg.click('#loginB'); pg.wait_for_selector('#loginMsg:not(:empty)'); ok('jeton refusé', 'valide' in pg.text_content('#loginMsg') and pg.text_content('#loginB') == 'Se connecter'); shot('connexion'); ctx.close()

            ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**', gh)
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.clock.install(time='2026-12-24T10:00:00+01:00'); pg.goto(B + '#importer'); pg.wait_for_selector('#app[data-pret]', state='attached')
            ferme = lambda: pg.locator('dialog[open]').count() and pg.keyboard.press('Escape')
            fiche = lambda sel: f'dialog[open] {sel}' if w < 700 else sel
            def ligne(lst, key=None):
                l = pg.locator(f'#{lst} [data-k="{key}"]' if key else f'#{lst} [data-k]').first
                if not l.is_visible(): pg.locator(f'#{lst} details summary').first.click()
                l.click(); pg.wait_for_timeout(150)
            # importer
            ok('publier grisé', pg.locator('#im3 button:disabled').count() == 1); shot('importer-vide')
            pg.set_input_files('#file', [export('avenir.csv', neuf, UP), export('passes.csv', P['past'], PA)]); pg.wait_for_selector('#publish'); shot('importer-pret')
            ok('écart signalé', pg.locator('#ctl [data-garde]').count() == 1)
            pg.click('#ctl [data-garde]'); pg.wait_for_timeout(700); ok('Garder Gesthand', not json.loads(ecrits['data/settings.json']).get('decides'))
            pg.click('#cancel'); ok('annuler', pg.locator('#publish').count() == 0)
            pg.set_input_files('#file', export('filtre.csv', P['up'][:40], UP)); pg.wait_for_selector('#imp.a-stop'); shot('importer-arrete')
            ok('arrêté : rien à publier avant la liste', pg.locator('#publish').count() == 0 and pg.locator('#im3 .btn.pri').inner_text() == 'Ne rien publier')
            pg.click('#gfVoir'); ok('liste puis publier', pg.locator('#im3 .a-phr li').count() > 5 and pg.locator('#publish').count() == 1); shot('importer-arrete-liste'); pg.click('#gfNon')
            # conflits
            pg.goto(B + '#conflits'); pg.wait_for_selector('#coL [data-k]', state='attached'); shot('conflits')
            key = f"ind|{dom['code']}"; l = pg.locator(f'#coL [data-k^="{key}"]'); ok('conflit du Palais listé', l.count() == 1); key = l.get_attribute('data-k')
            ligne('coL', key); ok('fiche : quatre actions (inversion possible)', pg.locator(fiche('#coF .a-bts .btn')).count() == 4 and pg.locator(fiche('#coF .a-mail')).count() == 1); shot('conflit-fiche')
            pg.click(fiche('#coF [data-res]')); pg.fill(fiche('#coF .a-com'), 'joué aux Juilliottes'); shot('conflit-resoudre')
            pg.click(fiche('#coF [data-resok]')); pg.wait_for_timeout(700); ok('résolu enregistré', any(r['k'] == key and r['c'] == 'joué aux Juilliottes' for r in json.loads(ecrits['data/settings.json']).get('resolus', [])))
            ferme(); ligne('coL', 'r:' + key); shot('conflit-resolu'); pg.click(fiche('#coF [data-reopen]')); pg.wait_for_timeout(700)
            ok('rouvert', all(r['k'] != key for r in json.loads(ecrits['data/settings.json']).get('resolus', []))); ferme()
            ligne('coL', key); pg.click(fiche('#coF [data-suivre]')); pg.wait_for_selector('#demQui', state='visible'); ok('démarche préremplie', pg.input_value('#demCodes') == dom['code']); pg.press('#demObj', 'Enter'); pg.wait_for_timeout(700); ok('démarche créée, à envoyer', any(dom['code'] in d.get('codes', []) and d['st'] == 'envoyer' for d in json.loads(ecrits['data/settings.json']).get('demandes', []))); pg.wait_for_timeout(300); ok('mail dans la démarche', pg.locator('.a-mail').filter(has_text=dom['code']).count() >= 1); shot('demarche-inversion'); ferme()
            pg.goto(B + '#conflits'); pg.wait_for_timeout(200); ligne('coL', key); ok('démarche en cours', 'Démarche en cours' in pg.text_content(fiche('#coF'))); ferme()
            # historique
            pg.goto(B + '#historique'); pg.wait_for_selector('#hiL [data-k]', state='attached'); pg.wait_for_timeout(500); shot('historique')
            if pg.locator('#histPlus').count(): pg.click('#histPlus')
            ligne('hiL', P['importedAt']); pg.wait_for_timeout(500); shot('historique-fiche')
            ok('version en ligne', 'version en ligne' in pg.text_content(fiche('#hiF')) and not pg.locator(fiche('#hiF [data-ret]')).count()); ferme()
            ancien = next(i for i in json.loads(lire('data/imports.json'))['imports'] if not i.get('vers') and i['at'] != P['importedAt'] and i.get('changes'))
            ligne('hiL', ancien['at']); pg.wait_for_timeout(900); shot('historique-ancien'); pg.click(fiche('#hiF [data-ret]'))
            pg.wait_for_selector(fiche('#retOk')); shot('historique-retour'); pg.click(fiche('#retNon')); ok('retour annulé', not pg.locator('#retOk').count()); ferme()
            pg.select_option('#hmS', index=1); ok('histoire', pg.locator('#hmV').inner_text() != ''); shot('historique-histoire')
            ctx.close()
        b.close()
finally: srv.terminate()
print(json.dumps({'ratés': rate, 'erreurs': errs}, ensure_ascii=False))
sys.exit(1 if rate or errs else 0)
