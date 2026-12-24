import json, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
import sys; site=sys.argv[1]; srv=subprocess.Popen(['python3','-m','http.server','8768','-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
st={'down':False,'ref':'a'}; calls=[]
def gh(route):
    u=route.request.url; m=route.request.method; calls.append(m+' '+u.split('/planning')[-1])
    if st['down']: return route.abort()
    if m=='GET' and '/contents/data/' in u: return route.fulfill(status=200,body=pathlib.Path(site,u.split('/contents/')[1].split('?')[0]).read_text())
    if m=='GET' and u.rstrip('/').endswith('/planning'): return route.fulfill(status=200,content_type='application/json',body='{"permissions":{"push":true}}')
    if '/git/ref/heads' in u and m=='GET': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'object':{'sha':st['ref']}}))
    if '/git/commits/' in u and m=='GET': return route.fulfill(status=200,content_type='application/json',body='{"tree":{"sha":"t"}}')
    if m=='POST': return route.fulfill(status=201,content_type='application/json',body='{"sha":"n"}')
    if m=='PATCH': return route.fulfill(status=200,content_type='application/json',body='{}')
    if '/compare/' in u: return route.fulfill(status=200,content_type='application/json',body='{"files":[]}')
    return route.fulfill(status=404,body='{}')
r={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(service_workers='block'); ctx.add_init_script("localStorage.setItem('asa-admin-token','github_pat_test')"); ctx.route('https://api.github.com/**',gh)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8768/admin.html#indispos'); pg.wait_for_selector('#app[data-pret]',state='attached')
    st['down']=True; pg.reload(); pg.wait_for_selector('#app[data-pret]',state='attached'); pg.wait_for_timeout(300)
    r['bandeau']=pg.is_visible('#hl'); r['donnees']=pg.text_content('#etat')
    pg.click('#dpNouv'); pg.fill('#indD','2027-03-06'); pg.fill('#indM','Hors ligne'); pg.click('#indForm .btn'); pg.wait_for_timeout(400)
    r['msg']=pg.text_content('#msg')[:40]; r['attente']=pg.text_content('#hl')[:80]
    st['down']=False; st['ref']='b'; calls.clear(); pg.click('#hlSend'); pg.wait_for_timeout(800)
    r['envoi_msg']=pg.text_content('#msg'); r['patch']=any(c.startswith('PATCH') for c in calls); r['compare_appelé']=any('/compare/' in c for c in calls)
    r['errors']=errs; b.close()
srv.terminate(); print(json.dumps(r,ensure_ascii=False,indent=1))
