# Captures du site public et de l'admin (GitHub simulé), horloge figée, plusieurs largeurs.
# Usage : python3 capture.py <dossier _site> <dossier de sortie>
import sys, json, os, subprocess, time, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

site, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8765', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = 'http://localhost:8765/'
FIX = '2026-12-14T10:00:00+01:00'
report = {}

def gh(route):
    u = route.request.url
    if '/contents/data/' in u:
        p = u.split('/contents/')[1].split('?')[0]
        f = pathlib.Path(site, p)
        return route.fulfill(status=200 if f.exists() else 404, body=f.read_text() if f.exists() else '{}')
    if 'planning-sauvegarde-etat/contents/' in u:
        return route.fulfill(status=200, body='2026-12-14')
    if u.rstrip('/').endswith('/repos/asa-maisons-alfort-handball/planning'):
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({'permissions': {'push': True}}))
    if '/git/ref/heads' in u:
        return route.fulfill(status=200, content_type='application/json', body='{"object":{"sha":"a"}}')
    return route.fulfill(status=404, body='{}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in [375, 800, 999, 1000, 1280, 1440]:
        ctx = b.new_context(viewport={'width': w, 'height': 900}, service_workers='block')
        ctx.add_init_script("try { localStorage.setItem('asa-admin-token','github_pat_test') } catch { }")
        ctx.route('https://api.github.com/**', gh)
        pg = ctx.new_page()
        pg.clock.install(time=FIX)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        # site public : (nom, onglet, préférences de l'appareil) ; None = préférence absente
        DEUX, UNE = ['U13 · équipe 1', 'Seniors R1'], ['U11B']
        for nom, v, pref in [('calendrier', 'calendrier', {}), ('recherche', 'calendrier', {}), ('changements', 'calendrier', {}), ('week-end', 'week-end', {}),
                             ('eq2-matchs', 'mon-equipe', {'equipes': DEUX, 'sous': 'matchs'}), ('eq2-classement', 'mon-equipe', {'equipes': DEUX, 'sous': 'classement'}), ('eq2-infos', 'mon-equipe', {'equipes': DEUX, 'sous': 'infos'}),
                             ('eq1-matchs', 'mon-equipe', {'equipes': UNE, 'sous': 'matchs'}), ('eq1-classement', 'mon-equipe', {'equipes': UNE, 'sous': 'classement'}), ('eq1-infos', 'mon-equipe', {'equipes': UNE, 'sous': 'infos'}),
                             ('eq1-menu', 'mon-equipe', {'equipes': UNE, 'sous': 'matchs'}), ('choix', 'mon-equipe', {'equipes': []}),
                             *[('entr-' + e, 'entrainements', {'equipes': DEUX, 'vue-entr': e}) for e in ['equipe', 'jour', 'salle', 'coach', 'globale']]]:
            pg.goto(BASE + 'index.html#' + v)
            pg.evaluate("p => { for (const k of ['equipes', 'sous', 'vue-entr']) k in p ? localStorage.setItem('asa-' + k, JSON.stringify(p[k])) : localStorage.removeItem('asa-' + k); }", pref)
            pg.reload(); pg.wait_for_selector('#weeks .week, #weeks .rien', state='attached'); pg.wait_for_timeout(400)
            if nom.endswith('menu'): pg.click('#bandeau [data-menu]'); pg.wait_for_timeout(400)
            if nom == 'recherche': pg.locator('[data-loupe]:visible').click(); pg.fill('#q', 'palais'); pg.wait_for_timeout(300)
            if nom == 'changements': pg.locator('[data-maj]:visible').click(); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/pub-{nom}-{w}.png', full_page=not nom.endswith(('menu', 'changements')))
            report[f'pub-{nom}-{w}'] = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        P = json.loads(pathlib.Path(site, 'data/planning.json').read_text())
        code = lambda l: l[0]['code'] if l else ''
        for nom, page in [('match-joue', 'index.html#match=' + code([m for m in P['past'] if m.get('scr')])), ('match-fixe', 'index.html#match=' + code([m for m in P['up'] if m['le']])),
                          ('match-provisoire', 'index.html#match=' + code([m for m in P['up'] if not m['le'] and 'MAISONS' in m['rec']])), ('saison', 'index.html#saison'), ('resultats', 'index.html#resultats'), ('affiches', 'affiches.html')]:
            pg.goto('about:blank'); pg.goto(BASE + page); pg.wait_for_timeout(900)
            pg.screenshot(path=f'{out}/pub-{nom}-{w}.png', full_page=True)
        for v in ['accueil', 'importer', 'a-conclure', 'conflits', 'planification', 'entrainements', 'indispos', 'communication', 'historique', 'demarches', 'bilan', 'plus']:
            pg.goto(BASE + 'admin.html#' + v); pg.wait_for_selector('#app[data-pret]', state='attached'); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/adm-{v}-{w}.png', full_page=True)
            report[f'adm-{v}-{w}'] = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        # volets : (nom, onglet, bouton à toucher)
        for nom, v, sel in [('annulations', 'entrainements', '#evolets [data-ev=annulations]'), ('creneaux', 'entrainements', '#evolets [data-ev=creneaux]'), ('coachs', 'indispos', '#dvolets [data-dv=coachs]')]:
            pg.goto(BASE + 'admin.html#accueil'); pg.goto(BASE + 'admin.html#' + v); pg.click(sel); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/adm-{nom}-{w}.png', full_page=True)
            report[f'adm-{nom}-{w}'] = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        for ev in ['jour', 'salle', 'coach', 'globale']:
            pg.evaluate(f"localStorage.setItem('asa-admin-vue-entr','{ev}')")
            pg.goto(BASE + 'admin.html#entrainements'); pg.reload(); pg.wait_for_selector('#app[data-pret]', state='attached'); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/adm-entr-{ev}-{w}.png', full_page=True)
            report[f'adm-entr-{ev}-{w}'] = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        pg.evaluate("localStorage.removeItem('asa-admin-vue-entr')")
        pg.goto(BASE + 'admin.html#planification'); pg.reload(); pg.wait_for_selector('#app[data-pret]', state='attached'); pg.click('#plSel [data-pv=report]')
        pg.select_option('#repM', index=3); pg.wait_for_timeout(300)
        pg.screenshot(path=f'{out}/adm-report-{w}.png', full_page=True)
        report[f'adm-report-{w}'] = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
        report[f'errors-{w}'] = errs
        ctx.close()
    b.close()
srv.terminate()
report['trop_larges'] = sorted(f.stem for f in pathlib.Path(out).glob('*.png') if Image.open(f).width > int(f.stem.split('-')[-1]))
json.dump(report, open(f'{out}/report.json', 'w'), indent=1, ensure_ascii=False)
print(json.dumps({k: v for k, v in report.items() if k == 'trop_larges' or k.startswith('errors') or (isinstance(v, int) and v > 0)}, ensure_ascii=False)) # détail : report.json
