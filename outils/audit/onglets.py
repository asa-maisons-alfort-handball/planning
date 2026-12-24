# Accueil, À conclure, Démarches : toutes les actions des fiches, aux trois largeurs (GitHub simulé, vraies données du dépôt, horloge au 24/12/2026).
# Usage : python3 onglets.py <dossier _site>. Les scénarios supposent les données de décembre 2026 (un envoi mairie dû, un créneau à surveiller).
import sys, json, subprocess, time, pathlib
from playwright.sync_api import sync_playwright
site, FIX = sys.argv[1], '2026-12-24T10:00:00+01:00'
RATES = []
srv = subprocess.Popen(['python3','-m','http.server','8766','-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ST = json.loads(pathlib.Path(site,'data/settings.json').read_text())
P = json.loads(pathlib.Path(site,'data/planning.json').read_text())
dem = [{'id':'x1','st':'attente','ty':'report','qui':'HBC Choisy-le-Roi','obj':'Report du match D3','codes':[P['up'][0]['code']],'was':{},'env':'2026-12-11','note':'COC en copie'},
       {'id':'x2','st':'acceptee','ty':'inversion','qui':'US Ivry','obj':'Inversion U13A','codes':[],'was':{},'env':'2026-12-01','fin':'2026-12-10'}]
writes=[]
def gh(route):
    u, m = route.request.url, route.request.method
    if m != 'GET':
        if m=='POST' and u.endswith('/git/trees'):
            for t in route.request.post_data_json['tree']:
                if t['path']=='data/settings.json': writes.append(json.loads(t['content']))
        return route.fulfill(status=200, content_type='application/json', body='{"sha":"a"}')
    if '/contents/data/' in u:
        p = u.split('/contents/')[1].split('?')[0]; f = pathlib.Path(site,p)
        body = f.read_text() if f.exists() else '{}'
        if p=='data/settings.json': body=json.dumps({**json.loads(body),'demandes':dem})
        return route.fulfill(status=200 if f.exists() else 404, body=body)
    if 'planning-sauvegarde-etat/contents/' in u: return route.fulfill(status=200, body=FIX[:10] if 'lundi' in u else '2026-12-01')
    if u.rstrip('/').endswith('/planning'): return route.fulfill(status=200, content_type='application/json', body='{"permissions":{"push":true}}')
    if '/git/ref/heads' in u: return route.fulfill(status=200, content_type='application/json', body='{"object":{"sha":"a"}}')
    if '/git/commits/' in u: return route.fulfill(status=200, content_type='application/json', body='{"tree":{"sha":"t"}}')
    return route.fulfill(status=404, body='{}')
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w,h in [(375,760),(820,1100),(1280,850)]:
        c = b.new_context(viewport={'width':w,'height':h}, service_workers='block')
        c.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')")
        c.route('https://api.github.com/**', gh)
        g = c.new_page(); g.clock.install(time=FIX); g.on('pageerror', lambda e: errs.append(str(e)))
        def go(v): g.goto(f'http://localhost:8766/admin.html#{v}'); g.reload(); g.wait_for_selector('#app[data-pret]',state='attached'); g.wait_for_timeout(500)
        dernier=lambda: writes[-1]
        def ok(n, c):
            if not c: RATES.append(f'{w} {n}')
        def ligne(tab,k):
            if g.locator('#panneau[open]').count(): g.keyboard.press('Escape'); g.wait_for_timeout(250)
            g.evaluate("k=>{const l=document.querySelector(k); const d=l.closest('details'); if(d) d.open=true}", f'#{tab} [data-k="{k}"]')
            g.locator(f'#{tab} [data-k="{k}"]').click(); g.wait_for_timeout(200)
        def clic(css): g.locator(css).first.click(); g.wait_for_timeout(900)
        go('demarches')
        ligne('demL','d:x1'); clic('#demF [data-rel]'); ok('relance', next(d for d in dernier()['demandes'] if d['id']=='x1').get('rel')==FIX[:10])
        ligne('demL','d:x2'); ok('terminée/acceptée dans son repli', g.locator('#demF [data-st]').input_value()=='acceptee')
        g.locator('#demF [data-st]').select_option('saisie'); g.wait_for_timeout(900); ok('statut', next(d for d in dernier()['demandes'] if d['id']=='x2')['st']=='saisie')
        ligne('demL','d:x1'); clic('#demF [data-dedit]'); ok('modifier : formulaire', g.locator('#demObj').input_value()=='Report du match D3' and g.locator('#demT').inner_text()=='Modifier la démarche')
        g.fill('#demObj','Objet modifié'); clic('#demOk'); ok('modification', any(d['obj']=='Objet modifié' for d in dernier()['demandes']))
        ligne('demL','d:x1'); clic('#demF [data-ddel]'); ok('retirer', all(d['id']!='x1' for d in dernier()['demandes'])); ok('panneau fermé après retrait', not g.locator('#panneau[open]').count())
        g.locator('#demL [data-k^="g:"]').first.click(); g.wait_for_timeout(200); n=len(dernier()['demandes']); clic('[data-grp]'); ok('ajouter au suivi', len(dernier()['demandes'])==n+1 and dernier()['demandes'][-1]['st']=='envoyer')
        ok('marquer envoyée proposé', g.locator('[data-envoye]').count()==1); clic('[data-envoye]'); ok('envoyée', dernier()['demandes'][-1]['st']=='attente')
        if g.locator('#panneau[open]').count(): g.keyboard.press('Escape'); g.wait_for_timeout(200)
        g.locator('#demNouv').click(); g.wait_for_timeout(200)
        if w!=375:
            g.locator('#demL [data-k]').first.click(); g.wait_for_timeout(200); ok('ligne ferme le formulaire', g.locator('#demNew').is_hidden() and g.locator('#demF').is_visible())
        else: g.keyboard.press('Escape'); g.wait_for_timeout(300); ok('échap ferme le formulaire', g.locator('#demNew').is_hidden())
        # « Créer une démarche » d'un conflit ou d'une date de report : le formulaire s'ouvre prérempli
        go('conflits'); g.evaluate("c=>{const b=document.createElement('button'); b.dataset.suivre=c; b.id='essai'; b.textContent='essai'; document.querySelector('#v-conflits').append(b)}", P['up'][0]['code']); g.locator('#essai').click(); g.wait_for_timeout(500)
        ok('démarche depuis un conflit', g.url.endswith('#demarches') and g.locator('#demNew').is_visible() and P['up'][0]['code'] in g.locator('#demCodes').input_value())
        go('a-conclure')
        first=g.locator('#ccL [data-k]').first.get_attribute('data-k'); ligne('ccL',first); clic('#ccF [data-dec]:not([data-decno])'); n=len(writes); ok('décidé demande confirmation', g.locator('#ccF [data-decconf]').count()==1)
        ok('confirmer et annuler de même largeur', len({round(x.bounding_box()['width']) for x in g.locator('#ccF .a-bts .btn').all()})==1)
        clic('#ccF [data-decx]'); ok('annuler n\'enregistre rien', len(writes)==n and g.locator('#ccF [data-decconf]').count()==0)
        clic('#ccF [data-dec]:not([data-decno])'); clic('#ccF [data-decconf]')
        ligne('ccL',first); ok('décidé visible', g.locator('#ccF [data-decno]').count()==1)
        clic('#ccF [data-dec]'); ok('saisie ouverte', g.locator('#ccF .rch').count()==1); g.fill('#ccF .rch','17:15'); clic('#ccF [data-decok]'); ok('horaire changé', any(d['code']==first and d['h']=='17:15' for d in dernier()['decides']))
        ligne('ccL',first); clic('#ccF [data-decno]'); ok('oublier', all(d['code']!=first for d in dernier().get('decides',[])))
        u13=g.locator('#ccL [data-k]:has(.a-verif)').first.get_attribute('data-k'); ligne('ccL',u13); clic('#ccF [data-alt]'); h=g.locator('#ccF .a-ft h2').inner_text(); ok('autre créneau sans enregistrer : '+h, '10:00' not in h and all(d['code']!=u13 for d in dernier().get('decides',[])))
        clic('#ccF [data-dec]'); clic('#ccF [data-decconf]'); ok('décidé sur l\'autre créneau', any(d['code']==u13 and d['h']!='10:00' for d in dernier()['decides']))
        att=g.locator('#ccL details').last.locator('[data-k]').first.get_attribute('data-k'); ligne('ccL',att); ok('déplacement en attente', 'qui reçoit' in g.locator('#ccF').inner_text())
        ok('repli resté ouvert', g.locator('#ccL details[open]').count()>=1)
        # « Histoire du match » : l'onglet Historique défile jusqu'à elle
        go('demarches'); ligne('demL','d:x1'); clic('#demF [data-hist]'); y=g.evaluate("document.querySelector('#hmBloc').getBoundingClientRect().top"); vis=g.evaluate("(document.querySelector('#hmV').getBoundingClientRect().top) < innerHeight"); ok(f'histoire du match visible ({y:.0f} px)', g.url.endswith('#historique') and vis)
        # « Voir la démarche en cours » depuis une date de report : la bonne fiche
        go('planification'); g.click('#plSel [data-pv=report]'); g.select_option('#repM', dem[0]['codes'][0]); g.wait_for_timeout(200)
        if w==375: g.locator('#rpEcr').click(); g.wait_for_timeout(200)
        clic('#rpF [data-aller]'); ok('report : fiche de la démarche', g.url.endswith('#demarches') and 'Report du match D3' in g.locator('#demF').inner_text())
        # Disponibilités : heures incohérentes refusées, date passée enregistrée sans vider la fiche
        go('indispos'); clic('#dpNouv'); g.fill('#indD','2027-02-06'); g.fill('#indA','13:00'); n=len(writes); clic('#indForm [type=submit]'); ok('fin sans début refusée', len(writes)==n and 'heure de début' in g.locator('#bloc').inner_text())
        g.fill('#indA',''); g.fill('#indD','2026-12-05'); clic('#indForm [type=submit]'); ok('date passée enregistrée', any(i['d']=='2026-12-05' for i in dernier()['indispos'])); ok('la fiche reste affichée', g.locator('#dpF h2').count()==1)
        go('accueil')
        g.locator('#accL [data-k="t:mairie"]').click(); g.wait_for_timeout(200); clic('#accF a[data-volet="mairie"]'); ok('préparer -> communication mairie', g.url.endswith('#communication') and g.locator('#panneau[open]').count()==0)
        c.close()
    b.close()
srv.terminate()
print('Échecs :', RATES or 'aucun', '· erreurs de script :', errs or 'aucune')
sys.exit(1 if RATES or errs else 0)
