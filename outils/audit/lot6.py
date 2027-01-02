# Communication et Bilan : actions, état enregistré et captures à 390, 820 et 1440 px (GitHub simulé, horloge au 14/12/2026).
# Usage : python3 outils/audit/lot6.py <_site> [dossier de captures]
import json, pathlib, subprocess, sys, time
from playwright.sync_api import sync_playwright
site = sys.argv[1]; out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/lot6'); out.mkdir(exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8768', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
commits = []
# changements d'exemple : ceux du dépôt peuvent être vides ou périmés, et il faut au moins deux coachs à prévenir
chg = lambda team, k, code: {'ty': 'conclu', 'k': k, 'team': team, 'opp': 'US Exemple', 'home': True, 'le': '2027-01-30', 'code': code, 'txt': 'sam. 30/01 à 14:00', 'at': '2026-12-12'}
CHG = {'at': '2026-12-12T10:00:00.000Z', 'items': [chg('U11A', 'U11', 'EX1'), chg('U13A', 'U13', 'EX2')], 'results': [], 'cumul': [chg('U11A', 'U11', 'EX1'), chg('U13A', 'U13', 'EX2')]}
def gh(route):
    u = route.request.url; m = route.request.method
    j = lambda o, st=200: route.fulfill(status=st, content_type='application/json', body=json.dumps(o))
    if m == 'GET' and '/contents/data/changes.json' in u: return j(CHG)
    if m == 'GET' and '/contents/data/' in u: return route.fulfill(status=200, body=pathlib.Path(site, u.split('/contents/')[1].split('?')[0]).read_text())
    if m == 'GET' and u.rstrip('/').endswith('/planning'): return j({'permissions': {'push': True}})
    if '/git/ref/heads' in u and m == 'GET': return j({'object': {'sha': 'a'}})
    if '/compare/' in u: return j({'files': []})
    if '/git/commits/' in u and m == 'GET': return j({'tree': {'sha': 't'}})
    if m == 'POST' and '/git/trees' in u: commits.append(json.loads(route.request.post_data)); return j({'sha': 't2'}, 201)
    if m == 'POST' and '/git/commits' in u: return j({'sha': 'a'}, 201)
    if m == 'PATCH': return j({})
    return route.fulfill(status=404, body='{}')
ecrit = lambda: json.loads(commits[-1]['tree'][0]['content'])
res, ko = {}, []
def verif(nom, ok):
    if not ok: ko.append(nom)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in ((390, 844), (820, 1180), (1440, 900)):
            commits.clear()
            ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
            ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**', gh)
            pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.clock.install(time='2026-12-14T10:00:00+01:00')
            pg.goto('http://localhost:8768/admin.html#communication'); pg.wait_for_selector('#app[data-pret]', state='attached'); pg.wait_for_timeout(400)
            shot = lambda n: pg.screenshot(path=str(out / f'{n}-{w}.png'), full_page=True)
            clip = lambda: pg.evaluate('navigator.clipboard.readText()')
            def large(n): verif(f'{n} {w} déborde', pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))
            def petits(n, zone): 
                l = pg.evaluate('z => [...document.querySelectorAll(z)].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.outerHTML.slice(0, 80))', zone)
                if w < 1280 and l: ko.append(f'{n} {w} cibles < 44 px : {l}')
            shot('coachs'); large('coachs'); petits('coachs', '#v-communication button, #v-communication a.btn')
            res[f'volets-{w}'] = pg.locator('#volets button').all_inner_texts()
            if w < 700: pg.locator('#comL [data-k]').first.click(); pg.wait_for_timeout(300); pg.screenshot(path=str(out / f'coach-fiche-{w}.png'))
            txt = pg.inner_text('#wa')
            pg.click('[data-copy] >> text=Copier le message'); pg.wait_for_timeout(200)
            verif(f'copie message {w}', clip().replace('*', '') == txt.strip() or txt.split('\n')[0] in clip())
            verif(f'lien WhatsApp {w}', (pg.locator('a:has-text("Ouvrir WhatsApp")').get_attribute('href') or '').startswith('https://wa.me/?text='))
            avant = pg.locator('#wa').inner_text()
            pg.click('[data-regl="resultats"]'); pg.wait_for_timeout(300)
            verif(f'réglage gardé {w}', pg.evaluate("localStorage.getItem('asa-admin-msg')") is not None)
            pg.click('[data-regl="resultats"]'); pg.wait_for_timeout(300)
            verif(f'réglage rétabli {w}', pg.locator('#wa').inner_text() == avant)
            pg.click('#coFait'); pg.wait_for_timeout(600); verif(f'un coach envoyé {w}', len(commits) == 1 and 'coachs' in ecrit())
            if w < 700 and pg.locator('dialog[open]').count(): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            pg.click('#coTous'); pg.wait_for_timeout(600); verif(f'tous envoyés {w}', len(commits) == 2 and pg.locator('#coTous').count() == 0)
            pg.click('#volets [data-volet=mairie]'); pg.wait_for_timeout(300); shot('mairie'); large('mairie'); petits('mairie', '#volet-mairie button, #volet-mairie a.btn, #volet-mairie input')
            pg.click('#mairieF [aria-label="Copier les adresses"]'); pg.wait_for_timeout(200)
            verif(f'deux adresses {w}', clip() == 'marc.deniel@maisons-alfort.fr; frederique.molle@maisons-alfort.fr')
            pg.fill('#cc-mairie', 'a@exemple.fr'); pg.click('#mairieF [data-ccb]'); pg.wait_for_timeout(200)
            verif(f'Cc {w}', clip() == 'a@exemple.fr' and pg.input_value('#cc-n2') == 'a@exemple.fr')
            pg.click('#mairieF >> text=Copier le texte du mail'); pg.wait_for_timeout(200); verif(f'mail mairie {w}', clip().startswith('Objet : ASA Handball - Calendrier'))
            with pg.expect_popup() as pop: pg.click('#mairiePrint')
            verif(f'document mairie {w}', 'matchs à domicile' in pop.value.content()); pop.value.close()
            pg.click('#mairieDone'); pg.wait_for_timeout(600); verif(f'mairie envoyé {w}', 'mairie' in ecrit())
            res[f'mairie-{w}'] = pg.inner_text('#mairieF .a-gris')
            pg.click('#volets [data-volet=n2]'); pg.wait_for_timeout(300); shot('n2'); large('n2')
            verif(f'PDF N2 {w}', pg.locator('#n2F a:has-text("Ouvrir le PDF")').get_attribute('href') == 'calendrier-n2.pdf')
            verif(f'pas de « envoyé » N2 en décembre {w}', pg.locator('#n2Done').count() == 0)
            verif(f'barre du bilan cachée {w}', not pg.locator('#bilbar').is_visible())
            pg.goto('http://localhost:8768/admin.html#bilan'); pg.wait_for_timeout(600); shot('bilan'); large('bilan'); petits('bilan', '#bilbar button, #bilbar select')
            res[f'saisons-{w}'] = pg.locator('#bilS option').all_inner_texts()
            with pg.expect_popup() as pop: pg.click('#bilPrint')
            verif(f'document bilan {w}', 'Bilan' in pop.value.content()); pop.value.close()
            if errs: ko.append(f'erreurs {w} : {errs}')
            ctx.close()
        # N2 dû en juin : « Marquer comme envoyé » apparaît et enregistre
        ctx = b.new_context(service_workers='block'); ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**', gh)
        pg = ctx.new_page(); pg.clock.install(time='2027-06-07T10:00:00+02:00')
        pg.goto('http://localhost:8768/admin.html#communication'); pg.wait_for_selector('#app[data-pret]', state='attached'); pg.click('#volets [data-volet=n2]')
        pg.click('#n2Done'); pg.wait_for_timeout(600); verif('N2 envoyé', ecrit().get('n2Envoye', {}).get('saison') == 2027)
        b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1)); print('ÉCHECS :', ko if ko else 'aucun')
