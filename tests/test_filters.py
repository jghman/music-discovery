"""The filters of the map, a playlist on the map, and the way of the swipe on the map."""
from common import *
LB=json.load(open(os.path.join(ROOT,'labels.json')));IDX={r[0]:i for i,r in enumerate(S)};ST="JSON.parse(sessionStorage.getItem('unite-songs-5'))";CN=[c[0] for c in LB['countries']];GN=LB['genres']
T=lambda pg,s:pg.inner_text(s)
def rng(pg,f,k,v):
    pg.evaluate("([f,k,v])=>{const i=document.querySelectorAll(`#side [data-f='${f}'] .dual input`)[k];i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}",[f,k,v]);pg.wait_for_timeout(500)
def show(pg):pg.wait_for_function("document.getElementById('deck').style.opacity==='1'&&document.querySelector('#deck b')",timeout=20000);pg.wait_for_timeout(200)
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100);pg.evaluate("location.hash='#map'");pg.wait_for_timeout(700)
    # 1 filters
    for x in (5,4):pg.click(f'[data-ax="{x}"]') if False else None
    pg.click('[data-ax="8"]');pg.click('[data-ax="5"]');pg.click('[data-ax="4"]');pg.click('[data-ax="0"]');pg.wait_for_timeout(300);pg.click('#fbtn');pg.wait_for_timeout(300);ck('sidebar shows tempo and year first',[x.get_attribute('data-f') for x in pg.locator('#side .fl').all()]==['8','0'])
    rng(pg,8,0,90);rng(pg,8,1,100);rng(pg,0,0,1995);print('  ',T(pg,'#fn'),'|',pg.locator('#side output').all_inner_texts());n=sum(90<=r[11]<=100 and r[3]>=1995 for r in S);ck(f'count {n}',f'{n:,}' in T(pg,'#fn'));pg.screenshot(path=OUT+'n1.png')
    pg.select_option('#fadd','12');pg.click('#side [data-g="hip-hop"]');pg.wait_for_timeout(500);pg.select_option('#fadd','13');pg.select_option('#side [data-c]','DE');pg.wait_for_timeout(500);print('  ',T(pg,'#fn'));pg.screenshot(path=OUT+'n2.png')
    ok=lambda r:90<=r[11]<=100 and r[3]>=1995 and LB['mask'][IDX[r[0]]]>>GN.index('hip-hop')&1 and CN[LB['country'][IDX[r[0]]]]=='DE'
    pg.click('#fsw');show(pg);X=[]
    for k in range(8):X.append(S[IDX[pg.evaluate(ST+'.sw.now')]]);ans(pg,k+1,'#yes' if k%2 else '#no')
    ck('swipe stays inside the filters',all(ok(r) for r in X));ck('origin shown',pg.get_attribute('[data-from="filter"]','aria-pressed')=='true')
    # 3 way
    pg.click('#smapb');pg.wait_for_timeout(600);ck('directions of the map are used',pg.evaluate("[document.getElementById('sx').value,document.getElementById('sy').value].join()")=='8,0');pg.screenshot(path=OUT+'n3.png');ans(pg,9);ans(pg,10,'#no');ck('swiping goes on with the map',pg.is_visible('#cv2'))
    pg.click('[data-from=""]');show(pg);pg.select_option('#sx','5');pg.select_option('#sy','4')
    for k in range(10,24):ans(pg,k+1,'#yes' if k%3 else '#no')
    pg.wait_for_timeout(300);pg.screenshot(path=OUT+'n4.png');a=T(pg,'#deck b');bx=pg.locator('#cv2').bounding_box();pg.mouse.click(bx['x']+bx['width']*.8,bx['y']+bx['height']*.35);pg.wait_for_timeout(700);ck('a point becomes the next song: '+a+' -> '+T(pg,'#deck b'),T(pg,'#deck b')!=a and pg.evaluate(ST+'.sw.log.length')==24 and T(pg,'#play')=='Pause')
    pg.focus('#cv2');pg.keyboard.press('ArrowRight');pg.wait_for_timeout(300);ck('arrow keys on the map do not answer',pg.evaluate(ST+'.sw.log.length')==24);pg.evaluate("document.activeElement.blur()");pg.keyboard.press('ArrowRight');pg.wait_for_function(ST+'.sw.log.length===25');ck('... but on the page they do',True)
    pg.reload();pg.wait_for_selector('#deck b',timeout=40000);pg.wait_for_timeout(1200);ck('kept after reload',pg.is_visible('#cv2'))
    pg.click('#see');pg.wait_for_timeout(400);pg.click('#lmap3');pg.wait_for_timeout(1000);print('  swipe playlist:',T(pg,'#say')[:150]);ck('20 rings',pg.inner_text('#goown').startswith('20 songs'));pg.screenshot(path=OUT+'n5.png')
    # 2 playlist
    for q in '1','2','5':
        pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(300);
        if pg.is_visible('#change'):pg.click('#change');pg.wait_for_timeout(200)
        pg.click(f'button[data-p="{q}"]');pg.wait_for_timeout(1300);h=T(pg,'#head');pg.screenshot(path=OUT+'n6a.png') if q=='1' else None;pg.click('#lmap');pg.wait_for_timeout(1000);print('  example',q,h,'|',pg.locator('#axes [aria-pressed="true"]').all_inner_texts(),'|',T(pg,'#say')[:130]);pg.screenshot(path=OUT+f'n6{q}.png')
    ck('filters were cleared',T(pg,'#fbtn')=='Filters')
    # shapes with filters
    pg.click('#fbtn') if pg.get_attribute('#fbtn','aria-expanded')=='false' else None
    def axes(*f):
        for x in pg.locator('#axes [aria-pressed="true"]').all_inner_texts():pass
        cur=[int(x.get_attribute('data-ax')) for x in pg.locator('#axes [aria-pressed="true"]').all()]
        tmp=next(x for x in (1,2,3,6,7) if x not in f and x not in cur)
        if len(cur)==3:pg.click(f'[data-ax="{cur.pop()}"]')
        pg.click(f'[data-ax="{tmp}"]')
        for x in cur:pg.click(f'[data-ax="{x}"]')
        pg.click(f'[data-ax="{f[0]}"]');pg.click(f'[data-ax="{tmp}"]')
        for x in f[1:]:pg.click(f'[data-ax="{x}"]')
        pg.wait_for_timeout(400)
    axes(12);pg.click('#side [data-g="jazz"]');pg.wait_for_timeout(600);pg.screenshot(path=OUT+'n7.png');pg.click('#fclr');axes(0,8,5);rng(pg,0,0,1970);rng(pg,0,1,1999);rng(pg,8,0,100);rng(pg,8,1,130);pg.screenshot(path=OUT+'n8.png');pg.click('#fclr')
    axes(12,0);pg.click('#flat') if T(pg,'#flat')=='3D' else None;pg.wait_for_timeout(300);rng(pg,0,0,1980);rng(pg,0,1,1989);pg.screenshot(path=OUT+'n9.png');pg.click('#fclr');axes(9);pg.click('#side [data-k="0"]');pg.wait_for_timeout(400);ck('key filter '+T(pg,'#fn'),f"{sum(r[12]==0 for r in S):,}" in T(pg,'#fn'));pg.click('#fclr');axes(10);pg.click('#side [data-m="0"]');pg.wait_for_timeout(400);ck('minor '+T(pg,'#fn'),f"{sum(r[13]==0 for r in S):,}" in T(pg,'#fn'));pg.click('#fclr')
    pg.set_viewport_size({'width':375,'height':760});axes(5,8);rng(pg,8,0,120);pg.evaluate("scrollTo(0,180)");pg.wait_for_timeout(300);pg.screenshot(path=OUT+'n10.png',full_page=True);ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.evaluate("location.hash='#swipe'");pg.wait_for_timeout(1200)
    if pg.is_visible('#keep'):pg.click('#keep');pg.wait_for_timeout(1200)
    pg.screenshot(path=OUT+'n11.png',full_page=True);ck('phone width in swipe',pg.evaluate('document.documentElement.scrollWidth')<=375);ck('no errors '+str(errs[:3]),not errs);b.close()
finally:srv.terminate()
