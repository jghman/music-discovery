"""Shared by all tests: a local server, a browser, and imitations of Deezer and YouTube. No test uses the real services.
go() opens the page. share is the percentage of songs that the imitated Deezer has. ck() prints ok or FAIL. ans() answers yes or no and waits for the next song."""
import subprocess,sys,os,time,json,re,urllib.parse,struct,math,hashlib,base64
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));OUT=os.path.join(ROOT,'tests','pictures','');os.makedirs(OUT,exist_ok=True)
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
from playwright.sync_api import sync_playwright
YT=r"""window.calls=[];window.YT={Player:function(id,o){const el=document.getElementById(id),f=document.createElement('iframe');f.srcdoc='<body style="background:#223;color:#fff">video';el.replaceWith(f);window.mk=o;const S=n=>o.events.onStateChange({data:n});calls.push(['new',o.videoId,o.playerVars.autoplay]);setTimeout(()=>{this.loadVideoById=a=>{calls.push(['load',a.videoId,a.startSeconds,a.endSeconds]);S(3);S(1)};this.cueVideoById=a=>{calls.push(['cue',a.videoId,a.startSeconds,a.endSeconds]);S(5)};this.playVideo=()=>{calls.push(['play']);S(3);S(1)};this.pauseVideo=()=>{calls.push(['pause']);S(2)};this.stopVideo=()=>{calls.push(['stop']);S(5)};this.destroy=()=>calls.push(['destroy']);o.events.onReady();if(o.playerVars.autoplay)S(1)},400)}};setTimeout(()=>onYouTubeIframeAPIReady(),50)"""
n=8000*3;wav=b'RIFF'+struct.pack('<I',36+n)+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,8000,8000,1,8)+b'data'+struct.pack('<I',n)+bytes(128+int(20*math.sin(k/3)) for k in range(n))
S=json.load(open(os.path.join(ROOT,'songs.json')));L=json.load(open(os.path.join(ROOT,'lengths.json')));V=json.load(open(os.path.join(ROOT,'videos.json')));vid={S[i][2]+S[i][1] for i in range(len(S)) if V.get(S[i][0],{}).get('v')}
srv=subprocess.Popen([sys.executable,'-m','http.server','8132','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
N="JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.log.length"
import unicodedata
byt={}
def key(x):return re.sub(r'\W+','',x.lower())
for i,r in enumerate(S):byt.setdefault(key(r[2]+r[1]),i)
def has(i,share):return int(hashlib.md5(S[i][0].encode()).hexdigest(),16)%100<share
def go(p,share=45,down=False,limit=0,delay=.05,args=(),badmp3=False,novid=False,spid='',before=None,mp3=None):
    b=p.chromium.launch(args=list(args));c=b.new_context(viewport={'width':1200,'height':900});pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));st={'q':0,'lim':limit,'bad':0}
    def dz(r):
        if down:return r.abort()
        q=urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query);f=q['callback'][0];st['q']+=1
        if st['lim']>0:st['lim']-=1;return r.fulfill(body=f+'({"error":{"code":4,"message":"Quota limit exceeded"}})',content_type='text/javascript')
        m=re.match(r'artist:"(.*)" track:"(.*)"$',q['q'][0]);out=[]
        if m:
            for i in [j for j,x in enumerate(S) if m[1] and m[1].lower() in x[2].lower() and m[2].lower() in x[1].lower()][:9]:
                if has(i,share):out.append({'title':S[i][1],'duration':L[i],'preview':f'https://cdnt-preview.dzcdn.net/{i}.mp3','link':'https://www.deezer.com/track/1','artist':{'name':S[i][2]},'album':{'title':'x','cover_big':'https://cdn-images.dzcdn.net/x.png'}})
        time.sleep(delay);r.fulfill(body=f'{f}({json.dumps({"data":out})})',content_type='text/javascript')
    pg.route('https://api.deezer.com/**',dz)
    def mp(r):
        if badmp3:st['bad']+=1;return r.fulfill(status=403,body='no')
        i=int(re.search(r'/(\d+)\.mp3',r.request.url)[1]);r.fulfill(body=mp3(i) if mp3 else wav,content_type='audio/wav',headers={'access-control-allow-origin':'*'})
    pg.route('https://cdnt-preview.dzcdn.net/**',mp);pg.route('https://cdn-images.dzcdn.net/**',lambda r:r.fulfill(body=PNG,content_type='image/png'))
    pg.route('**/iframe_api',lambda r:r.fulfill(body=YT,content_type='text/javascript'))
    code=open(os.path.join(ROOT,'spotify.js')).read();pg.route('**/spotify.js',lambda r:r.fulfill(body=re.sub(r"SPOTIFY_ID = '.*?'",f"SPOTIFY_ID = '{spid}'",code),content_type='text/javascript')) # the tests never use the real application
    pg.route('https://docs.google.com/**',lambda r:r.abort()) # the tests never write to the real form for corrections
    if before:before(pg)
    if novid:pg.route('**/videos.json',lambda r:r.fulfill(status=404,body=''))
    pg.goto('http://localhost:8132/',wait_until='domcontentloaded');pg.wait_for_function("document.querySelector('#home>div p')&&!/Loading/.test(document.querySelector('#home>div p').textContent)",timeout=60000);pg.wait_for_timeout(500)
    return b,pg,errs,st
def ck(n,x):print('ok  ' if x else 'FAIL',n,flush=True)
def swipe(pg):pg.evaluate("location.hash='#swipe'");pg.wait_for_selector('#deck b',timeout=30000)
def ans(pg,k,w='#yes'):
    pg.click(w);t=time.time();pg.wait_for_function(f"n=>{N}===n&&document.getElementById('deck').style.opacity==='1'",arg=k,timeout=20000);return time.time()-t
FREE=['--autoplay-policy=no-user-gesture-required']
