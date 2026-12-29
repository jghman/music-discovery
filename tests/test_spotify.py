"""The export to Spotify: sign-in with an imitated Spotify, search, new playlist, and all the ways in which it can fail. The app on the home screen."""
from common import *
B={'token':[],'made':[],'added':[],'q':0,'deny':False,'code':200,'limit':0,'old':False}
def spotify(pg):
    def auth(r):
        q={k:v[0] for k,v in urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query).items()};B['auth']=q
        back=q['redirect_uri']+'?'+urllib.parse.urlencode({'error':'access_denied','state':q['state']} if B['deny'] else {'code':'abc','state':q['state']})
        r.fulfill(status=302,headers={'location':back})
    def token(r):
        d={k:v[0] for k,v in urllib.parse.parse_qs(r.request.post_data).items()};B['token'].append(d);h={'access-control-allow-origin':'*'}
        if d['grant_type']=='authorization_code':
            good=base64.urlsafe_b64encode(hashlib.sha256(d['code_verifier'].encode()).digest()).decode().rstrip('=')==B['auth']['code_challenge'];B['pkce']=good
        r.fulfill(json={'access_token':f"t{len(B['token'])}",'refresh_token':f"r{len(B['token'])}",'expires_in':3600},headers=h)
    def api(r):
        h={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-expose-headers':'Retry-After'};u=urllib.parse.urlparse(r.request.url)
        if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=h)
        if B['old']:B['old']=False;return r.fulfill(status=401,json={},headers=h)
        if B['limit']:B['limit']-=1;return r.fulfill(status=429,json={},headers={**h,'Retry-After':'1'})
        if B['code']!=200:return r.fulfill(status=B['code'],json={},headers=h)
        if u.path=='/v1/search':
            B['q']+=1;q=urllib.parse.parse_qs(u.query);B['lim']=q['limit'][0];m=re.match(r'track:"(.*)" artist:"(.*)"$',q['q'][0]);out=[]
            if m:out=[{'uri':'spotify:track:'+S[i][0],'name':S[i][1],'duration_ms':L[i]*1000,'artists':[{'name':S[i][2]}],'album':{'name':'x'}} for i in [j for j,x in enumerate(S) if m[2].lower() in x[2].lower() and m[1].lower() in x[1].lower()][:9] if has(i,85)]
            return r.fulfill(json={'tracks':{'items':out}},headers=h)
        d=json.loads(r.request.post_data)
        if u.path=='/v1/me/playlists':B['made'].append(d);return r.fulfill(status=201,json={'id':'P1','external_urls':{'spotify':'https://open.spotify.com/playlist/P1'}},headers=h)
        if u.path=='/v1/playlists/P1/items':B['added']+=d['uris'];return r.fulfill(status=201,json={'snapshot_id':'s'},headers=h)
        r.fulfill(status=404,json={},headers=h)
    pg.route('https://accounts.spotify.com/authorize**',auth);pg.route('https://accounts.spotify.com/api/token',token);pg.route('https://api.spotify.com/**',api)
said=lambda pg:pg.inner_text('#spr').replace('\n',' ')
def result(pg,w='Saved|did not|must add|no more|not have|not work'):pg.wait_for_function("w=>RegExp(w).test(document.getElementById('spr').textContent)",arg=w,timeout=60000);return said(pg)
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100,spid='client123',before=spotify);pg.context.grant_permissions(['clipboard-read','clipboard-write']);swipe(pg)
    for k in range(1,6):ans(pg,k)
    pg.click('#see');pg.wait_for_timeout(400);ids=pg.evaluate("[...document.querySelectorAll('#tr3 li')].length");pg.click('[data-spot="3"]');pg.wait_for_timeout(200)
    ck('name proposed: '+pg.input_value('#spn'),'music discovery' in pg.input_value('#spn'));ck('the copy is closed',not pg.is_visible('#spott'));pg.screenshot(path=OUT+'sp1.png')
    B['deny']=True;pg.fill('#spn','My test');pg.click('#sps');pg.wait_for_selector('#spot[open]',timeout=60000);ck('refused: '+result(pg)[:50],'did not allow' in said(pg) and not B['made']);ck('address is clean','code' not in pg.url and 'state' not in pg.url)
    B['deny']=False;pg.wait_for_timeout(300);pg.click('#sps');pg.wait_for_timeout(1500);t=result(pg);ck('saved: '+t[:60],t.startswith('Saved'));n=len(B['added']);ck(f'{n} of 20 songs added once',12<=n<=20 and len(set(B['added']))==n)
    ck('name and private',B['made'][0]['name']=='My test' and B['made'][0]['public'] is False);ck('safe sign-in',B['pkce'] and B['auth']['scope']=='playlist-modify-private' and B['auth']['redirect_uri']=='http://localhost:8132/' and B['lim']=='10')
    ck('the page continues in the swipe',pg.evaluate('location.hash')=='#swipe' and pg.is_visible('#spot'));ck('link',pg.get_attribute('#spr a','href')=='https://open.spotify.com/playlist/P1');pg.screenshot(path=OUT+'sp2.png')
    B['old']=True;B['limit']=2;k=len(B['token']);pg.click('#sps');pg.wait_for_function("!document.getElementById('sps').disabled",timeout=60000);ck('second time without sign-in, old access renewed',said(pg).startswith('Saved') and len(B['made'])==2 and B['token'][k]['grant_type']=='refresh_token')
    B['code']=403;pg.click('#sps');pg.wait_for_function("!document.getElementById('sps').disabled",timeout=60000);ck('not on the list of five: '+said(pg)[:60],'User Management' in said(pg));B['code']=200
    pg.click('#spf');ck('disconnected',pg.evaluate("localStorage.getItem('spotify-1')") is None and not pg.is_visible('#spf'))
    pg.click('#spa summary');pg.wait_for_timeout(300);ck('the copy still works',' - ' in pg.evaluate('navigator.clipboard.readText()'));pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(200);ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.screenshot(path=OUT+'sp3.png')
    pg.goto('http://localhost:8132/?code=x&state=wrong');pg.wait_for_timeout(4000);ck('a foreign return does nothing',len(B['token'])==k+1 and 'code' not in pg.url);ck('no errors '+str(errs[:3]),not errs);b.close()
    b,pg,errs,st=go(p,args=FREE,share=100,before=lambda g:g.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})"));swipe(pg)
    pg.click('#yes');pg.wait_for_timeout(1500);ck('app: the search stays on the phone',pg.evaluate("JSON.parse(localStorage.getItem('unite-songs-5')).sw.log.length")==1)
    m=json.load(open(os.path.join(ROOT,'manifest.webmanifest')));ck('manifest and icons',m['display']=='standalone' and all(os.path.exists(os.path.join(ROOT,i['src'])) for i in m['icons']));ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
