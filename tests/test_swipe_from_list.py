"""The swipe near a playlist, with chosen characteristics, and with all music."""
from common import *
ST="JSON.parse(sessionStorage.getItem('unite-songs-5')).sw"
IDX={r[0]:i for i,r in enumerate(S)}
def shown(pg,n,w):
    out=[]
    for k in range(n):
        pg.wait_for_function('()=>'+ST+'.now!=null',timeout=20000)
        out.append(S[IDX[pg.evaluate(ST+'.now')]]);k0=pg.evaluate(N);ans(pg,k0+1,w(k));pg.wait_for_timeout(40)
    return out
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=57);swipe(pg);ck('no other search: no choice shown',not pg.is_visible('#from'));A=shown(pg,8,lambda k:'#yes' if k%2 else '#no');fa=sum(r[5]>=50 and r[4]>=50 for r in A)
    pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(300);pg.click('[data-p="1"]');pg.wait_for_timeout(1500);pg.screenshot(path=OUT+'w1.png');pg.click('[data-swipe="list"]');pg.wait_for_function("document.getElementById('deck').style.opacity==='1'&&document.querySelector('#deck b')");pg.wait_for_timeout(500)
    ck('starts a new search',pg.evaluate(N)==0 and pg.evaluate("location.hash")=='#swipe');ck('choice shown, playlist active',pg.get_attribute('[data-from="list"]','aria-pressed')=='true' and not pg.is_visible('[data-from="wish"]'));pg.screenshot(path=OUT+'w2.png')
    pl=set(pg.evaluate("JSON.parse(sessionStorage.getItem('unite-songs-5')).ids"));B=shown(pg,15,lambda k:'#yes' if k%2 else '#no');fb=sum(r[5]>=50 for r in B);ck(f'female voice: {fb} of 15 (before {fa} of 8), none from the playlist',fb>=14 and not any(r[0] in pl for r in B))
    pg.click('#see');pg.wait_for_timeout(500);pg.uncheck('#inc');pg.wait_for_timeout(200);t=pg.locator('#tr3 li b').all_inner_texts();ck('final playlist '+str(len(t))+' | '+pg.inner_text('#from3'),len(t)==20);pg.click('#keep');pg.wait_for_timeout(500)
    n0=pg.evaluate(N);pg.click('[data-from=""]');pg.wait_for_function("document.getElementById('deck').style.opacity==='1'");ck('all music keeps the answers',pg.evaluate(N)==n0 and pg.get_attribute('[data-from=""]','aria-pressed')=='true')
    pg.evaluate("location.hash='#characteristics'");pg.wait_for_timeout(300);ck('no button without choices',not pg.is_visible('#swipe4'));pg.click('[data-i="1"]');pg.wait_for_timeout(300);pg.screenshot(path=OUT+'w3.png');pg.click('#swipe4');pg.wait_for_function("document.getElementById('deck').style.opacity==='1'&&document.querySelector('#deck b')");pg.wait_for_timeout(300)
    ck('toast '+pg.inner_text('#toast'),'Undo' in pg.inner_text('#toast'));C=shown(pg,12,lambda k:'#yes' if k%2 else '#no');ys=[r[3] for r in C];ck('aggressive eighties: years '+str(sorted(ys)),sum(1978<=y<=1992 for y in ys)==12)
    pg.reload();pg.wait_for_selector('#deck b',timeout=40000);pg.wait_for_timeout(1000);ck('reload keeps the origin',pg.get_attribute('[data-from="wish"]','aria-pressed')=='true' and pg.evaluate(N)==12)
    pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(300);pg.screenshot(path=OUT+'w4.png');ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375)
    pg.click('#again');pg.wait_for_function(f"{N}===0&&document.getElementById('deck').style.opacity==='1'",timeout=15000);pg.click('#back1');pg.wait_for_timeout(900);ck('Undo brings the earlier search back',pg.evaluate(N)==12)
    pg.evaluate("location.hash='#characteristics'");pg.wait_for_timeout(200);pg.click('#wclear');pg.wait_for_timeout(200);pg.evaluate("location.hash='#swipe'");pg.wait_for_timeout(900);ck('origin cleared: back to all music',pg.get_attribute('[data-from=""]','aria-pressed')=='true' and pg.locator('#deck b').count()==1);shown(pg,2,lambda k:'#yes')
    ck('no errors '+str(errs),not errs);b.close()
    b,pg,errs,st=go(p,args=FREE,down=True);pg.evaluate("location.hash='#characteristics'");pg.wait_for_timeout(300);pg.click('[data-i="0"]');pg.click('#swipe4');pg.wait_for_selector('#deck b',timeout=20000);pg.wait_for_timeout(500);D=shown(pg,4,lambda k:'#yes');ck('Deezer down: still works '+str(errs),not errs);b.close()
finally:srv.terminate()
