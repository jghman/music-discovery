/* The method, without any interface code.
   A row is [id, title, artist, year, voice, female, acoustic, electronic, aggressive, danceable, relaxed, tempo, key, mode, sound].
   The id is the start of the MusicBrainz recording identifier. Values are 0 to 100; year 0 means unknown.
   Key: position on the circle of fifths, 0 = C major or A minor; -1 when the estimate is doubtful. Sound: 13 numbers for the timbre. */
const FACETS = [
  { name: 'year' },
  { name: 'voice', lo: 'no voice', hi: 'sung' },
  { name: 'type of voice', lo: 'male voice', hi: 'female voice' },
  { name: 'acoustic', lo: 'not acoustic', hi: 'acoustic' },
  { name: 'electronic', lo: 'no electronic sound', hi: 'electronic sound' },
  { name: 'aggressive', lo: 'not aggressive', hi: 'aggressive' },
  { name: 'danceable', lo: 'not danceable', hi: 'danceable' },
  { name: 'relaxed', lo: 'not relaxed', hi: 'relaxed' },
  { name: 'tempo' },
  { name: 'key' },
  { name: 'major or minor', lo: 'minor key', hi: 'major key' },
  { name: 'sound' },
  { name: 'genre' },
  { name: 'country' }
];
const TEMPO = 8, KEY = 9, SOUND = 11, GENRE = 12, COUNTRY = 13, DIM = 13;
const KEYS = ['C major or A minor', 'G major or E minor', 'D major or B minor', 'A major or F♯ minor', 'E major or C♯ minor', 'B major or G♯ minor', 'F♯ major or D♯ minor', 'D♭ major or B♭ minor', 'A♭ major or F minor', 'E♭ major or C minor', 'B♭ major or G minor', 'F major or D minor'];
const NF = FACETS.length, ALPHA = 0.05 / NF, DRAWS = 4000, MIN_SONGS = 5;
const norm = s => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const BINS = 48, LOW = -5, HIGH = 7; // histogram of the scores of the random lists

/* labels: genre and country of the artists. mask: the main genres of a song, one bit each. style: the group of songs with similar genre tags, -1 if unknown.
   styles and far: tables with the distance between two styles and two countries, one character per value. */
function makeEngine(rows, ready = {}, labels = null) { // ready: random lists computed in advance, by characteristic and size
  const N = rows.length;
  const songs = rows.map(r => ({ id: r[0], title: r[1], artist: r[2], year: r[3], key: norm(r[2].replace(/\s+(feat|ft)\.? .*$/i, '')) || norm(r[2]) || r[2] })); // key: the artist, without guests
  const byId = new Map(songs.map((s, i) => [s.id, i]));
  // code[f][i]: stored value, or -1 when it is missing. The type of voice exists only for sung songs.
  const code = FACETS.map((_, f) => Int16Array.from(rows, r =>
    f === 0 ? r[3] || -1 : f === 2 && r[4] < 50 ? -1 : f === SOUND ? 0 : f >= GENRE ? -1 : r[3 + f]));
  const genres = labels ? labels.genres : [], mask = labels ? labels.mask : new Array(N).fill(0), countries = labels ? labels.countries : [];
  if (labels) { code[GENRE].set(labels.style); code[COUNTRY].set(labels.country); }
  const table = t => { const n = t.length, d = new Float32Array(n * n); t.forEach((r, a) => { for (let b = 0; b < n; b++) d[a * n + b] = (r.charCodeAt(b) - 40) / 50; }); return { n, d }; };
  const apart = { [GENRE]: table(labels ? labels.styles : []), [COUNTRY]: table(labels ? labels.far : []) };
  const sound = new Float32Array(N * DIM); rows.forEach((r, i) => { for (let k = 0; k < DIM; k++) sound[i * DIM + k] = (r[14].charCodeAt(k) - 63) / 28 * 3; });
  /* Five characteristics are not ordered or not single numbers. They have a distance between two songs.
     Tempo: logarithm of the ratio, where double or half tempo costs only 0.25. Key: steps on the circle of fifths. Sound: straight-line distance.
     Genre: angle between the tags of two styles. Country: half the way on the map, half the language. */
  const special = f => f === TEMPO || f >= KEY && f !== 10;
  const logT = Float64Array.from({ length: 401 }, (_, v) => Math.log2(Math.max(v, 20)));
  function codeD(f, a, b) {
    if (f >= GENRE) return apart[f].d[a * apart[f].n + b];
    if (f === KEY) { const d = Math.abs(a - b); return Math.min(d, 12 - d) / 6; }
    const x = logT[a] - logT[b]; return Math.min(Math.abs(x), Math.abs(x - 1) + .25, Math.abs(x + 1) + .25);
  }
  function songD(f, i, j) {
    if (f !== SOUND) return codeD(f, code[f][i], code[f][j]);
    let t = 0; for (let k = 0, a = i * DIM, b = j * DIM; k < DIM; k++) { const d = sound[a + k] - sound[b + k]; t += d * d; } return Math.sqrt(t);
  }
  function specialCore(f, L) { // for each song, take its nearest 70%; keep the most compact group
    const n = L.length, m = Math.ceil(n * .7), D = L.map(i => L.map(j => songD(f, i, j))); let all = 0, best = Infinity, at = null;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) all += D[i][j];
    for (let c = 0; c < n; c++) {
      const near = L.map((_, k) => k).sort((a, b) => D[c][a] - D[c][b]).slice(0, m); let t = 0;
      for (let a = 0; a < m; a++) for (let b = 0; b < a; b++) t += D[near[a]][near[b]];
      if (t < best) { best = t; at = near; }
    }
    return { d: (all / (n * (n - 1) / 2) + best / (m * (m - 1) / 2)) / 2, core: at.map(k => L[k]) };
  }
  const count = code.map(c => { const h = new Float64Array(2101); for (const v of c) if (v >= 0) h[v]++; return h; });
  // Position of each year on the scale of the catalogue, from 0 to 1: the distance between two years is the share of songs between them.
  const yearPos = new Float64Array(2101); { let c = 0; const n = count[0].reduce((a, b) => a + b); count[0].forEach((k, y) => { yearPos[y] = (c + k / 2) / n; c += k; }); }
  // The classifiers give probabilities. cls turns them into "how much the song belongs to the class", from 0 to 1.
  const cls = Float64Array.from({ length: 101 }, (_, v) => 1 / (1 + Math.exp(-(v - 50) / 8)));
  const share = code.map((c, f) => { let t = 0, n = 0; if (f) for (const v of c) if (v >= 0) { t += cls[v]; n++; } return n ? t / n : 0; });
  const ofGenre = genres.map((_, g) => { const L = []; mask.forEach((m, i) => { if (m >> g & 1) L.push(i); }); return L; }), noGenre = []; mask.forEach((m, i) => { if (!m) noGenre.push(i); });
  const pool = code.map(c => { const p = []; c.forEach((v, i) => v >= 0 && p.push(i)); return p; });

  function random(seed) { // seeded: the same list always gives the same answer
    return () => {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function randomList(n, rnd, from) {
    const out = [], seen = new Set();
    for (let k = 0; out.length < n && k < 5000; k++) {
      const q = Math.floor(rnd() * (from ? from.length : N)), i = from ? from[q] : q;
      if (!seen.has(songs[i].key)) { seen.add(songs[i].key); out.push(i); }
    }
    return out;
  }
  /* Distance of a list: the mean of two values, over all its pairs and over the pairs of its core.
     The core is the most compact 70% of the list, so that a few intruders do little harm.
     Year: share of the catalogue between the two years. Other characteristics: tree distance, that is, the share of the catalogue in the class
     that both songs belong to, or 1 if they belong to different classes. Sharing a rare class therefore counts more. */
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  function yearD(v) { const n = v.length; let t = 0; for (let k = 0; k < n; k++) t += v[k] * (2 * k - n + 1); return t / (n * (n - 1) / 2); }
  function treeD(f, q) {
    const n = q.length, P = n * (n - 1) / 2; let a = 0, a2 = 0; for (const x of q) { a += x; a2 += x * x; }
    const both = (a * a - a2) / 2, none = P - (n - 1) * a + both;
    return 1 - ((1 - share[f]) * both + share[f] * none) / P;
  }
  const values = (f, list) => { const v = []; for (const i of list) if (code[f][i] >= 0) v.push(f ? cls[code[f][i]] : yearPos[code[f][i]]); return v.sort((a, b) => a - b); };
  function core(f, v) {
    const m = Math.ceil(v.length * .7);
    if (f) { const a = v.slice(0, m), b = v.slice(v.length - m); return treeD(f, a) <= treeD(f, b) ? a : b; }
    let b = 0; for (let k = 1; k + m <= v.length; k++) if (v[k + m - 1] - v[k] < v[b + m - 1] - v[b]) b = k;
    return v.slice(b, b + m);
  }
  function distance(f, list) { if (special(f)) return specialCore(f, list).d; const v = values(f, list), d = f ? q => treeD(f, q) : yearD; return (d(v) + d(core(f, v))) / 2; }
  const cache = new Map(Object.entries(ready));
  function randomDistances(f, n) {
    const k = f + ':' + n;
    if (!cache.has(k)) {
      const rnd = random(1000 * f + n), v = [];
      for (let b = 0; b < DRAWS; b++) v.push(distance(f, randomList(n, rnd, pool[f])));
      const m = mean(v), sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / DRAWS) || 1, h = Array(BINS).fill(0);
      for (const x of v) h[Math.max(0, Math.min(BINS - 1, Math.floor(((m - x) / sd - LOW) / (HIGH - LOW) * BINS)))]++;
      v.sort((a, b) => a - b); // limit: a list at or below it is more alike than all but a share ALPHA of the random lists
      cache.set(k, { mean: m, sd, limit: v[Math.floor(ALPHA * DRAWS) - 1], h });
    }
    return cache.get(k);
  }
  function label(f, list) { // what the list has in this characteristic, in words
    const v = list.map(i => code[f][i]).filter(x => x >= 0).sort((a, b) => a - b);
    if (!v.length) return '';
    if (f === 0) { const a = v[Math.floor(v.length * .15)], b = v[Math.ceil(v.length * .85) - 1]; return a === b ? 'the year ' + a : 'the years ' + a + ' to ' + b; }
    if (f === TEMPO) { const c = specialCore(f, list).core.map(i => code[f][i]).sort((a, b) => a - b); return `about ${c[c.length >> 1]} beats per minute`; }
    if (f === KEY) { const c = specialCore(f, list).core.map(i => code[f][i]); let b = 0, bd = Infinity; for (let k = 0; k < 12; k++) { const d = c.reduce((t, x) => t + codeD(f, k, x), 0); if (d < bd) { bd = d; b = k; } } return 'keys near ' + KEYS[b]; }
    if (f === SOUND) return 'a similar sound';
    if (f === GENRE) { // the genre that most songs share; among almost equal ones, the rarer
      const L = list.filter(i => mask[i]); let b = -1, bv = 0; genres.forEach((_, g) => { const k = L.filter(i => mask[i] >> g & 1).length / L.length, v = k - .15 * Math.sqrt(ofGenre[g].length / N); if (k >= .5 && v > bv) { bv = v; b = g; } });
      return b < 0 ? 'related genres' : genres[b];
    }
    if (f === COUNTRY) { const h = {}; for (const x of v) h[x] = (h[x] || 0) + 1; const b = +Object.keys(h).sort((x, y) => h[y] - h[x])[0]; return h[b] >= v.length / 2 ? 'from ' + countries[b][1] : 'from countries near ' + countries[specialCore(f, list.filter(i => code[f][i] >= 0)).core.map(i => code[f][i])[0]][1]; }
    const m = v[v.length >> 1];
    return m >= 60 ? FACETS[f].hi : m <= 40 ? FACETS[f].lo : 'medium (' + FACETS[f].name + ')';
  }
  function detect(list) {
    // One song per artist counts, as in the random lists. With fewer than five artists, all the songs count.
    const seen = new Set(), some = list.filter(i => !seen.has(songs[i].key) && seen.add(songs[i].key)), one = some.length < MIN_SONGS ? list : some;
    if (one.length < MIN_SONGS) return null;
    const facets = FACETS.map((_, f) => {
      const L = one.filter(i => code[f][i] >= 0);
      if (L.length < MIN_SONGS) return { score: 0, missing: true, relevant: false, label: '' };
      const x = distance(f, L), { mean, sd, limit, h } = randomDistances(f, L.length);
      return { score: (mean - x) / sd, relevant: x < limit, h, label: label(f, L) };
    });
    // The weights are the positive scores.
    const w = facets.map(x => Math.max(0, x.score)), sum = w.reduce((a, b) => a + b);
    return { facets, weights: sum ? w.map(x => x / sum) : FACETS.map(() => 1 / NF) };
  }
  // For each characteristic, a table: similarity of every possible value to the list, with mean 0 and deviation 1 over the catalogue.
  function similarities(list) {
    return FACETS.map((_, f) => {
      if (special(f)) {
        const L = list.filter(i => code[f][i] >= 0), t = new Float64Array(f === SOUND ? N : 2101); if (!L.length) return t;
        const c = L.length < 3 ? L : specialCore(f, L).core;
        if (f === SOUND) for (let i = 0; i < N; i++) { let d = 0; for (const j of c) d += songD(f, i, j); t[i] = -d / c.length; }
        else count[f].forEach((k, x) => { if (k) t[x] = -mean(c.map(j => codeD(f, x, code[f][j]))); });
        let m = 0, q = 0, n = 0; const each = g => f === SOUND ? t.forEach((v, i) => g(1, i)) : count[f].forEach((k, x) => k && g(k, x));
        each((k, x) => { m += k * t[x]; n += k; }); m /= n; each((k, x) => { q += k * (t[x] - m) ** 2; });
        const sd = Math.sqrt(q / n) || 1; each((k, x) => { t[x] = (t[x] - m) / sd; }); return t;
      }
      const v = values(f, list), t = new Float64Array(2101); if (!v.length) return t;
      const L = core(f, v), M = mean(L), h = count[f]; let m = 0, q = 0, n = 0;
      h.forEach((c, x) => { if (c) { t[x] = f ? (1 - share[f]) * cls[x] * M + share[f] * (1 - cls[x]) * (1 - M) : -mean(L.map(y => Math.abs(yearPos[x] - y))); m += c * t[x]; n += c; } });
      m /= n; h.forEach((c, x) => { if (c) q += c * (t[x] - m) ** 2; });
      const sd = Math.sqrt(q / n) || 1; h.forEach((c, x) => { if (c) t[x] = (t[x] - m) / sd; });
      return t;
    });
  }
  function scores(sim, w) {
    const s = new Float64Array(N);
    for (let f = 0; f < NF; f++) { const c = code[f], t = sim[f], a = w[f] + 0.001; for (let i = 0; i < N; i++) if (c[i] >= 0) s[i] += a * t[f === SOUND ? i : c[i]]; }
    return s;
  }
  const recommend = (list, sim, w, k = 10) => best(scores(sim, w), list, k);
  /* The k best songs. skip: songs that the person already gave or saw. Other songs by the same artists are welcome,
     but each group of ten has one song per artist, for variety; the rest wait for the next group. avoid: artists to leave out now. */
  function best(s, skip, k, avoid) {
    const no = new Set(skip), pages = Array.from({ length: Math.ceil(k / 10) }, () => ({ L: [], A: new Set() })); let left = k;
    for (const i of Array.from(s, (_, i) => i).sort((a, b) => s[b] - s[a] || a - b)) {
      if (no.has(i) || avoid && avoid.has(songs[i].key)) continue;
      const p = pages.find((p, n) => p.L.length < Math.min(10, k - 10 * n) && !p.A.has(songs[i].key)); if (!p) continue;
      p.L.push(i); p.A.add(songs[i].key); if (!--left) break;
    }
    return pages.flatMap(p => p.L);
  }
  /* Swipe mode. The accepted songs are compared with random subsets of the songs that were shown, not with the catalogue:
     the page chooses similar songs, so they would look united even if the person had no such preference. */
  function learn(yes, no, rnd, draws = 200) {
    const shown = [...yes, ...no], facets = FACETS.map((_, f) => {
      const Y = yes.filter(i => code[f][i] >= 0), A = shown.filter(i => code[f][i] >= 0);
      if (Y.length < 3 || A.length - Y.length < 2) return { score: 0, relevant: false, label: '' };
      const x = distance(f, Y), v = [];
      for (let d = 0; d < draws; d++) { const p = A.slice(); for (let k = 0; k < Y.length; k++) { const j = k + Math.floor(rnd() * (p.length - k)); [p[k], p[j]] = [p[j], p[k]]; } v.push(distance(f, p.slice(0, Y.length))); }
      const m = mean(v), sd = Math.sqrt(mean(v.map(u => (u - m) ** 2)));
      return { score: sd > 1e-9 ? (m - x) / sd : 0, relevant: v.filter(u => u <= x + 1e-12).length < draws * .01, label: label(f, Y) };
    });
    const w = facets.map(x => Math.max(0, x.score) ** 2), sum = w.reduce((a, b) => a + b), weights = w.map(x => ((sum ? x / sum : 1 / NF) + 1 / NF) / 2);
    const s = scores(similarities(yes), weights); if (no.length) { const t = scores(similarities(no), weights); for (let i = 0; i < N; i++) s[i] -= t[i] / 2; }
    return { facets, weights, scores: s };
  }
  // A random song, with a random genre first, so that the frequent ones do not cover the others. The chance of a genre is the square root of its size.
  const chance = [...ofGenre, noGenre].map(L => Math.sqrt(L.length)), all = chance.reduce((a, b) => a + b, 0);
  function anyGenre(rnd) { let x = rnd() * all, g = 0; while (g < chance.length - 1 && (x -= chance[g]) > 0) g++; const L = g < ofGenre.length ? ofGenre[g] : noGenre; return L.length ? L[Math.floor(rnd() * L.length)] : Math.floor(rnd() * N); }
  /* The next song to show. log: [song, answer, guided] for each answer so far; known: songs by well-known artists, which are quick to answer.
     only: if given, the songs that can be shown, for example those near a playlist. Then known must be a part of only.
     Before the first yes, the songs are random and unlike those refused. Then about 70% are the best guess and 30% are random. */
  function next(yes, no, log, rnd, known, model, only, skip = []) { // skip: songs that cannot be heard
    const seen = new Set([...yes, ...no, ...skip]), near = new Set(log.slice(-6).map(l => songs[l[0]].key));
    const any = () => { let i, k = 0; do i = known.length && rnd() < .5 ? known[Math.floor(rnd() * known.length)] : only ? only[Math.floor(rnd() * only.length)] : anyGenre(rnd); while ((seen.has(i) || near.has(songs[i].key)) && k++ < 500); return i; };
    if (!yes.length) {
      if (!no.length) return { song: any(), guided: false };
      const t = scores(similarities(no), FACETS.map(() => 1 / NF)); let b = any(); for (let k = 0; k < 12; k++) { const i = any(); if (t[i] < t[b]) b = i; } return { song: b, guided: false };
    }
    if (rnd() < .3) return { song: any(), guided: false };
    if (!only) return { song: best(model.scores, seen, 1, near)[0], guided: true };
    let b = -1; for (const i of only) if (!seen.has(i) && !near.has(songs[i].key) && (b < 0 || model.scores[i] > model.scores[b])) b = i;
    return b < 0 ? { song: any(), guided: false } : { song: b, guided: true };
  }
  // The app has understood when at least 7 of its last 8 guesses were accepted.
  const understood = log => { const g = log.filter(l => l[2]).slice(-8); return g.length === 8 && g.filter(l => l[1]).length >= 7; };
  // Characteristics mode. Each wish is a target; the score is minus the sum of the squared distances to the targets.
  // Genre and country are conditions: genre is a set of accepted genres, one bit each.
  const rankOf = count.map((h, f) => { const t = h.reduce((a, b) => a + b), o = new Float64Array(2101); let c = 0; h.forEach((k, x) => { o[x] = (c + k / 2) / t; c += k; }); return o; });
  const fits = (i, T) => (T[GENRE] == null || (mask[i] & T[GENRE]) !== 0) && (T[COUNTRY] == null || code[COUNTRY][i] === T[COUNTRY]);
  function wish(targets) { // {f: value}: a year, a tempo, a key, 0 or 100 for major or minor and for the voice, otherwise a rank from 0 to 1
    const s = new Float64Array(N);
    for (const [k, t] of Object.entries(targets)) {
      const f = +k, c = code[f]; if (f >= GENRE) continue;
      const d = f === 0 ? x => (x - t) / 5 : f === TEMPO ? x => Math.log2(x / t) / .06 : f === KEY ? x => codeD(KEY, x, t) * 12 : f === 1 || f === 2 || f === 10 ? x => (x - t) / 20 : x => (rankOf[f][x] - t) / .08;
      for (let i = 0; i < N; i++) s[i] -= c[i] < 0 ? 25 : Math.min(25, d(c[i]) ** 2);
    }
    if (targets[GENRE] != null || targets[COUNTRY] != null) for (let i = 0; i < N; i++) if (!fits(i, targets)) s[i] -= 1000;
    for (let i = 0; i < N; i++) s[i] -= i * 7919 % 10007 / 1e6; // equal songs in a mixed order, not album by album
    return s;
  }
  return { songs, byId, genres, countries, mask, ofGenre, fits, codeD, anyGenre, best, learn, next, understood, wish, rankOf, code, pool, sound, random, randomList, detect, similarities, scores, randomDistances, recommend, label };
}
if (typeof module !== 'undefined') module.exports = { makeEngine, FACETS, NF, norm, SOUND, GENRE, COUNTRY, BINS, LOW, HIGH };
