"""The map with one, two and three directions."""
from common import *
SH=lambda pg,n:pg.locator('#plot').screenshot(path=OUT+f'm_{n}.png')
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100);pg.screenshot(path=OUT+'m_home.png');pg.evaluate("location.hash='#map'");pg.wait_for_timeout(900);pg.screenshot(path=OUT+'m_all.png',full_page=True);print('say:',pg.inner_text('#say'))
    def axes(*f):
        cur=[int(x.get_attribute('data-ax')) for x in pg.locator('#axes [aria-pressed="true"]').all()]
        for x in f:
            if x not in cur and len(cur)<3:pg.click(f'[data-ax="{x}"]');cur.append(x)
        for x in list(cur):
            if x not in f:pg.click(f'[data-ax="{x}"]');cur.remove(x)
        for x in f:
            if x not in cur:pg.click(f'[data-ax="{x}"]');cur.append(x)
        pg.wait_for_timeout(500)
    for n,f in [('year',[0]),('genre',[12]),('country',[13]),('key',[9]),('sound',[11]),('genre_year',[12,0]),('key_tempo',[9,8]),('tempo_year',[8,0]),('country_genre',[13,12]),('box',[0,8,5]),('cyl',[9,8,5]),('genre3',[12,0,5])]:
        axes(*f);SH(pg,n);print(n,'|',pg.inner_text('#say'))
    axes(12,0);pg.click('#flat');pg.wait_for_timeout(300);SH(pg,'genre_year_flat');ck('2D switch',pg.inner_text('#flat')=='3D')
    axes(8,0);bx=pg.locator('#cv').bounding_box();cx,cy=bx['x']+bx['width']*.6,bx['y']+bx['height']*.5;pg.mouse.move(cx,cy);pg.wait_for_timeout(200);ck('hover '+pg.inner_text('#tip').replace('\n',' / '),pg.is_visible('#tip'));pg.mouse.click(cx,cy);pg.wait_for_timeout(700)
    ck('pick plays: '+pg.inner_text('#here .now b'),pg.inner_text('#mplay')=='Pause' and pg.locator('#here li').count()==8);
    for k in range(9):pg.mouse.wheel(0,-300);pg.wait_for_timeout(40)
    pg.wait_for_timeout(300);SH(pg,'zoom');a=pg.inner_text('#here .now b');pg.locator('#here li[data-go]').first.click();pg.wait_for_timeout(600);ck('travel to a neighbour: '+pg.inner_text('#here .now b'),pg.inner_text('#here .now b')!=a);SH(pg,'travel')
    pg.mouse.move(cx,cy);pg.mouse.down();pg.mouse.move(cx+80,cy+30,steps=5);pg.mouse.up();pg.wait_for_timeout(200)
    t=pg.inner_text('#here .now b');pg.click('[data-swipe-map]');pg.wait_for_selector('#deck b');pg.wait_for_timeout(1000);ck('swipe from the map',pg.get_attribute('[data-from="map"]','aria-pressed')=='true')
    i0=[i for i in range(len(S)) if S[i][1]==t];X=[]
    IDX={r[0]:i for i,r in enumerate(S)}
    for k in range(8):X.append(S[IDX[pg.evaluate("JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.now")]]);ans(pg,k+1,'#yes')
    print('  centre',[(S[i][3],S[i][11]) for i in i0][:2],'shown',[(r[3],r[11]) for r in X])
    pg.evaluate("location.hash='#map'");pg.wait_for_timeout(600);ck('rings of liked songs: '+pg.inner_text('#paint').replace('\n',' ')[-60:],'8 songs' in pg.inner_text('#paint'));SH(pg,'rings')
    pg.reload();pg.wait_for_selector('#axes button',timeout=40000);pg.wait_for_timeout(1200);ck('kept after reload',pg.locator('#axes [aria-pressed="true"]').count()==2 and pg.locator('#here .now b').count()==1)
    axes(0,8,5);t0=time.time();pg.evaluate("async()=>{const c=document.getElementById('cv');const t=performance.now();for(let k=0;k<20;k++){c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));await new Promise(requestAnimationFrame)}window.ms=(performance.now()-t)/20}");print('  ms per picture while turning',round(pg.evaluate('ms'),1))
    pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(500);axes(12,8);pg.screenshot(path=OUT+'m_phone.png');ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
