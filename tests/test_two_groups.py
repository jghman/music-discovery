"""A playlist with two groups: what they share, or separate proposals."""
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
    put(pg,pick(lambda i,r:inG(i,'classical'),5)+pick(lambda i,r:inG(i,'metal'),5));print('  ',T(pg,'#head'),'|',T(pg,'#sub'),'|',pg.locator('#parts button').all_inner_texts());ck('two parts',pg.is_visible('#parts'))
    t=pg.locator('#tracks li').all_inner_texts();print('  ',[x.replace('\n',' / ') for x in t][:10]);pg.screenshot(path=OUT+'p1.png')
    both=[x for x in t];pg.click('[data-part="1"]');pg.wait_for_timeout(500);print('  ',T(pg,'#head'),'|',T(pg,'#sub'));u=pg.locator('#tracks li').all_inner_texts();ck('a part changes the songs',u!=both);pg.screenshot(path=OUT+'p2.png');pg.click('#showp') if pg.is_visible('#showp') else None;pg.wait_for_timeout(300);pg.click('[data-part="0"]');pg.wait_for_timeout(400);pg.screenshot(path=OUT+'p3.png')
    pg.click('#eq');pg.wait_for_timeout(400);print('  equal:',T(pg,'#note'));pg.click('#reset');pg.wait_for_timeout(300);ck('reset gives the same songs',pg.locator('#tracks li').all_inner_texts()==both)
    pg.reload();pg.wait_for_selector('#tracks li',timeout=40000);pg.wait_for_timeout(600);ck('kept after reload',pg.is_visible('#parts'))
    pg.click('[data-swipe="list"]');show(pg);c=[0,0,0]
    for k in range(16):
        i=IDX[pg.evaluate(ST+'.sw.now')];m,cl=inG(i,'metal'),inG(i,'classical');c[0 if m else 1 if cl else 2]+=1;ans(pg,k+1,'#yes' if m or cl else '#no')
    print('   swipe near the list: metal, classical, other',c);ck('the swipe reaches both parts',c[0]>1 and c[1]>1);pg.wait_for_timeout(400);print('  ',T(pg,'#mat').replace('\n',' '));pg.screenshot(path=OUT+'p4.png');pg.click('#see');pg.wait_for_timeout(500);print('  ',T(pg,'#sub3'))
    put(pg,pick(lambda i,r:0<r[3]<1970,5)+pick(lambda i,r:r[3]>2010,5));print('  ',T(pg,'#head'),'|',T(pg,'#sub'));pg.screenshot(path=OUT+'p5.png')
    for q in '123456':
        pg.click('#change');pg.wait_for_timeout(200);pg.click(f'button[data-p="{q}"]');pg.wait_for_timeout(700);print('  example',q,'|',T(pg,'#head'),'|',T(pg,'#sub'),'| parts',pg.is_visible('#parts'))
    for g1,g2,f in (('classical','rock',lambda r:1970<=r[3]<1980),('jazz','punk',lambda r:85<=r[11]<=100)):
        put(pg,pick(lambda i,r:inG(i,g1) and f(r),5)+pick(lambda i,r:inG(i,g2) and f(r),5));print('  SHARED',T(pg,'#head'),'|',T(pg,'#sub'),'|',pg.locator('#parts button').all_inner_texts());print('    ',[x.replace('\n',' / ') for x in pg.locator('#tracks li').all_inner_texts()][:7]);pg.screenshot(path=OUT+'p7.png')
        if pg.is_visible('#parts'):a=pg.inner_text('#tracks');pg.click('[data-part="2"]');pg.wait_for_timeout(400);print('    ',T(pg,'#head'));pg.click('[data-part="0"]');pg.wait_for_timeout(400);ck('back to what they share',pg.inner_text('#tracks')==a)
    pg.set_viewport_size({'width':375,'height':760});put(pg,pick(lambda i,r:inG(i,'classical'),5)+pick(lambda i,r:inG(i,'metal'),5));ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.screenshot(path=OUT+'p6.png')
    ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
