"""The home page and the links."""
from common import *
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,args=FREE,share=100);pg.screenshot(path=OUT+'h1.png',full_page=True);pg.set_viewport_size({'width':375,'height':760});pg.wait_for_timeout(200);pg.screenshot(path=OUT+'h2.png',full_page=True);ck('phone width',pg.evaluate('document.documentElement.scrollWidth')<=375);pg.set_viewport_size({'width':800,'height':1000});pg.wait_for_timeout(200);pg.screenshot(path=OUT+'h3.png')
    for h in('swipe','map','playlist','characteristics'):
        pg.evaluate("location.hash='#home'");pg.wait_for_timeout(200);pg.click(f'#ways a[href="#{h}"]');pg.wait_for_timeout(500);ck(h,pg.is_visible('#'+h) and pg.is_hidden('#home'))
    ck('no errors '+str(errs),not errs);b.close()
finally:srv.terminate()
