# Planification et Date de report : toutes les actions, aux trois largeurs (GitHub simulé, vraies données du dépôt, horloge au 24/12/2026).
# Usage : python3 planification.py <dossier _site> [dossier de captures]. Les scénarios supposent les données de décembre 2026 (week-end des 30-31 janvier à conclure).
import sys, json, subprocess, time, pathlib, re
from playwright.sync_api import sync_playwright
site, out, FIX = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None, '2026-12-24T10:00:00+01:00'
if out: pathlib.Path(out).mkdir(parents=True, exist_ok=True)
ST = json.loads(pathlib.Path(site, 'data/settings.json').read_text()); RATES = []; errs = []; writes = []; plus = {}
def gh(route):
    u, m = route.request.url, route.request.method
    if m != 'GET':
        if m == 'POST' and u.endswith('/git/trees'):
            for t in route.request.post_data_json['tree']:
                if t['path'] == 'data/settings.json': writes.append(json.loads(t['content']))
        return route.fulfill(status=200, content_type='application/json', body='{"sha":"a"}')
    if '/contents/data/' in u:
        p = u.split('/contents/')[1].split('?')[0]; f = pathlib.Path(site, p)
        return route.fulfill(status=200 if f.exists() else 404, body=json.dumps({**ST, **plus}) if p == 'data/settings.json' else f.read_text() if f.exists() else '{}')
    if u.rstrip('/').endswith('/planning'): return route.fulfill(status=200, content_type='application/json', body='{"permissions":{"push":true}}')
    if '/git/ref/heads' in u: return route.fulfill(status=200, content_type='application/json', body='{"object":{"sha":"a"}}')
    if '/git/commits/' in u: return route.fulfill(status=200, content_type='application/json', body='{"tree":{"sha":"t"}}')
    return route.fulfill(status=404, body='{}')
srv = subprocess.Popen(['python3', '-m', 'http.server', '8768', '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w, h in [(375, 812), (820, 1180), (1180, 820), (1280, 900)]:
        c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block', permissions=['clipboard-read', 'clipboard-write'])
        c.add_init_script("try { localStorage.setItem('asa-admin-token','github_pat_test') } catch { }"); c.route('https://api.github.com/**', gh)
        g = c.new_page(); g.clock.install(time=FIX); g.on('pageerror', lambda e: errs.append(f'{w} {e}')); grand, tel = w >= 1280, w < 700
        def ok(n, v):
            if not v: RATES.append(f'{w} {n}')
        def shot(n):
            if out: g.evaluate('scrollTo(0,0)'); g.screenshot(path=f'{out}/{n}-{w}.png', full_page=not g.locator('#panneau[open]').count())
        def go(v='planification'): g.goto('about:blank'); g.goto(f'http://localhost:8768/admin.html#{v}'); g.wait_for_selector('#app[data-pret]', state='attached'); g.wait_for_timeout(400)
        def ferme():
            if g.locator('#panneau[open]').count(): g.keyboard.press('Escape'); g.wait_for_timeout(250)
        def ligne(t): ferme(); g.locator('#plL .a-lm', has=g.locator(f'.tm:text-is("{t}")')).first.click(); g.wait_for_timeout(200)
        def clic(css): g.locator(css).first.click(); g.wait_for_timeout(700)
        def aller(k): ferme(); g.evaluate("k=>{const s=document.querySelector('#plS'); if(![...s.options].some(o=>o.value===k)) s.append(new Option(k,k)); s.value=k; s.dispatchEvent(new Event('change',{bubbles:true}))}", k); g.wait_for_timeout(250)
        etat = lambda: g.inner_text('#etat'); titre = lambda: g.inner_text('#plF .a-ft h2')
        deborde = lambda n: ok('déborde : ' + n, g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        petits = lambda n: ok('moins de 44 px : ' + n + ' ' + str(P_ := g.evaluate("[...document.querySelectorAll('.a-page button,.a-page select,.a-page a,#panneau button')].filter(e=>e.offsetParent&&!e.matches('.a-pv')&&e.getBoundingClientRect().height<43.9).map(e=>e.textContent.trim()||e.id)")), not P_)

        # --- week-end à conclure : forme selon la largeur
        plus = {}; go(); shot('plan'); deborde('week-end'); petits('week-end')
        ok('frise ou vertical', g.locator('.a-frise').count() == int(grand) and g.locator('.a-week').count() == int(not grand))
        ok('aide au glisser sur ordinateur seulement', g.locator('#plInfo').count() == int(grand))
        ok('fiche visible', g.locator('#plF').is_visible() == (not tel))
        n = g.locator('#plL .a-lm').count(); ok('quatre lignes', n == 4)
        g.locator('#plL .a-st [data-copy]').click(); g.wait_for_timeout(200); ok('copier les lignes', len(g.evaluate('navigator.clipboard.readText()').split('\n')) == 4 and g.locator('#msg.on').is_visible())
        # --- fixé : fiche sans horaire à changer
        g.locator('#plL .a-pv:not(.a-pro)').first.click(); g.wait_for_timeout(250); ok('match fixé', 'fixé dans Gesthand' in g.inner_text('#plF') and g.locator('#plF [data-rep]').count() == 1 and g.locator('#plF [data-dec]').count() == 0); shot('fixe')
        # --- essai par « Autres créneaux », puis retour
        ligne('U13A'); avant = titre(); clic('#plF [data-alt]'); k = len(writes)
        ok('essai', titre() != avant and "Horaire à l'essai" in g.inner_text('#plF') and "1 horaire à l'essai" in etat() and g.locator('.a-pv.a-essai').count() >= 1); shot('essai')
        ok('une barre d\'essais seulement si elle sert', g.locator('.a-ess').count() == 0)
        clic('#plF [data-plno]'); ok('annuler l\'essai', titre() == avant and 'essai' not in etat() and len(writes) == k)
        clic('#plF [data-alt]'); g.locator('#plF [data-alt]', has_text=avant.split(' à ')[1]).first.click(); g.wait_for_timeout(300); ok('revenir à la proposition efface l\'essai', 'essai' not in etat() and titre() == avant)
        # --- deux essais : barre, confirmation, enregistrement
        clic('#plF [data-alt]'); ligne('U11B'); clic('#plF [data-alt]'); ferme(); ok('deux essais', "2 horaires à l'essai" in etat() and g.locator('.a-ess').is_visible()); shot('deux-essais'); deborde('deux essais')
        clic('[data-pltous="1"]'); ok('noter tous : confirmation', len(writes) == k and g.locator('.a-ess [data-plok]').count() == 1)
        ok('boutons de même largeur', len({round(x.bounding_box()['width']) for x in g.locator('.a-ess .btn').all()}) == 1)
        clic('[data-pltous="0"]'); clic('[data-pltous="1"]'); clic('[data-plok]'); ok('noter tous', len(writes) == k + 1 and len(writes[-1]['decides']) == 2 + len(ST.get('decides', [])) and 'essai' not in etat())
        ligne('U11B'); ok('décidé', g.locator('#plF [data-decno]').count() == 1 and g.locator('.a-pv.a-dec').count() >= 1); shot('decide')
        clic('#plF [data-dec]'); g.fill('#plF .rch', '17:15'); clic('#plF [data-decok]'); ok('changer l\'horaire', any(d['h'] == '17:15' for d in writes[-1]['decides']))
        ligne('U11B'); nd = len(writes[-1]['decides']); clic('#plF [data-decno]'); ok('oublier', len(writes[-1]['decides']) == nd - 1)
        # --- « Décidé » : confirmation, puis match suivant ; tout annuler
        go(); ligne('U11B'); k = len(writes); clic('#plF [data-dec]'); ok('décidé demande confirmation', g.locator('#plF [data-decconf]').count() == 1 and len(writes) == k)
        clic('#plF [data-decx]'); ok('annuler', len(writes) == k); clic('#plF [data-dec]'); clic('#plF [data-decconf]'); ok('décidé enregistré, match suivant', len(writes) == k + 1 and g.inner_text('#plF .tm') != 'U11B')
        go(); ligne('U13A'); clic('#plF [data-alt]'); ferme(); clic('#plN [data-sem]:last-child:not([data-sem=""])' if not grand else '#plN [aria-label="Week-end suivant"]'); ok('essai sur un autre week-end : barre', g.locator('.a-ess').count() == 1); clic('.a-ess [data-plno="*"]'); ok('tout annuler', 'essai' not in etat() and g.locator('.a-ess').count() == 0)
        clic('#plN [aria-label="Week-end précédent"]'); ok('flèches', g.locator('#plL .a-lm').count() >= 4)
        # --- ordinateur : glisser-déposer et clavier ; ailleurs, rien ne se glisse
        go(); src = g.locator('.a-pv[data-gl]', has_text='U11B').bounding_box(); g.mouse.move(src['x'] + 10, src['y'] + 12); g.mouse.down(); g.mouse.move(src['x'] + 40, src['y'] + 14, steps=4)
        if grand:
            z = g.locator('[data-jour]').last.bounding_box(); g.mouse.move(z['x'] + z['width'] * .6, z['y'] + 30, steps=8); ok('zones permises et verdict', g.locator('.a-lib').count() >= 1 and 'U11B, dim.' in g.inner_text('#plInfo')); shot('glisser')
            g.mouse.up(); g.wait_for_timeout(300); ok('déposé', titre().startswith('dim.') and "1 horaire à l'essai" in etat())
            t0 = titre(); g.locator('.a-pv[data-gl]', has_text='U11B').focus(); g.keyboard.press('ArrowRight'); g.wait_for_timeout(200); ok('clavier', titre() != t0 and g.evaluate("document.activeElement.matches('.a-pv')"))
            # essai impossible : par-dessus le match fixé de D1
            g.locator('.a-pv[data-gl]', has_text='U13B').hover(); s = g.locator('.a-pv[data-gl]', has_text='U13B').bounding_box(); d1 = g.locator('.a-pv:not(.a-pro)', has_text='D1').first.bounding_box()
            g.mouse.move(s['x'] + 5, s['y'] + 10); g.mouse.down(); g.mouse.move(d1['x'] + 5, d1['y'] + 10, steps=8); ok('verdict impossible', 'impossible' in g.inner_text('#plInfo')); g.mouse.up(); g.wait_for_timeout(300)
            ok('fiche impossible', 'Horaire impossible' in g.inner_text('#plF') and g.locator('#plF .pri').inner_text() == "Annuler l'essai" and g.locator('#plF [data-rep]').count() == 1); shot('impossible')
            ok('noter tous ignore l\'impossible', g.locator('[data-pltous="1"]').inner_text() == 'Noter U11B comme décidé')
            k = titre(); s = g.locator('.a-pv[data-gl]', has_text='U11A').bounding_box(); g.mouse.move(s['x'] + 5, s['y'] + 10); g.mouse.down(); g.mouse.move(s['x'] + 90, s['y'] + 10, steps=4); g.keyboard.press('Escape'); g.mouse.up(); g.wait_for_timeout(200); ok('échap abandonne le glisser', "2 horaires à l'essai" in etat())
        else: g.mouse.up(); g.wait_for_timeout(200); ok('pas de glisser-déposer', 'essai' not in etat())
        # --- Juilliottes, indisponibilités, match d'un entraîneur ailleurs, week-end sans rien à conclure
        plus = {'indispos': [{'d': '2027-01-30', 'm': 'Tournoi de badminton', 'de': '13:00', 'a': '16:00'}, {'d': '2027-01-31', 'm': 'Forum des seniors'}], 'prets': [{'d': '2027-01-30', 'm': 'Prêt', 'de': '14:00', 'a': '20:00'}]}
        go(); aller('2027-04'); shot('indisponible'); deborde('indisponible'); x = g.inner_text('#plL')
        ok('indisponibilités et prêt visibles', 'Tournoi de badminton' in x and 'Juilliottes' in x and 'Palais indisponible' in x)
        ok('sans créneau libre', 'Aucun créneau libre' in x)
        g.locator('#plL .a-lm:has(.a-urgent)').first.click(); g.wait_for_timeout(250); ok('sans créneau : trouver une date', g.locator('#plF .pri').get_attribute('data-rep') is not None); shot('sans-creneau')
        clic('#plF .pri'); ok('vers Date de report', g.locator('#rep').is_visible() and g.locator('#repM').input_value() != '' and not g.locator('#panneau[open]').count() and 'reporter' in etat())
        plus = {}; go(); aller('2027-08'); shot('n2-ailleurs'); deborde('n2'); q = g.locator('#plL button.a-bt, #plL button.a-bv'); ok('match N2 ailleurs', q.count() >= 1)
        if q.count(): q.first.click(); g.wait_for_timeout(250); ok('fiche du match N2', g.inner_text('#plF .tm') == 'N2'); shot('n2-fiche')
        ferme(); aller('2027-02'); shot('rien'); ok('rien à conclure', 'Rien à conclure' in g.inner_text('#plL')); deborde('rien')
        # --- Date de report
        go(); clic('#plSel [data-pv=report]'); ok('aucun match choisi', 'Choisis un match' in g.inner_text('#rpL') or g.locator('#repM').input_value() != ''); g.select_option('#repM', 'WAHBOPR'); g.wait_for_timeout(250); shot('report'); deborde('report'); petits('report')
        ok('six week-ends, un conseillé', g.locator('.a-cw').count() == 6 and g.locator('.a-cons').count() == 1)
        ok('mail à droite, ou dans le panneau sur téléphone', g.locator('#rpF').is_visible() == (not tel) and g.locator('#rpEcr').is_visible() == tel)
        ok('rappel du justificatif', 'justificatif à la COC' in g.locator('#rpF').text_content())
        nb = g.locator('#rpF [data-copy]').get_attribute('data-copy').count('•'); g.locator('.a-cw input').nth(3).check(); ok('date cochée ajoutée au mail', g.locator('#rpF [data-copy]').get_attribute('data-copy').count('•') == nb + 1 and g.evaluate("document.activeElement.dataset.coch!==undefined"))
        if tel: g.click('#rpEcr'); g.wait_for_timeout(300); ok('panneau du mail', g.locator('#panneau[open] #repCop').is_visible()); shot('mail')
        g.click('#repCop'); g.wait_for_timeout(200); ok('mail copié', 'Bonjour' in g.evaluate('navigator.clipboard.readText()') and g.locator('#msg.on').is_visible())
        clic('#rpF [data-suivre]'); ok('noter dans Démarches', g.url.endswith('#demarches') and g.locator('#demTy').input_value() == 'report' and 'WAHBOPR' in g.locator('#demCodes').input_value() and g.locator('#demNew').is_visible())
        go(); clic('#plSel [data-pv=report]'); g.select_option('#repM', 'WAGQYHJ'); g.wait_for_timeout(250); clic('[data-rtout]'); ok('tous les week-ends', g.locator('.a-cw').count() > 6 and g.locator('.a-cw .a-urgent').count() > 0); shot('report-domicile'); deborde('report à domicile')
        clic('[data-rtout]'); ok('les meilleurs', g.locator('.a-cw').count() == 6)
        while g.locator('.a-cw input:checked').count(): g.locator('.a-cw input:checked').first.click()
        ok('aucune date : rien à copier', g.locator('#repCop').is_disabled())
        # --- autre largeur sans recharger
        go(); g.set_viewport_size({'width': 820 if grand else 1280, 'height': 900}); g.wait_for_timeout(300); ok('changement de largeur', g.locator('.a-frise').count() == int(not grand) and g.locator('#plF').is_visible())
        c.close()
    b.close()
finally: srv.terminate()
print('Échecs :', RATES or 'aucun', '· erreurs de script :', errs or 'aucune')
sys.exit(1 if RATES or errs else 0)
