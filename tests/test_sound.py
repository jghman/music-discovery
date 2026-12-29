"""Clips that begin with silence, are too quiet, or have no sound. Tracks that are not songs."""
from common import *
def tone(parts): # [(seconds, height from 0 to 1)], 16 bits
    d=[int(32000*a*math.sin(k/6)) for s,a in parts for k in range(int(8000*s))];return b'RIFF'+struct.pack('<I',36+2*len(d))+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,8000,16000,2,16)+b'data'+struct.pack('<I',2*len(d))+struct.pack(f'<{len(d)}h',*d)
KIND={'usual':tone([(30,.4)]),'late':tone([(9,.001),(21,.4)]),'quiet':tone([(30,.02)]),'nothing':tone([(30,.0004)])}
HOOK=lambda pg:pg.add_init_script("window.sounds=[];const A=window.Audio;window.Audio=function(...a){const x=new A(...a);sounds.push(x);return x}")
PLAYS="()=>sounds.find(x=>x.src&&!x.paused)"
MEASURE="""async()=>{const u=sounds.find(x=>x.src&&!x.paused).src,b=await(await fetch(u)).arrayBuffer(),w=await new OfflineAudioContext(1,1,44100).decodeAudioData(b),x=w.getChannelData(0);const db=(a,z)=>{let e=0;for(let k=a*44100;k<z*44100;k++)e+=x[k]**2;return 10*Math.log10(e/(z-a)/44100+1e-12)};let p=0;for(const v of x)p=Math.max(p,Math.abs(v));return {blob:u.startsWith('blob:'),sec:w.duration,first:db(1,2),all:db(0,Math.floor(w.duration)),peak:p}}"""
IDX={r[0]:i for i,r in enumerate(S)};now=lambda pg:IDX[pg.evaluate("(x=>typeof x==='number'?x:x)(JSON.parse(sessionStorage.getItem('unite-songs-5')).sw.now)")]
def walk(pg,n):
    seen=[now(pg)]
    for k in range(1,n+1):ans(pg,k,'#no' if k%3 else '#yes');seen.append(now(pg))
    return seen
try:
  with sync_playwright() as p:
    for k in ('usual','late','quiet'):
        b,pg,errs,st=go(p,args=FREE,share=100,mp3=lambda i:KIND[k],before=HOOK);swipe(pg);pg.wait_for_function(PLAYS,timeout=20000);m=pg.evaluate(MEASURE)
        ck(f"{k}: {m['sec']:.1f} s, {m['all']:.0f} dB, starts at {m['first']:.0f} dB",m['blob'] and m['peak']<1 and abs(m['sec']-(21.5 if k=='late' else 30))<.3 and m['all']>-25 and m['first']>-25);ck('no errors '+str(errs[:2]),not errs);b.close()
    asked=[]
    def some(i):asked.append(i);return KIND['nothing'] if i%2 else KIND['usual']
    b,pg,errs,st=go(p,args=FREE,share=100,mp3=some);swipe(pg);seen=walk(pg,8)
    ck('clips without sound are skipped',all(i%2==0 for i in seen) and any(i%2 for i in asked) and not errs);b.close()
    no=json.load(open(os.path.join(ROOT,'not-songs.json')));ck(f'{len(no)} tracks are not songs, and "Tuning" is one of them',all(k in IDX for k in no) and 'Tuning' in [S[IDX[k]][1] for k in no])
    odd=json.dumps([r[0] for i,r in enumerate(S) if i%2]) # imagine that every second track is not a song
    b,pg,errs,st=go(p,args=FREE,share=100,before=lambda pg:pg.route('**/not-songs.json',lambda r:r.fulfill(body=odd,content_type='application/json')));swipe(pg);seen=walk(pg,16);ck('the swipe leaves them out',all(i%2==0 for i in seen))
    pg.click('#see');pg.wait_for_timeout(500);T=pg.locator('#tr3 li').all_inner_texts();even={key(r[1]) for i,r in enumerate(S) if i%2==0};ck(f'the final playlist also ({len(T)} songs)',len(T)==20 and all(any(key(l) in even for l in t.split('\n')) for t in T));ck('no errors '+str(errs[:2]),not errs);b.close()
finally:srv.terminate()
