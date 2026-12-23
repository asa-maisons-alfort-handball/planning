# Scénarios du site public : sélecteur d'équipes et bouton Retour, lien d'équipe abîmé, fichiers chargés en double.
# Usage : python3 public.py <dossier _site>
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
site = sys.argv[1]; srv = subprocess.Popen(['python3', '-m', 'http.server', '8769', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = 'http://localhost:8769/index.html'; r = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 375, 'height': 800}, service_workers='block')
        ctx.add_init_script("try { localStorage.setItem('asa-equipes', JSON.stringify(['U11B'])) } catch { }")
        pg = ctx.new_page(); errs = []; reqs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('request', lambda q: reqs.append(q.url.split('?')[0]))
        pret = lambda: pg.wait_for_selector('#weeks .week, #weeks .rien', state='attached') and pg.wait_for_timeout(300)
        pg.goto(B + '#calendrier'); pret()
        r['charges_en_double'] = sorted({u for u in reqs if reqs.count(u) > 1 and '/assets/' in u})
        # sélecteur ouvert, puis bouton Retour du téléphone : la page doit encore défiler
        pg.click('.rub[data-v=mon-equipe]'); pg.click('#bandeau [data-menu]'); pg.wait_for_timeout(300)
        r['menu_ouvert_bloque'] = pg.evaluate('document.body.style.overflow')
        pg.go_back(); pg.wait_for_timeout(300)
        r['retour_vue'] = pg.evaluate('document.body.dataset.view'); r['retour_defilement'] = pg.evaluate("document.body.style.overflow || 'libre'"); r['retour_menu_ferme'] = pg.evaluate("document.querySelector('#eqmenu').hidden")
        # lien d'équipe : normal, puis abîmé
        for nom, h in [('lien_equipe', '#U13A'), ('lien_abime', '#U13A%')]:
            pg.goto('about:blank'); pg.goto(B + h); pg.wait_for_timeout(1200)
            r[nom] = [pg.evaluate('document.body.dataset.view || null'), pg.evaluate("document.querySelectorAll('#weeks .week').length"), pg.text_content('#bandeau h1')[:12].strip()]
        # fiche ouverte par un lien partagé, puis une autre fiche : deux fois « Retour » restent sur le site
        code = next(m['code'] for m in reversed(json.load(open(site + '/data/planning.json'))['past']) if m.get('scr'))
        pg.goto('about:blank'); pg.goto(B + '#match=' + code); pg.wait_for_selector('#pMatch a[href^="#match"]'); pg.click('#pMatch a[href^="#match"]'); pg.wait_for_timeout(300)
        r['retour_fiche'] = []
        for _ in range(2): pg.click('#bande [data-retour]'); pg.wait_for_timeout(400); r['retour_fiche'].append(pg.url.split('/')[-1].replace(code, 'CODE'))
        r['erreurs'] = errs; b.close()
finally: srv.terminate()
print(json.dumps(r, ensure_ascii=False, indent=1))
