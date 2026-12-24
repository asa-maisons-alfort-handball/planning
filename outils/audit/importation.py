# Scénarios de l'import et du retour en arrière (GitHub simulé à partir du vrai historique du dépôt local).
# Usage, depuis la racine du dépôt : python3 outils/audit/importation.py <dossier _site>
import csv, json, pathlib, subprocess, sys, tempfile, time, urllib.parse
from playwright.sync_api import sync_playwright
site = sys.argv[1]; srv = subprocess.Popen(['python3', '-m', 'http.server', '8771', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
B = 'http://localhost:8771/admin.html'; r = {}; commits = []; ecrits = {}; mode = {'off': False}
lire = lambda p: ecrits.get(p) or pathlib.Path(site, p).read_text()
def gh(route):
    u = urllib.parse.urlparse(route.request.url); q = urllib.parse.parse_qs(u.query); m = route.request.method
    j = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o))
    if mode['off']: return route.abort()
    if 'planning-sauvegarde-etat' in u.path: return route.fulfill(status=200, body='2026-12-21')
    if m == 'GET' and u.path.endswith('/commits'):
        return j([{'sha': l.split('|')[0], 'commit': {'committer': {'date': l.split('|')[1]}}} for l in git('log', '--format=%H|%cI', '--', q['path'][0]).split()])
    if m == 'GET' and '/contents/data/' in u.path:
        p, ref = u.path.split('/contents/')[1], q.get('ref', ['main'])[0]
        return route.fulfill(status=200, body=lire(p) if ref in ('main', 'a', 'c2') else git('show', f'{ref}:{p}'))
    if m == 'GET' and u.path.endswith('/repos/asa-maisons-alfort-handball/planning'): return j({'permissions': {'push': True}})
    if '/git/ref/heads' in u.path: return j({'object': {'sha': 'c2' if commits else 'a'}})
    if m == 'GET' and '/git/commits/' in u.path: return j({'tree': {'sha': 't'}})
    if m == 'POST' and u.path.endswith('/git/trees'): commits.append(json.loads(route.request.post_data)['tree']); return j({'sha': 't2'}, 201)
    if m == 'POST': return j({'sha': 'c2'}, 201)
    if m == 'PATCH': ecrits.update({t['path']: t['content'] for t in commits[-1]}); return j({})
    return j({}, 404)
H = dict(code='Code renc', sem='Semaine', comp='Competition', poule='Poule', j='J', le='Le', h='Horaire', rec='Club rec', vis='Club vis')
def export(nom, l, extra):
    K = {**H, **extra}; f = pathlib.Path(tempfile.mkdtemp(), nom)
    with open(f, 'w', newline='') as o: w = csv.writer(o, delimiter=';'); w.writerow(K.values()); w.writerows([[m.get(k, '') for k in K] for m in l])
    return str(f)
UP = dict(salle='Nom salle', adr='Adresse salle', cp='CP', ville='Ville'); PA = dict(scr='Sc rec', scv='Sc vis')
P = json.loads(lire('data/planning.json')); J0 = len(json.loads(lire('data/journal.json'))['evts'])
neuf = json.loads(json.dumps(P['up'])); x = next(m for m in neuf if not m['le'] and 'MAISONS' in m['rec']); x.update(le='2027-03-06', h='14:00')
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block'); ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**', gh)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: (errs.append(str(e)), print('PAGE', e, file=sys.stderr)))
        pg.clock.install(time='2026-12-23T10:00:00+01:00'); pg.goto(B + '#importer'); pg.wait_for_selector('#app[data-pret]', state='attached')
        lit = lambda s: ' '.join((pg.text_content(s) or '').split())
        # 1. export filtré : import arrêté, rien ne part ; « Publier quand même » seulement après la liste des disparus
        filtre = export('filtre.csv', P['up'][:20], UP)
        pg.set_input_files('#file', filtre); pg.wait_for_selector('#imp.a-stop'); r['garde_fou'] = lit('#im3 h2'); r['garde_fou_publier'] = pg.locator('#publish').count()
        r['garde_fou_noir'] = lit('#im3 .btn.pri'); pg.click('#gfVoir'); r['liste_vue'] = pg.locator('#im3 .a-phr li').count(); r['publier_apres_liste'] = pg.locator('#publish').count()
        pg.click('#gfNon'); r['abandon'] = pg.locator('#imp.a-stop, #prev > *').count() + len(commits)
        pg.set_input_files('#file', [filtre, filtre]); pg.wait_for_selector('#bloc b'); r['deux_fichiers'] = lit('#bloc')
        # 2. import complet avec une date fixée
        pg.set_input_files('#file', [export('avenir.csv', neuf, UP), export('passes.csv', P['past'], PA)]); pg.wait_for_selector('#publish'); r['apercu'] = lit('#prev') + ' | ' + lit('#im3 ul')
        pg.click('#publish'); pg.wait_for_timeout(700); r['publie'] = lit('#im3 p'); r['fichiers'] = sorted(t['path'] for t in commits[-1])
        r['journal'] = len(json.loads(ecrits['data/journal.json'])['evts']) - J0; r['passes_identiques'] = json.loads(ecrits['data/planning.json'])['past'] == P['past']
        # 3. retour à l'import précédent, celui de la version publiée : les données doivent être exactement les mêmes
        reg = lire('data/settings.json'); pg.goto(B + '#historique'); pg.wait_for_selector('#hiL [data-k]')
        if pg.locator('#histPlus').count(): pg.click('#histPlus')
        pg.click(f'#hiL [data-k="{P["importedAt"]}"]'); pg.click('#hiF [data-ret]'); pg.wait_for_selector('#retOk'); r['retour_apercu'] = lit('#hiF')
        n = len(commits); pg.click('#retNon'); r['retour_annule'] = pg.locator('#retOk').count() + len(commits) - n
        pg.click('#hiF [data-ret]'); pg.wait_for_selector('#retOk')
        pg.click('#retOk'); pg.wait_for_timeout(700); r['retour_msg'] = lit('#msg'); r['retour_exact'] = json.loads(ecrits['data/planning.json']) == P; r['reglages_intacts'] = lire('data/settings.json') == reg
        r['fil'] = lit('#hiL [data-k] >> nth=0'); r['fil_en_ligne'] = pg.locator('#hiL .a-enl').count()
        # 4. nouvel import après le retour : l'événement annulé n'est pas compté deux fois dans le journal
        pg.goto(B + '#importer'); pg.set_input_files('#file', [export('avenir.csv', neuf, UP), export('passes.csv', P['past'], PA)]); pg.wait_for_selector('#publish'); pg.click('#publish'); pg.wait_for_timeout(700)
        r['journal_apres_retour'] = len(json.loads(ecrits['data/journal.json'])['evts']) - J0
        # 5. import hors ligne : gardé sur l'appareil, puis conflit signalé avec un nom lisible pour chaque fichier
        mode['off'] = True; neuf[0]['h'] = '19:00'
        pg.set_input_files('#file', [export('avenir.csv', neuf, UP), export('passes.csv', P['past'], PA)]); pg.wait_for_selector('#publish'); pg.click('#publish'); pg.wait_for_timeout(700); r['hors_ligne'] = lit('#im3 p')
        mode['off'] = False
        for f in ('planning', 'journal'): ecrits[f'data/{f}.json'] += ' '
        pg.click('#hlSend'); pg.wait_for_timeout(700); r['conflit'] = lit('#hl p')
        r['erreurs'] = errs; b.close()
finally: srv.terminate()
print(json.dumps(r, ensure_ascii=False, indent=1))
