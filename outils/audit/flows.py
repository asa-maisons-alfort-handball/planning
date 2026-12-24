import json, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
import sys; site=sys.argv[1]; srv=subprocess.Popen(['python3','-m','http.server','8767','-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
mode={'post':500,'ref':'a','cmp':[]}; commits=[]
def gh(route):
    u=route.request.url; m=route.request.method
    if m=='GET' and '/contents/data/' in u:
        f=pathlib.Path(site,u.split('/contents/')[1].split('?')[0]); return route.fulfill(status=200,body=f.read_text())
    if m=='GET' and u.rstrip('/').endswith('/planning'): return route.fulfill(status=200,content_type='application/json',body=json.dumps({'permissions':{'push':True}}))
    if '/git/ref/heads' in u and m=='GET': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'object':{'sha':mode['ref']}}))
    if '/compare/' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps({'files':[{'filename':f} for f in mode['cmp']]}))
    if '/git/commits/' in u and m=='GET': return route.fulfill(status=200,content_type='application/json',body='{"tree":{"sha":"t"}}')
    if m=='POST' and mode['post']!=200: return route.fulfill(status=mode['post'],body='{}')
    if m=='POST' and '/git/trees' in u: commits.append(json.loads(route.request.post_data)); return route.fulfill(status=201,content_type='application/json',body='{"sha":"t2"}')
    if m=='POST' and '/git/commits' in u: return route.fulfill(status=201,content_type='application/json',body='{"sha":"c2"}')
    if m=='PATCH': mode['ref']='c2'; return route.fulfill(status=200,content_type='application/json',body='{}')
    return route.fulfill(status=404,body='{}')
res={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(service_workers='block'); ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**',gh)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.clock.install(time='2026-12-14T10:00:00+01:00')
    pg.goto('http://localhost:8767/admin.html#indispos'); pg.wait_for_selector('#app[data-pret]',state='attached')
    # 1. refus non réseau (422) : message d'erreur, saisie conservée, rien en attente
    mode['post']=422
    pg.click('#dpNouv'); pg.fill('#indD','2027-02-06'); pg.fill('#indM','Test refus'); pg.click('#indForm button[type=submit], #indForm .btn')
    pg.wait_for_timeout(500)
    res['refus_msg']=pg.text_content('#bloc'); res['refus_saisie']=pg.input_value('#indM'); res['refus_liste']='Test refus' in pg.text_content('#dpL')
    # 2. succès en ligne : liste à jour, formulaire vidé, contenu envoyé
    mode['post']=200
    pg.click('#indForm button[type=submit], #indForm .btn'); pg.wait_for_timeout(500)
    res['ok_msg']=pg.text_content('#msg'); res['ok_saisie']=pg.input_value('#indM'); res['ok_liste']='Test refus' in pg.text_content('#dpL')
    t=commits[-1]['tree'][0]; res['ok_fichier']=t['path']; res['ok_cles']=list(json.loads(t['content']).keys())
    # 3. conflit résolu puis rouvert (s'il y en a) ; N2 : pas de bouton hors saison
    pg.goto('http://localhost:8767/admin.html#communication'); pg.wait_for_selector('#app[data-pret]',state='attached')
    pg.click('#volets [data-volet=mairie]'); pg.click('#mairieDone'); pg.wait_for_timeout(500)
    res['mairie_msg']=pg.text_content('#msg'); res['mairie_info']=pg.text_content('#mairieF .a-gris')[:60]
    s=json.loads(commits[-1]['tree'][0]['content']); res['mairie_cles']=list(s.keys()); res['indispo_gardee']=any(i.get('m')=='Test refus' for i in s['indispos'])
    # 4. quelqu'un d'autre enregistre les réglages entre-temps : refus, rien d'écrit
    n=len(commits); mode['ref']='autre'; mode['cmp']=['data/settings.json']
    pg.click('#mairieDone'); pg.wait_for_timeout(500)
    res['conflit_msg']=pg.text_content('#bloc'); res['conflit_rien_ecrit']=len(commits)==n
    # 5. seul le code a changé : accepté
    mode['cmp']=['assets/style.css']; pg.click('#mairieDone'); pg.wait_for_timeout(500)
    res['code_seul_msg']=pg.text_content('#msg')[:30]; res['code_seul_ecrit']=len(commits)==n+1
    res['errors']=errs
    b.close()
srv.terminate(); print(json.dumps(res,ensure_ascii=False,indent=1))
