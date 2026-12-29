/* Finds a 30-second sound clip of a song in the public search of Deezer. No key is needed.
   Deezer does not let other pages read its answers with fetch, so they arrive as a script that calls a function (JSONP), as its documentation proposes.
   The addresses of the clips expire after some time, so each clip is looked up when its song appears, and nothing is stored. */
function makeDeezer(ask) {
  const flat = s => s.normalize('NFKD').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const plain = s => s.replace(/[(\[].*?[)\]]/g, ' ').replace(/\s[-–—]\s.*$/, ' ').replace(/\s(feat|ft|featuring)\b.*$/i, ' ').replace(/"/g, ' ').replace(/\s+/g, ' ').trim() || s.replace(/"/g, ' ').trim();
  const lead = s => (s.replace(/[(\[].*?[)\]]/g, ' ').trim() || s).replace(/\s(feat|ft|featuring|with|vs)\b.*$/i, '').replace(/"/g, ' ').trim();
  const OTHER = /\b(live|remix|rmx|mix|karaoke|instrumental|acoustic|demo|cover|tribute|lullaby|8 bit|sped up|slowed|unplugged|medley|commentary|interview|reprise|piano version|arrange)\b/g; // another version, unless our title says the same
  const kinds = s => [...new Set(flat(s).match(OTHER) || [])].sort().join();
  const has = (a, b) => ` ${a} `.includes(` ${b} `);

  const alike = (a, b) => { const x = new Set(a.split(' ')), y = b.split(' '); return y.filter(w => x.has(w)).length / y.length; }; // share of the words of b that are in a
  const numbers = s => (s.match(/\b(\d+|[ivx]+)\b/g) || []).map(n => n.replace(/^0+(?=\d)/, ''));
  const agree = (a, b) => { const x = numbers(a); return numbers(b).every(n => x.includes(n)); }; // "7 Ghosts" is not "8 Ghosts"

  ask ||= q => new Promise((ok, no) => {
    const f = 'dz' + Math.random().toString(36).slice(2), s = document.createElement('script');
    const end = (g, x) => { clearTimeout(t); self[f] = () => { delete self[f]; }; s.remove(); g(x); }, t = setTimeout(() => end(no, Error('slow')), 7000);
    self[f] = r => r?.error ? end(no, Error('limit')) : end(ok, r?.data || []);
    s.onerror = () => end(no, Error('blocked')); s.src = `https://api.deezer.com/search?limit=25&output=jsonp&callback=${f}&q=${encodeURIComponent(q)}`; document.head.append(s);
  });

  function pick(list, song, sec) { // same artist, same title, same kind of version, similar length
    const A = flat(lead(song.artist)), T = flat(plain(song.title)), F = flat(song.title), K = kinds(song.title), last = A.split(' ').pop(); let best = null, low = Infinity;
    for (const r of list) {
      if (!r.preview || !r.artist) continue;
      const a = flat(r.artist.name), t = flat(plain(r.title)), f = flat(r.title), B = flat(r.album?.title || ''), off = sec && r.duration ? Math.abs(r.duration - sec) : 0;
      const by = a === A || has(a, A) || has(A, a), same = t === T || f === F, close = sec && r.duration && off <= 3;
      // Usual case. Or: small differences in the title, but the same length. Or: classical music, where Deezer gives the performer and the title names the composer.
      const ok = by && same && kinds(r.title) === K && off <= Math.max(30, sec * .25)
        || by && close && agree(f, F) && alike(f, F) >= .6
        || close && kinds(r.title) === K && (has(f, last) || has(B, last)) && agree(f, F) && alike(f, F) >= .7;
      if (!ok) continue;
      const cost = off + (a === A ? 0 : 20) + (f === F ? 0 : 5) + (kinds(B) === K ? 0 : 15);
      if (cost < low) { low = cost; best = r; }
    }
    return best && { url: best.preview, page: best.link, img: best.album?.cover_big || best.album?.cover_medium || '', title: best.title, artist: best.artist.name, sec: best.duration };
  }
  /* Listens to a clip before the user does. A clip that begins with near silence starts later, a very quiet clip becomes louder, and silent is true when there is almost nothing to hear.
     The sound stays in the memory of the browser for the last clips only. If anything fails, the clip is played as it is. */
  const kept = [];
  async function listen(c) {
    try {
      const r = await fetch(c.url, { signal: AbortSignal.timeout(4000) }); if (!r.ok) return c; let file = await r.blob();
      const w = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await file.arrayBuffer()), { silent, start, gain } = level(w); c.silent = silent;
      if (start || gain > 1) file = wav(w, start, gain);
      c.from = c.url; c.url = URL.createObjectURL(file); kept.push(c); if (kept.length > 10) { const o = kept.shift(); URL.revokeObjectURL(o.url); o.url = o.from; }
    } catch {}
    return c;
  }
  function level(w) { // the loudness of each half second, in decibels
    const X = Array.from({ length: w.numberOfChannels }, (_, k) => w.getChannelData(k)), n = Math.floor(w.sampleRate / 2), D = []; let peak = 1e-6;
    for (let s = 0; (s + 1) * n <= w.length; s++) { let e = 0; for (const x of X) for (let k = s * n; k < (s + 1) * n; k++) { const v = x[k]; e += v * v; if (v > peak) peak = v; else if (-v > peak) peak = -v; } D.push(e / n / X.length); }
    if (!D.length) return { silent: false, start: 0, gain: 1 };
    const db = e => 10 * Math.log10(e + 1e-12), mean = L => L.reduce((a, b) => a + b, 0) / L.length, all = db(mean(D)), first = D.findIndex(e => db(e) > all - 8) / 2;
    const start = first >= 2 ? Math.min(first - .5, Math.max(0, D.length / 2 - 12)) : 0, now = db(mean(D.slice(Math.floor(start * 2))));
    const gain = now < -25 ? Math.min(10 ** ((-20 - now) / 20), 2 / peak, 16) : 1; // at most twice over the limit; wav() makes the peaks soft
    return { silent: db(Math.max(...D)) < -45, start, gain: Math.max(1, gain) };
  }
  function wav(w, start, gain) {
    const C = w.numberOfChannels, a = Math.floor(start * w.sampleRate), n = w.length - a, b = new DataView(new ArrayBuffer(44 + n * C * 2)), text = (p, t) => { for (let k = 0; k < t.length; k++) b.setUint8(p + k, t.charCodeAt(k)); };
    text(0, 'RIFF'); b.setUint32(4, 36 + n * C * 2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, C, true); b.setUint32(24, w.sampleRate, true); b.setUint32(28, w.sampleRate * C * 2, true); b.setUint16(32, C * 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, n * C * 2, true);
    const o = new Int16Array(b.buffer, 44), fade = w.sampleRate / 5;
    for (let c = 0; c < C; c++) { const x = w.getChannelData(c); for (let k = 0; k < n; k++) { let v = x[a + k] * gain, u = Math.abs(v); if (u > .8) { u = .8 + .19 * Math.tanh((u - .8) / .19); v = v < 0 ? -u : u; } if (start && k < fade) v *= k / fade; o[k * C + c] = v * 32767; } }
    return new Blob([b.buffer], { type: 'audio/wav' });
  }
  // The clip, or null when Deezer does not have the song. An error means that Deezer did not answer.
  return { pick, lead, plain, listen, async find(song, sec) {
    const a = lead(song.artist), t = plain(song.title);
    return pick(await ask(`artist:"${a}" track:"${t}"`), song, sec) || pick(await ask(`${a} ${t}`), song, sec);
  } };
}
if (typeof module !== 'undefined') module.exports = makeDeezer;
