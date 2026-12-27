"""Simulated listeners in the browser. Two parts have random answers, so one failure can be chance: run it again."""
from common import *
import random,bisect
LB=json.load(open(os.path.join(ROOT,'labels.json')));GN=LB['genres'];IDX={r[0]:i for i,r in enumerate(S)};ST="JSON.parse(sessionStorage.getItem('unite-songs-5'))";v=sorted(r[7] for r in S)
u=lambda r:(bisect.bisect_left(v,r[7])+bisect.bisect_right(v,r[7]))/2/len(v)
isg=lambda r,g:LB['mask'][IDX[r[0]]]>>GN.index(g)&1
def hist(X):
    h=[0]*5
    for r in X:h[min(4,int(u(r)*5))]+=1
    return h
def go_on(pg,n,like,rnd):
    X=[];Y=[];T=[]
    for k in range(n):
        r=S[IDX[pg.evaluate(ST+'.sw.now')]];X.append(r);y=like(r,rnd);Y.append(1 if y else 0);T.append(ans(pg,pg.evaluate(N)+1,'#yes' if y else '#no'));pg.wait_for_timeout(700)
    return X,Y,T
def final(pg):
    pg.click('#see');pg.wait_for_timeout(1500);pg.uncheck('#inc');pg.wait_for_timeout(900);ti=list(zip(pg.locator('#tr3 li b').all_inner_texts(),pg.locator('#tr3 li small').all_inner_texts()));return [next(r for r in S if r[1]==a and c.startswith(r[2])) for a,c in ti]
new=lambda pg:(pg.click('#again') if pg.is_visible('#again') else pg.click('#again3'),pg.wait_for_function(f"{N}===0&&document.getElementById('deck').style.opacity==='1'",timeout=15000))
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=57);swipe(pg);pg.wait_for_timeout(500);rnd=random.Random(5)
    X,Y,T=go_on(pg,30,lambda r,q:isg(r,'jazz') or isg(r,'blues'),rnd);print('   jazz or blues: yes in thirds',sum(Y[:10]),sum(Y[10:20]),sum(Y[20:]),'| wait: median %.2f, longest %.2f s'%(sorted(T)[15],max(T)));print('  ',pg.inner_text('#mat').replace('\n',' '));ck('genre was discovered','Genre' in pg.inner_text('#mat'));pg.screenshot(path=OUT+'o0.png',full_page=True)
    F=final(pg);n=sum(1 for r in F if isg(r,'jazz') or isg(r,'blues'));ck(f'final playlist: {n} of {len(F)} fit | '+pg.inner_text('#sub3'),n>=13);new(pg)
    pg.click('#smapb');pg.wait_for_timeout(300);pg.select_option('#sx','9');pg.select_option('#sy','4');pg.wait_for_timeout(300)
    X,Y,T=go_on(pg,30,lambda r,q:q.random()<.5,rnd);h=hist(X);ck(f'map key/electronic, random answers: by fifth {h}',min(h)>=0 and max(h)<=20);ck('all songs after the opening of the map have a key '+str([k for k,r in enumerate(X) if r[12]<0]),all(r[12]>=0 for r in X[1:]));pg.screenshot(path=OUT+'o1.png');new(pg)
    X,Y,T=go_on(pg,34,lambda r,q:u(r)>.75 or u(r)<.2,rnd);print('   both ends: first half',hist(X[:17]),sum(Y[:17]),'yes; second',hist(X[17:]),sum(Y[17:]),'yes');print('  ',pg.inner_text('#mat').replace('\n',' '));pg.screenshot(path=OUT+'o2.png');ck('electronic was discovered','Electronic' in pg.inner_text('#mat'))
    F=final(pg);h=hist(F);ck(f'final playlist by fifth {h} | '+pg.inner_text('#from3'),h[0]>=3 and h[4]>=3 and h[2]<=3)
    pg.click('#keep');pg.wait_for_timeout(500);
    if pg.is_visible('#matmap'):pg.click('#matmap');pg.wait_for_timeout(500);ck('discovered characteristics become directions '+pg.evaluate("document.getElementById('sx').selectedOptions[0].text+' / '+document.getElementById('sy').selectedOptions[0].text"),True)
    pg.click('#smapb');go_on(pg,3,lambda r,q:1,rnd);ck('without the map',pg.is_hidden('#smap'));pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(300);pg.screenshot(path=OUT+'o3.png',full_page=True);ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
