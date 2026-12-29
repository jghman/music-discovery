"""The swipe: sound, slow or missing Deezer, YouTube fallback, undo, final playlist."""
from common import *
def main():
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE);swipe(pg);pg.wait_for_timeout(700);lab=lambda:pg.inner_text('#play') if pg.locator('#play').count() else None
    film=pg.evaluate("document.getElementById('deck').classList.contains('film')");ck('first card can be heard',lab() is not None);
    seen=[];T=[];nf=0
    for k in range(1,31):
        T.append(ans(pg,k,'#yes' if k%3 else '#no'));pg.wait_for_timeout(60 if k%7 else 1200);nm=pg.inner_text('#deck b')+'|'+pg.inner_text('#deck .soft');seen.append(nm);f=pg.evaluate("document.getElementById('deck').classList.contains('film')");nf+=f
        if lab() is None or (not f and lab()!='Pause'):print('  no sound at',k,nm,lab(),f)
    ck(f'30 swipes: different songs {len(set(seen))}, videos {nf}, wait median {sorted(T)[15]:.2f} s, longest {max(T):.2f} s, searches {st["q"]}',len(set(seen))==30)
    pg.wait_for_timeout(2500);T=[]
    for k in range(31,37):pg.wait_for_timeout(3000);T.append(ans(pg,k,'#yes'))
    ck(f'after listening 3 s, the next song waits {max(T):.2f} s at most',max(T)<.9)
    while pg.evaluate("document.getElementById('deck').classList.contains('film')"):ans(pg,pg.evaluate(N)+1)
    pg.wait_for_timeout(300);t0=pg.inner_text('#deck b');ck('plays by itself',lab()=='Pause');pg.screenshot(path=OUT+'q1.png');pg.click('#play');pg.wait_for_timeout(100);ck('pause',lab()=='Play')
    m=pg.evaluate(N);pg.click('#back1');pg.wait_for_timeout(500);t1=pg.inner_text('#deck b');ck('undo shows the previous song',t1!=t0 and pg.evaluate(N)==m-1 and lab() is not None)
    pg.click('#see');pg.wait_for_timeout(300);ck('playlist of 20',pg.locator('#tr3 li').count()==20);pg.click('#keep');pg.wait_for_timeout(500);ck('back to the same song',pg.inner_text('#deck b')==t1)
    pg.uncheck('#auto') if pg.is_visible('#auto') else None;ans(pg,m);pg.wait_for_timeout(200);ck('switch off: waits for Play',lab()=='Play')
    pg.reload();pg.wait_for_selector('#deck b',timeout=40000);pg.wait_for_timeout(1200);ck('reload keeps song, answers and switch',pg.evaluate(N)==m and lab() is not None and not pg.is_checked('#auto'))
    pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(300);ck('phone: no sideways scroll',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.screenshot(path=OUT+'q2.png',full_page=True)
    pg.click('#again');pg.wait_for_function(f"{N}===0&&document.getElementById('deck').style.opacity==='1'",timeout=15000);ck('new search',lab() is not None);ck('no page errors '+str(errs[:3]),not errs);b.close()
    b,pg,errs,st=go(p,args=['--autoplay-policy=user-gesture-required'],share=100);pg.evaluate("()=>{const P=Audio.prototype.play;let n=0;HTMLMediaElement.prototype.play=function(){return n++?P.call(this):Promise.reject(new DOMException('x','NotAllowedError'))}}");swipe(pg);pg.wait_for_timeout(700);ck('browser refuses sound: Play is offered',pg.inner_text('#play')=='Play');pg.click('#play');pg.wait_for_timeout(200);ck('... and works',pg.inner_text('#play')=='Pause' and not errs);b.close()
    b,pg,errs,st=go(p,down=True,args=FREE);swipe(pg);pg.wait_for_timeout(800);ck('Deezer down: a video',pg.evaluate("document.getElementById('deck').classList.contains('film')"));[ans(pg,k) for k in (1,2,3)];ck('... and the swipe goes on '+str(errs),not errs and pg.locator('#play').count()==1);b.close()
    b,pg,errs,st=go(p,down=True,novid=True,args=FREE);swipe(pg);pg.wait_for_timeout(500);[ans(pg,k) for k in (1,2)];ck('nothing available: covers '+str(errs),not errs and pg.locator('#vid svg').count()==1 and pg.locator('#play').count()==0);b.close()
    b,pg,errs,st=go(p,limit=3,share=100,args=FREE);swipe(pg);pg.wait_for_timeout(500);ck('speed limit: waits and goes on',pg.locator('#play').count()==1 and not errs);b.close()
    b,pg,errs,st=go(p,badmp3=True,share=100,args=FREE);swipe(pg);pg.wait_for_timeout(2500);x=pg.evaluate("JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.log.length");ck(f'broken clips: three songs, then the videos ({st["bad"]} requests), no answer counted',st['bad']==12 and x==0 and not errs and pg.evaluate("document.getElementById('deck').classList.contains('film')"));b.close()
    b,pg,errs,st=go(p,args=FREE,share=100);swipe(pg);pg.wait_for_timeout(600);pg.evaluate("()=>{window.pl=0;const P=Audio.prototype.play;HTMLMediaElement.prototype.play=function(){window.pl++;return P.call(this)}}");pg.click('#yes');pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(1200);ck('leaving during a search: silent '+str(errs),pg.evaluate('pl')==0 and not errs);b.close()
try:main()
finally:srv.terminate()
