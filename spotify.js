/* Saves a playlist in the Spotify account of the user. There is no server and no secret: the user signs in on the page of Spotify (Authorization Code with PKCE).
   SPOTIFY_ID is the Client ID of the registered application. It is public. The Client Secret is not needed and must never be here.
   With "Personal" access, Spotify accepts only the owner and up to five people that the owner added. Without an ID, the page only offers the copy of the list. */
const SPOTIFY_ID = 'a440a3abc2bd4ddeaf6350284dc8584a';
function makeSpotify(ID, match, { ask = (...a) => fetch(...a), leave = u => location.assign(u), wait = s => new Promise(r => setTimeout(r, s * 1000)) } = {}) {
  const HOME = location.origin + location.pathname.replace(/index\.html$/, ''), KEY = 'spotify-1', WAIT = 'spotify-wait', SCOPE = 'playlist-modify-private';
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch {} };
  const code = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), rnd = n => code(crypto.getRandomValues(new Uint8Array(n)));
  const problem = kind => Object.assign(Error(kind), { kind });
  let tok = get(KEY), renewing = null;

  async function connect(job) { // the job (which songs, which name) waits in the browser during the visit to Spotify
    const verifier = rnd(48), state = rnd(12), challenge = code(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    put(WAIT, { verifier, state, job, t: Date.now() }); if (!get(WAIT)) throw problem('storage');
    leave('https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: ID, response_type: 'code', redirect_uri: HOME, scope: SCOPE, state, code_challenge_method: 'S256', code_challenge: challenge }));
  }
  async function token(body) {
    const r = await ask('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: ID, ...body }) }), x = await r.json().catch(() => ({}));
    if (!r.ok) throw problem(r.status === 400 ? 'signin' : 'server');
    tok = { access: x.access_token, refresh: x.refresh_token || tok?.refresh, end: Date.now() + (x.expires_in - 60) * 1000 }; put(KEY, tok);
  }
  // After the return from Spotify: {job, error}, or null when this is a usual visit
  async function back() {
    const q = new URLSearchParams(location.search); if (!q.has('state') || !q.has('code') && !q.has('error')) return null;
    history.replaceState(null, '', location.pathname + location.hash); const w = get(WAIT); put(WAIT, null);
    if (!w || w.state !== q.get('state') || Date.now() - w.t > 36e5) return { job: null, error: problem('signin') };
    if (q.has('error')) return { job: w.job, error: problem(q.get('error') === 'access_denied' ? 'refused' : 'signin') };
    try { await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: HOME, code_verifier: w.verifier }); return { job: w.job }; } catch (error) { return { job: w.job, error: error.kind ? error : problem('server') }; }
  }
  const forget = () => { tok = null; put(KEY, null); };
  const renew = () => renewing ||= token({ grant_type: 'refresh_token', refresh_token: tok.refresh }).catch(e => { if (e.kind === 'signin') forget(); throw e; }).finally(() => renewing = null);

  async function api(path, body) {
    for (let k = 0; k < 4; k++) {
      if (!tok) throw problem('signin'); if (Date.now() > tok.end) await renew(); let r;
      try { r = await ask('https://api.spotify.com/v1' + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok.access, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) }); } catch { throw problem('server'); }
      if (r.ok) return r.json();
      if (r.status === 401 && k < 2) { await renew(); continue; }
      if (r.status === 429) { const s = +r.headers.get('Retry-After') || 2; if (s > 20) throw problem('busy'); await wait(s); continue; }
      throw problem(r.status === 403 ? 'access' : r.status === 401 ? 'signin' : 'server');
    }
    throw problem('busy');
  }
  // The same rules as for the clips decide whether a result is our song: artist, title, kind of version and length
  async function find(song, sec) {
    const look = async q => {
      const x = await api('/search?' + new URLSearchParams({ type: 'track', limit: 10, q })), L = [];
      for (const t of x.tracks?.items || []) if (t) for (const a of [...t.artists.map(a => a.name), t.artists.map(a => a.name).join(' ')]) L.push({ preview: 'x', link: t.uri, title: t.name, duration: t.duration_ms / 1000, artist: { name: a }, album: { title: t.album?.name } });
      return (match.pick(L, song, sec) || match.pick(L, song, 0))?.page || null;
    };
    const a = match.lead(song.artist), t = match.plain(song.title);
    return await look(`track:"${t}" artist:"${a}"`) || await look(`${a} ${t}`);
  }
  // songs: [{title, artist, sec}]. step(n) reports the progress. The playlist is private.
  async function save(name, songs, step = () => {}) {
    const uri = Array(songs.length).fill(null); let at = 0, done = 0;
    await Promise.all([0, 1, 2].map(async () => { while (at < songs.length) { const k = at++; uri[k] = await find(songs[k], songs[k].sec); step(++done); } }));
    const L = [...new Set(uri.filter(Boolean))], missing = songs.filter((_, k) => !uri[k]); if (!L.length) return { n: 0, missing, url: '' };
    const p = await api('/me/playlists', { name, public: false, description: 'Made with ' + HOME });
    for (let k = 0; k < L.length; k += 100) await api(`/playlists/${p.id}/items`, { uris: L.slice(k, k + 100) });
    return { n: L.length, missing, url: p.external_urls?.spotify || 'https://open.spotify.com/playlist/' + p.id };
  }
  return { ready: !!ID, on: () => !!tok, connect, back, save, forget };
}
