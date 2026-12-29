"""Two very different tastes: the swipe looks for the second one, and the final page describes each taste with its own songs."""
from common import *
LB=json.load(open(os.path.join(ROOT,'labels.json')));IDX={r[0]:i for i,r in enumerate(S)};g=lambda r,n:LB['mask'][IDX[r[0]]]>>LB['genres'].index(n)&1
now=lambda pg:S[IDX[pg.evaluate("JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.now")]]
CHANCE=lambda pg:pg.add_init_script("let s=11;Math.random=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296}") # the same random numbers in each run
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100,before=CHANCE);swipe(pg);J=M=0
    for k in range(1,61):
        r=now(pg);j,m=g(r,'jazz') and not g(r,'metal'),g(r,'metal') and not g(r,'jazz');J+=bool(j);M+=bool(m);ans(pg,k,'#yes' if j or m else '#no')
        if min(J,M)>=4 and k>=30:break
    print(f'   {k} answers, yes: jazz {J}, metal {M}');ck('both tastes appear in the swipe',min(J,M)>=1);enough=min(J,M)>=4 # the answers contain chance: the names are tested only when there are enough songs of both
    pg.click('#see');pg.wait_for_timeout(700);T=pg.locator('.taste h2').all_inner_texts();print('  ',pg.inner_text('#head3'),'|',T,'|',pg.locator('.taste p').all_inner_texts())
    ck('each taste has a name' if enough else 'at least one taste has a name (too few songs of the other one)',len(T)>=2 and 'jazz' in ' '.join(T).lower() and 'metal' in ' '.join(T).lower() if enough else len(T)>=1);ck('20 songs in groups',pg.locator('#tr3 li').count()==20)
    t=[[x.split('\n')[0] for x in o.locator('li').all_inner_texts()] for o in pg.locator('#tr3 ol').all()];print('  ',[len(x) for x in t]);pg.screenshot(path=OUT+'t1.png',full_page=True)
    pg.set_viewport_size({'width':375,'height':700});ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.screenshot(path=OUT+'t2.png');pg.reload();pg.wait_for_selector('#tr3 li',timeout=40000);pg.wait_for_timeout(500);ck('the same tastes after a reload',pg.locator('.taste h2').all_inner_texts()==T);ck('no errors '+str(errs[:2]),not errs);b.close()
    b,pg,errs,st=go(p,args=FREE,share=100,before=CHANCE);swipe(pg);n=0
    for k in range(1,61):
        r=now(pg);y=g(r,'hip-hop');n+=bool(y);ans(pg,k,'#yes' if y else '#no')
        if n>=8:break
    pg.click('#see');pg.wait_for_timeout(700);T=pg.locator('.taste h2').all_inner_texts();print('  ',n,'yes |',pg.inner_text('#head3'),'|',T);ck('one taste stays one taste',len([x for x in T if not x.startswith('Other')])==1 and not errs);b.close()
finally:srv.terminate()
