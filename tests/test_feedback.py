"""The form for corrections: what it shows, what it sends, and the tool that reads and applies the corrections."""
from common import *
import shutil,tempfile,csv
IDX={r[0]:i for i,r in enumerate(S)};got=[];bad=[0]
def to(pg,form,field): # another destination than the real one
    code,n=re.subn(r"form: '.*?', field: '.*?'",f"form: '{form}', field: '{field}'",open(os.path.join(ROOT,'feedback.js')).read());assert n==1
    pg.route('**/feedback.js',lambda r:r.fulfill(body=code,content_type='text/javascript'))
def form(pg): # an imitation of the Google Form
    to(pg,'https://docs.google.com/forms/d/e/TEST/formResponse','entry.1')
    def take(r):
        if bad[0]:return r.abort()
        got.append(urllib.parse.parse_qs(r.request.post_data));r.fulfill(body='ok')
    pg.route('https://docs.google.com/**',take)
slide=lambda pg,k,v:pg.evaluate("([k,v])=>{const x=document.querySelector(`#fix [data-k='${k}'] input`);x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}))}",[k,v])
now=lambda pg:pg.evaluate("JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.now")
try:
  with sync_playwright() as p:
    b,pg,errs,st=go(p,share=100,args=FREE,before=form);swipe(pg);i=now(pg);r=S[IDX[i]]
    pg.click('#deck [data-fix]');ck('the form shows the song',r[1] in pg.inner_text('#fixs'));ck('nothing to send yet',pg.is_disabled('#fixgo'));pg.screenshot(path=OUT+'f1.png')
    pg.keyboard.press('Escape');ck('Escape closes it',not pg.evaluate("document.getElementById('fix').open"));pg.click('#deck [data-fix]')
    slide(pg,'danceable',90);slide(pg,'relaxed',5);pg.select_option('#fix [data-k=voice] select','3');ck('counts the changes',pg.inner_text('#fixgo')=='Send 3 corrections');pg.screenshot(path=OUT+'f2.png')
    pg.locator('#fixgo').focus();pg.keyboard.press('ArrowRight');ck('arrow keys do not answer the swipe',now(pg)==i)
    bad[0]=1;pg.click('#fixgo');pg.wait_for_timeout(300);ck('a problem is told, and nothing is lost','could not be sent' in pg.inner_text('#fixn') and pg.is_enabled('#fixgo') and not got);bad[0]=0
    pg.click('#fixm summary');pg.fill('#fixc','Two "singers", {really}');pg.click('#fixgo');pg.wait_for_timeout(400);x=json.loads(got[0]['entry.1'][0])
    ck('sends only the song, the changes and the comment',set(x)=={'v','id','song','changes','comment'} and x['id']==i and set(x['changes'])=={'danceable','relaxed','voice'} and x['changes']['danceable'][1]==90)
    ck('closes, and the same song stays',not pg.evaluate("document.getElementById('fix').open") and now(pg)==i);ans(pg,1)
    pg.set_viewport_size({'width':375,'height':667});pg.click('#deck [data-fix]');pg.click('#fixm summary');pg.wait_for_timeout(200);ck('phone: no sideways scroll',pg.evaluate("(d=>d.scrollWidth<=d.clientWidth)(document.getElementById('fix'))"));pg.screenshot(path=OUT+'f3.png');pg.click('#fixx');pg.screenshot(path=OUT+'f4.png');ck('no errors '+str(errs[:2]),not errs);b.close()
    b,pg,errs,st=go(p,share=100,args=FREE,before=lambda pg:to(pg,'',''));swipe(pg);pg.evaluate("window.open=u=>{window.went=u}");pg.click('#deck [data-fix]');slide(pg,'acoustic',99);ck('offers GitHub',pg.inner_text('#fixgo')=='Continue on GitHub');pg.click('#fixgo');pg.wait_for_timeout(200);u=pg.evaluate('window.went||""')
    ck('without a Google Form: a prepared text on GitHub',u.startswith('https://github.com/jghman/music-discovery/issues/new?') and '"acoustic"' in urllib.parse.unquote_plus(u))
    b.close()
  D=tempfile.mkdtemp();os.mkdir(D+'/tools');shutil.copy(ROOT+'/songs.json',D);shutil.copy(ROOT+'/tools/feedback.py',D+'/tools');y=json.loads(json.dumps(x));y['changes']={'danceable':[1,80],'tempo':[r[11],'faster']}
  with open(D+'/a.csv','w',newline='') as f:csv.writer(f).writerows([['Time','Correction'],['1',got[0]['entry.1'][0]],['2',json.dumps(y,separators=(',',':'))]])
  run=lambda *a:subprocess.run([sys.executable,'tools/feedback.py',*a],cwd=D,capture_output=True,text=True)
  o=run('read','a.csv');R=list(csv.DictReader(open(D+'/proposals.csv')));d=next(q for q in R if q['field']=='danceable');ck('the tool joins two opinions',d['value']=='85' and d['people']=='2' and d['spread']=='10' and 'Two "singers"' in o.stdout)
  run('apply','proposals.csv');ck('nothing changes without a yes',open(D+'/songs.json').read()==open(ROOT+'/songs.json').read())
  for q in R:q['accept']='yes'
  with open(D+'/proposals.csv','w',newline='') as f:w=csv.DictWriter(f,R[0]);w.writeheader();w.writerows(R)
  run('apply','proposals.csv');N2=json.load(open(D+'/songs.json'));n=N2[IDX[i]];k=sum(q[9]<n[9] for q in S)/len(S);ck(f'accepted: danceable above {100*k:.0f}% of songs, tempo {r[11]} to {n[11]}',.8<k<.9 and n[11]==2*r[11] and n[4]==100 and [q for q in N2 if q[0]!=i]==[q for q in S if q[0]!=i])
finally:srv.terminate()
