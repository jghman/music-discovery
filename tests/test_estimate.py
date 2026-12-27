"""The panel "How well a playlist would fit you now"."""
from common import *
import random
LB=json.load(open(os.path.join(ROOT,'labels.json')));IDX={r[0]:i for i,r in enumerate(S)};ST="JSON.parse(sessionStorage.getItem('unite-songs-5'))";GN=LB['genres'];T=lambda pg,s:pg.inner_text(s)
inG=lambda i,g:LB['mask'][i]>>GN.index(g)&1
def show(pg):pg.wait_for_function("document.getElementById('deck').style.opacity==='1'&&document.querySelector('#deck b')",timeout=20000);pg.wait_for_timeout(200)
R=random.Random(4);seen=set()
def pick(f,k):
    L=[i for i,r in enumerate(S) if f(i,r) and ' - ' not in r[1]+r[2]];R.shuffle(L);o=[];A=set()
    for i in L:
        if S[i][2] not in A and len(o)<k:o.append(i);A.add(S[i][2])
    return o
def put(pg,L):
    pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(300)
    if pg.is_visible('#change'):pg.click('#change');pg.wait_for_timeout(200)
    pg.fill('#txt','\n'.join(f'{S[i][2]} - {S[i][1]}' for i in L));t=time.time();pg.click('#pf .go');pg.wait_for_timeout(600);pg.click('[data-t="rec"]') if pg.is_visible('[data-t="rec"]') else None;pg.wait_for_timeout(400)
import time
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100)
    pg.click('[data-swipe=""]') if pg.locator('[data-swipe=""]').count() else pg.evaluate("location.hash='#swipe'")
    show(pg);y=0;kn=[]
    for k in range(34):
        i=IDX[pg.evaluate(ST+'.sw.now')];m=inG(i,'jazz');y+=m;ans(pg,k+1,'#yes' if m else '#no')
        if k in(5,9,14,19,24,29,33):pg.wait_for_timeout(1100);kn.append((k+1,y,T(pg,'#know').replace('\n',' ') if pg.is_visible('#know') else '-'))
    for x in kn:print('  ',x)
    ck('the estimate is shown from three yes',all((x[2]=='-')==(x[1]<3) for x in kn));print('  ',T(pg,'#mat').replace('\n',' '));pg.screenshot(path=OUT+'k1.png',full_page=True)
    pg.click('#back1');pg.wait_for_timeout(900);ck('undo keeps the panel',pg.is_visible('#know'))
    pg.click('#see');pg.wait_for_timeout(900);pl=pg.evaluate(ST+'.sw.list') or [];print('  ',T(pg,'#sub3'),len(pl));
    pg.set_viewport_size({'width':375,'height':760});ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375)
    ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
