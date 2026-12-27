"""The export of a playlist as text for Spotify."""
from common import *
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100);pg.context.grant_permissions(['clipboard-read','clipboard-write']);swipe(pg);pg.wait_for_timeout(600)
    for k in range(1,6):ans(pg,k)
    pg.click('#see');pg.wait_for_timeout(300);pg.click('[data-spot="3"]');pg.wait_for_timeout(300);c=pg.evaluate('navigator.clipboard.readText()');rows=c.split('\n');ck('swipe list copied: '+rows[0],len(rows)==20 and all(' - ' in x for x in rows) and pg.inner_text('#spotm')=='The list is copied.')
    pg.screenshot(path=OUT+'s1.png');pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(200);pg.screenshot(path=OUT+'s2.png');ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375)
    pg.click('#spotx');ck('closes',not pg.is_visible('#spot'));pg.evaluate("()=>{navigator.clipboard.writeText=()=>Promise.reject()}");pg.click('[data-spot="3"]');pg.wait_for_timeout(200);ck('copy refused: list can be selected',pg.inner_text('#spotm').startswith('Select'));pg.keyboard.press('Escape');ck('Escape closes',not pg.is_visible('#spot'))
    pg.set_viewport_size({'width':1200,'height':900});pg.evaluate("location.hash='#playlist'");pg.wait_for_timeout(400);pg.locator('[data-p]').first.click();pg.wait_for_timeout(1500);pg.screenshot(path=OUT+'s3.png');pg.click('[data-spot="1"]');pg.wait_for_timeout(200);n=len(pg.input_value('#spott').split('\n'));ck(f'playlist mode: {n} songs',n==10);ck('no errors '+str(errs),not errs);b.close()
finally:srv.terminate()
