"""The choice of one kind of music."""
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
EP=[bool(inG(i,'soundtrack') and r[6]<60 and r[8]>25) for i,r in enumerate(S)] # rather intense film music
FM='soundtrack';FM='soundtrack'
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100)
    pg.click('[data-swipe=""]') if pg.locator('[data-swipe=""]').count() else pg.evaluate("location.hash='#swipe'")
    show(pg);ans(pg,1,'#no');pg.select_option('#kind',FM);pg.wait_for_timeout(700);show(pg);y=0;bad=0;kn=[]
    for k in range(34):
        i=IDX[pg.evaluate(ST+'.sw.now')];bad+=not inG(i,FM);m=EP[i];y+=m;ans(pg,k+2,'#yes' if m else '#no')
        if k in(9,19,33):pg.wait_for_timeout(1000);kn.append((k+1,y,T(pg,'#know').replace('\n',' ')))
    print('  ',kn);ck('only film music',bad==0);print('  ',T(pg,'#mat').replace('\n',' '));pg.screenshot(path=OUT+'k2.png')
    pg.click('#see');pg.wait_for_timeout(900);print('  ',T(pg,'#from3'),'|',T(pg,'#sub3'));tt=pg.locator('#tr3 li').all_inner_texts();N_=[t.replace('\n',' ')[:60] for t in tt];print('  ',N_[:20])
    pg.reload();pg.wait_for_timeout(2500);pg.evaluate("location.hash='#swipe'");pg.wait_for_timeout(500);ck('the choice is kept',pg.evaluate(ST+'.sw.kind')==FM)
    pg.set_viewport_size({'width':375,'height':760});ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.click('#again3');show(pg);ck('a new search has all kinds',pg.input_value('#kind')=='');pg.screenshot(path=OUT+'k3.png')
    ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
