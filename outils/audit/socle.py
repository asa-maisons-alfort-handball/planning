# Socle de l'admin : panneau du bas (ouverture, croix, Échap, fond grisé, rotation), messages, trois largeurs. Usage : python3 socle.py [dossier de captures]
import subprocess, sys, time, pathlib, json
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; out = sys.argv[1] if len(sys.argv) > 1 else None
srv = subprocess.Popen(['python3', '-m', 'http.server', '8769', '-d', str(R)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
res = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in [(375, 812), (390, 844), (699, 900), (700, 900), (820, 1180), (1180, 820), (1279, 900), (1280, 900), (1440, 900)]:
            pg = b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.clock.install(time='2026-12-24T10:00:00+01:00'); pg.goto('http://localhost:8769/outils/audit/planche.html'); pg.wait_for_selector('body[data-pret]')
            ouvert = lambda: pg.evaluate("document.querySelector('#panneau').open")
            place = lambda: pg.evaluate("document.querySelector('#fiche').parentElement.className || document.querySelector('#fiche').parentElement.id")
            ligne = pg.locator('[data-c]').last; ligne.click(); pg.wait_for_timeout(300)
            r = {'deborde': pg.evaluate('document.documentElement.scrollWidth > innerWidth'), 'panneau': ouvert(), 'fiche_visible': pg.is_visible('#fiche .btn.pri')}
            r['petits'] = pg.evaluate("[...document.querySelectorAll('button,a,summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.textContent.trim())")
            if out: pg.screenshot(path=f'{out}/planche-{w}.png')
            if w < 700:
                pg.locator('#fiche .btn').first.click(); r['message_par_dessus'] = pg.evaluate("document.querySelector('#msg').closest('dialog') !== null") and pg.is_visible('#msg')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(50); r['echap'] = not ouvert() and place() == 'a-duo'
                r['focus_rendu'] = pg.evaluate("!!document.activeElement.dataset.c")
                ligne.click(); pg.click('#panX'); pg.wait_for_timeout(350); r['croix'] = not ouvert() and place() == 'a-duo'
                ligne.click(); pg.mouse.click(w / 2, 5); pg.wait_for_timeout(350); r['fond'] = not ouvert() and place() == 'a-duo'
                ligne.click(); pg.set_viewport_size({'width': 820, 'height': 900}); pg.wait_for_timeout(100); r['rotation'] = not ouvert() and pg.is_visible('.a-duo>#fiche'); pg.set_viewport_size({'width': w, 'height': h})
            pg.click('#err'); r['erreur_en_haut'] = pg.is_visible('#bloc .a-mes.a-rouge .btn') and pg.evaluate('scrollY') == 0
            if out: pg.screenshot(path=f'{out}/planche-erreur-{w}.png')
            pg.click('#fait'); r['fait_en_bas'] = pg.is_visible('#msg.on') and not pg.is_visible('#bloc .a-mes'); pg.clock.run_for(5000); r['disparait'] = not pg.is_visible('#msg')
            if w >= 700: pg.evaluate("document.querySelector('#liste').style.paddingBottom='2000px'"); pg.mouse.wheel(0, 500); pg.wait_for_timeout(200); r['fiche_reste'] = pg.evaluate("document.querySelector('#fiche').getBoundingClientRect().top >= 0")
            r['erreurs'] = errs; res[w] = r; pg.close()
        b.close()
finally: srv.terminate()
ko = [f'{w} : {k}' for w, r in res.items() for k, v in r.items() if (k in ('deborde',) and v) or (k in ('petits', 'erreurs') and v) or (v is False and k not in ('deborde', 'panneau')) or (k == 'panneau' and v != (w < 700))]
print(json.dumps(res, ensure_ascii=False)); print('Défauts :', ko or 'aucun')
