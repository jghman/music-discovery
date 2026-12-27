"""Genres and countries."""
from common import *
LB=json.load(open(os.path.join(ROOT,'labels.json')));G=LB['genres'];CN=[c[0] for c in LB['countries']];IDX={r[0]:i for i,r in enumerate(S)}
ST="JSON.parse(sessionStorage.getItem('unite-songs-5')).sw"
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=57);pg.evaluate("location.hash='#characteristics'");pg.wait_for_timeout(400);pg.screenshot(path=OUT+'x1.png')
    ck('17 genres, countries '+str(pg.locator('#i_country option').count()),pg.locator('[data-o="genre"]').count()==17)
    pg.locator('[data-o="genre"]',has_text='jazz').click();pg.locator('[data-o="genre"]',has_text='blues').click();pg.wait_for_timeout(200);a=pg.locator('#tr4 li small').all_inner_texts();ck('jazz or blues: '+' | '.join(a[:4]),len(a)==10)
    pg.locator('[data-o="genre"]',has_text='blues').click();pg.select_option('#i_country','JP');pg.wait_for_timeout(300);a=pg.locator('#tr4 li small').all_inner_texts();print('  jazz, Japan:',a[:3],pg.is_visible('#swipe4'))
    pg.click('#wclear');pg.locator('[data-i="4"]').click();pg.wait_for_timeout(300);pg.screenshot(path=OUT+'x2.png');ck('idea sets both',pg.input_value('#i_country')=='DE' and pg.locator('[data-o="genre"][aria-pressed="true"]').all_inner_texts()==['hip-hop']);pg.click('#swipe4');pg.wait_for_selector('#deck b');pg.wait_for_timeout(1200)
    ok=0;H=G.index('hip-hop');D=CN.index('DE');arts=set()
    for k in range(12):
        i=IDX[pg.evaluate(ST+'.now')];ok+=(LB['mask'][i]>>H&1) and LB['country'][i]==D;arts.add(S[i][2]);ans(pg,k+1,'#yes' if k%2 else '#no')
    ck(f'swipe: {ok} of 12 are German hip-hop, {len(arts)} artists',ok==12);pg.screenshot(path=OUT+'x3.png');print('  card:',pg.inner_text('#deck small'))
    pg.click('#see');pg.wait_for_timeout(400);n=pg.locator('#tr3 li small').all_inner_texts();ti=pg.locator('#tr3 li b').all_inner_texts();M=[any(S[i][1]==b and x.startswith(S[i][2]) and LB['mask'][i]>>H&1 and LB['country'][i]==D for i in range(len(S))) for b,x in zip(ti,n)];ck('final playlist stays: '+n[0],len(n)==20 and all(M))
    pg.reload();pg.wait_for_selector('#tr3 li',timeout=40000);pg.evaluate("location.hash='#characteristics'");pg.wait_for_timeout(400);ck('kept after reload',pg.input_value('#i_country')=='DE')
    pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(200);ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.screenshot(path=OUT+'x4.png')
    pg.set_viewport_size({'width':1200,'height':900});pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(300);pg.locator('button[data-p="4"]').click();pg.wait_for_timeout(1200);pg.click('#showp');pg.wait_for_timeout(200);print('  headline:',pg.inner_text('#head'),'|',pg.locator('#tracks li small').all_inner_texts()[:3]);pg.screenshot(path=OUT+'x5.png');ck('no errors '+str(errs),not errs);b.close()
finally:srv.terminate()
