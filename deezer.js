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
  // The clip, or null when Deezer does not have the song. An error means that Deezer did not answer.
  return { pick, lead, plain, async find(song, sec) {
    const a = lead(song.artist), t = plain(song.title);
    return pick(await ask(`artist:"${a}" track:"${t}"`), song, sec) || pick(await ask(`${a} ${t}`), song, sec);
  } };
}
if (typeof module !== 'undefined') module.exports = makeDeezer;
