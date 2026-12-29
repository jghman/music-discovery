/* Discovers which characteristics matter to a listener, from the answers yes and no.
   A taste is a small set of rules, for example "jazz" or "slow, with a female voice". Different rules can have different reasons, and nothing is averaged between them.
   Related work: Bayesian concept learning (Tenenbaum 1999), Bayesian rule sets (Wang, Rudin and others 2017), Thompson sampling. */
function makeTaste(E) {
  const N = E.songs.length, F = [...Array(NF).keys()];
  // Distance of two values of a characteristic. On a line it is the share of the catalogue between them. The square is divided by its mean over random pairs.
  const raw = (f, a, b) => f === TEMPO || f === KEY || f >= GENRE ? E.codeD(f, a, b) : Math.abs(E.rankOf[f][a] - E.rankOf[f][b]);
  const tone = (i, j) => { let t = 0; for (let k = 0, a = i * DIM, b = j * DIM; k < DIM; k++) { const d = E.sound[a + k] - E.sound[b + k]; t += d * d; } return t; };
  const rnd0 = E.random(5), unit = F.map(f => { let t = 0, n = 0; while (n < 3000) { const i = Math.floor(rnd0() * N), j = Math.floor(rnd0() * N); if (f === SOUND) { t += tone(i, j); n++; } else if (E.code[f][i] >= 0 && E.code[f][j] >= 0) { t += raw(f, E.code[f][i], E.code[f][j]) ** 2; n++; } } return t / n; });
  const far = (f, i, j) => f === SOUND ? tone(i, j) / unit[f] : E.code[f][i] < 0 || E.code[f][j] < 0 ? 1 : raw(f, E.code[f][i], E.code[f][j]) ** 2 / unit[f];
  const used = F.map(f => { const u = new Set(E.code[f]); u.delete(-1); return [...u]; }), rows = new Map();
  function row(f, j) { // distances from song j to every value of f; the last place is for unknown values
    const k = f * N + j; let r = rows.get(k); if (!r) { r = new Float32Array(2102).fill(1); const c = E.code[f][j]; if (c >= 0) for (const v of used[f]) r[v] = raw(f, v, c) ** 2 / unit[f]; if (rows.size > 4000) rows.clear(); rows.set(k, r); } return r;
  }

  /* A taste is a set of rules, and one rule is enough for a yes. A rule has a liked song as its centre, one to three characteristics, and a width for each.
     Its strength at a song is the product of exp(-width * distance). P(yes) = E0 + (1 - E0 - E1) * (1 - product over the rules of (1 - strength)).
     1. All rules with one or two characteristics are compared with the answers, and the best ones receive a third characteristic.
     2. A Markov chain walks through sets of the best rules. It visits each set as often as its probability given the answers (Gibbs sampling). */
  const GRID = [2, 8, 32, 128, 512], E0 = .06, E1 = .1, SPAN = 1 - E0 - E1, COST = 2.5, RULE = 1.5; // COST for each characteristic and RULE for each rule: a complicated taste needs more evidence
  const OUT = .3, KEEP = 40, BEAM = 25, TOP = 400, MOST = 4, CHAINS = 6, SWEEPS = 10, BURN = 3, ASK = .4, OPEN = .1, PROBE = .3, LATE = 20, CONFIRM = .4, NEAR = .6, JOIN = .5, POWER = 1.7;
  // The liked songs that can start a rule: the last ones, and those that are most different from the others, so that a small taste is not forgotten
  function centres(yes, k) {
    if (yes.length <= k) return yes; const old = yes.slice(0, -k / 2), D = old.map(c => { const l = alike(c); let t = 0; for (const j of yes) t += l(j) ** 2; return [t, c]; }).sort((x, y) => x[0] - y[0]);
    return [...D.slice(0, k / 2).map(x => x[1]), ...yes.slice(-k / 2)];
  }
  function learn(yes, no) {
    const A = [...yes, ...no], n = A.length, ny = yes.length, nw = GRID.length, rnd = E.random(n * 7919 + ny * 31 + (A[n - 1] || 0)), G = { yes, no, answers: n, matter: F.map(() => 0), blind: 1, states: [], rules: [] };
    if (ny && n > 1) {
      const all = [], C = centres(yes, 24), p1 = new Float64Array(n), V = new Float64Array((NF + 1) * nw * n);
      // The likelihood of the answers under one rule. A yes outside the rule may belong to another rule: it has probability OUT.
      const like = (a, b, c) => { let t = 1; for (let j = 0; j < n; j++) { let s = V[a + j]; if (b >= 0) s *= V[b + j]; if (c >= 0) s *= V[c + j]; t *= j < ny ? OUT + (1 - E1 - OUT) * s : 1 - E0 - SPAN * s; } return Math.log(t + 1e-300); };
      for (const c of C) {
        for (const f of F) for (let j = 0; j < n; j++) { const d = far(f, A[j], c); for (let w = 0; w < nw; w++) V[(f * nw + w) * n + j] = Math.exp(-GRID[w] * d); }
        const tags = TAGS(c); tags.forEach((g, w) => { for (let j = 0; j < n; j++) V[(NF * nw + w) * n + j] = E.mask[A[j]] >> g & 1 ? 1 : 0; });
        // The key is left out: nobody looks for a key without knowing it. It stays in the map and its filters.
        // The sound is left out too: it says nothing to the listener, and the result is equally good without it. It still helps to choose similar songs.
        const one = F.filter(f => f !== KEY && f !== SOUND && (f === SOUND || E.code[f][c] >= 0)), L = [], wide = f => f < NF ? nw : tags.length; if (tags.length) one.push(NF);
        for (const f of one) for (let w = 0; w < wide(f); w++) { const a = (f * nw + w) * n; L.push([like(a, -1, -1) - COST - (f === NF ? 1.5 : 0), c, f * nw + w]); }
        for (const f of one) for (const g of one) if (g > f && !(f === GENRE && g === NF)) for (let w = 0; w < nw; w++) for (let v = 0; v < wide(g); v++) L.push([like((f * nw + w) * n, (g * nw + v) * n, -1) - 2 * COST - (g === NF ? 1.5 : 0), c, f * nw + w, g * nw + v]);
        L.sort((x, y) => y[0] - x[0]); const more = []; for (const [, , a, b] of L.filter(l => l.length === 4).slice(0, BEAM)) for (const h of one) if (h !== Math.floor(a / nw) && h !== Math.floor(b / nw)) for (let v = 0; v < wide(h); v++) more.push([like(a * n, b * n, (h * nw + v) * n) - 3 * COST - (h === NF || b >= NF * nw ? 1.5 : 0), c, a, b, h * nw + v]);
        more.sort((x, y) => y[0] - x[0]); const M = [...L.slice(0, KEEP), ...more.slice(0, KEEP)];
        for (const m of M) { const S = new Float64Array(n); for (let j = 0; j < n; j++) { let s = 1; for (let q = 2; q < m.length; q++) s *= V[m[q] * n + j]; S[j] = s; } all.push({ e: m[0], c, T: m.slice(2).map(q => q >= NF * nw ? [NF, tags[q - NF * nw]] : [Math.floor(q / nw), GRID[q % nw]]), S, price: -(m.length - 2) * COST - (m.slice(2).some(q => q >= NF * nw) ? 1.5 : 0) - RULE - Math.log(C.length) }); }
      }
      // Each liked song keeps its own best rules. Otherwise the many songs of a first taste take all the places, and a second taste cannot be described.
      all.sort((x, y) => y.e - x.e); const share = Math.max(12, Math.ceil(TOP / C.length)), had = new Map(), R = all.filter(x => { const k = had.get(x.c) || 0; had.set(x.c, k + 1); return k < share; }), w = new Float64Array(R.length + 1), top = MOST;
      const draw = cover => { // one rule, or none, given what the other rules cover
        let best = -1e9; for (let r = 0; r <= R.length; r++) { let t = 1; const S = r < R.length ? R[r].S : null; for (let j = 0; j < n; j++) { const p = E0 + SPAN * (S ? 1 - cover[j] * (1 - S[j]) : 1 - cover[j]); t *= j < ny ? p : 1 - p; } w[r] = Math.log(t + 1e-300) + (S ? R[r].price : 0); if (w[r] > best) best = w[r]; }
        let sum = 0; for (let r = 0; r <= R.length; r++) sum += w[r] = Math.exp(w[r] - best); let x = rnd() * sum, r = 0; while (r < R.length && (x -= w[r]) > 0) r++; return r; };
      const cover = new Float64Array(n);
      for (let z = 0; z < CHAINS; z++) { const at = Array(top).fill(R.length); for (let q = 0; q < SWEEPS; q++) { for (let k = 0; k < top; k++) { cover.fill(1); for (let h = 0; h < top; h++) if (h !== k && at[h] < R.length) for (let j = 0; j < n; j++) cover[j] *= 1 - R[at[h]].S[j]; at[k] = draw(cover); if (at[k] === R.length && k > 0 && at.every((x, h) => h < k || x === R.length)) break; } if (q >= BURN) G.states.push(at.filter(r => r < R.length)); } }
      G.rules = R; G.blind = G.states.filter(s => !s.length).length / G.states.length; G.matter = F.map(f => G.states.filter(s => s.some(r => R[r].T.some(t => t[0] === f || f === GENRE && t[0] === NF))).length / G.states.length);
    }
    const strength = r => { if (r.F) return r.F; const o = r.F = new Float32Array(N).fill(1); for (const [f, w] of r.T) { if (f === NF) { for (let i = 0; i < N; i++) if (!(E.mask[i] >> w & 1)) o[i] = 0; } else if (f === SOUND) for (let i = 0; i < N; i++) { if (o[i] > .001) o[i] *= Math.exp(-w * far(f, i, r.c)); } else { const t = row(f, r.c).map(v => Math.exp(-w * v)), C = E.code[f]; for (let i = 0; i < N; i++) o[i] *= t[C[i] < 0 ? 2101 : C[i]]; } } return o; };
    // The mean over the states: the probability that a song is covered by a rule
    let mean = null; Object.defineProperty(G, 'scores', { get() { if (mean) return mean; mean = new Float64Array(N); const U = new Map(); for (const s of G.states) { const k = s.slice().sort((a, b) => a - b).join(); U.set(k, (U.get(k) || 0) + 1); }
      const L = [...U].sort((a, b) => b[1] - a[1]).slice(0, 24), T = L.reduce((t, l) => t + l[1], 0) || 1; for (const [k, m] of L) { const s = k ? k.split(',').map(r => strength(G.rules[r])) : []; if (!s.length) continue; for (let i = 0; i < N; i++) { let u = 1; for (const o of s) u *= 1 - o[i]; mean[i] += m / T * (1 - u); } } return mean; } });
    G.strength = r => strength(G.rules[r]);
    G.pick = rnd => { const s = G.states.length ? G.states[Math.floor(rnd() * G.states.length)] : []; return s.length ? strength(G.rules[s[Math.floor(rnd() * s.length)]]) : null; };
    return G;
  }
  const TAGS = c => { const L = []; for (let g = 0; g < E.genres.length; g++) if (E.mask[c] >> g & 1) L.push(g); return L.slice(0, 5); }; // the main genres of a song: a rule can also be "any film music"
  const every = Int32Array.from({ length: N }, (_, i) => i), WHOLE = [0, 1, 3, 4, 5, 7, TEMPO, SOUND, GENRE, COUNTRY];
  const alike = c => { const R = WHOLE.map(f => f === SOUND ? null : row(f, c)); return i => { let d = 0; for (let z = 0; z < WHOLE.length; z++) { const f = WHOLE[z], w = R[z] ? R[z][E.code[f][i] < 0 ? 2101 : E.code[f][i]] : far(f, i, c); d += w > 2 ? 2 : w; } return Math.exp(-d / 4); }; };
  // How different two songs are as a whole, with the genre first: 0 for equal songs
  const KINDS = [[GENRE, 3], [0, 1], [1, .7], [3, 1], [4, 1], [5, 1], [7, .7]], CLOSE = 2.2, apart = (i, j) => { let d = 0; for (const [f, w] of KINDS) d += w * Math.min(2, far(f, i, j)); return d; };
  // Draws a liked song, and a rule of a possible taste that explains it
  function turns(G) {
    const W = G.yes.map(c => { const l = alike(c); let t = 0; for (const j of G.yes) t += l(j) ** 2; return 1 / t; });
    // Each taste has its share of the turns: the square root of its number of liked songs, so that a small taste is not lost among many songs of another one
    const L = tastes(G); if (L.length > 1) { const of = new Map(); L.forEach((t, k) => t.yes.forEach(i => of.set(i, k))); const S = new Float64Array(L.length + 1), n = new Float64Array(L.length + 1), at = G.yes.map(c => of.get(c) ?? L.length); at.forEach((k, q) => { S[k] += W[q]; n[k]++; }); at.forEach((k, q) => { W[q] *= Math.sqrt(n[k]) * (k === L.length ? .5 : 1) / S[k]; }); }
    const all = W.reduce((a, b) => a + b, 0);
    return rnd => { let x = rnd() * all, q = 0; while (q < W.length - 1 && (x -= W[q]) > 0) q++; const s = G.states.length ? G.states[Math.floor(rnd() * G.states.length)] : []; let o = null, v = .2; for (const r of s) { const a = G.rules[r].S[q]; if (a > v) { v = a; o = r; } } return { c: G.yes[q], o: o == null ? null : G.strength(o) }; };
  }
  /* The next song. draw: gives a random allowed song. map: the open map, if any. */
  function next(G, { log, draw, bar, near, only, rnd, map, gap }) {
    const fine = i => !bar.has(i) && !near.has(E.songs[i].key) && (!map || map.ok[i]), T = [...new Set(Array.from({ length: 260 }, draw))].filter(fine); if (!T.length) return null;
    let blank = T, share = 0; if (map) { const A = log.map(l => l[0]).filter(i => map.ok[i]); blank = T.filter(i => A.every(j => gap(map, i, j) > .1)); share = blank.length / T.length; if (!blank.length) blank = T; }
    if (!G || !G.yes.length || G.answers < 2 || rnd() < (map ? .15 + .5 * share : OPEN)) return { song: blank[0], guided: false };
    /* A second taste can be very different from the first one. Two steps look for it:
       confirm: a yes that no rule explains can be an accident or the beginning of another taste, so a few similar songs follow it;
       probe: after LATE answers, when the first taste is clear, some songs come from the regions that are farthest from all the answers.
              An earlier start finds the second taste more often, but it makes the result worse for listeners with one taste. */
    const seen = log.map(l => l[0]), lone = G.yes.filter((c, q) => { let t = 0; for (const s of G.states) if (s.some(r => G.rules[r].S[q] > .3)) t++; return t < .5 * G.states.length && seen.filter(j => j !== c && apart(j, c) < CLOSE).length < 3; });
    if (lone.length && rnd() < CONFIRM) {
      const c = lone[Math.floor(rnd() * lone.length)], l = alike(c); let b = -1, v = 1e9; const step = only ? Math.max(1, only.length / 20000) : N / 20000;
      for (let z = rnd() * step; z < (only ? only.length : N); z += step) { const i = only ? only[Math.floor(z)] : Math.floor(z); if (!fine(i)) continue; const d = apart(i, c) - .3 * l(i) + .1 * rnd(); if (d < v) { v = d; b = i; } } if (b >= 0) return { song: b, guided: false }; }
    if (log.length >= LATE && G.yes.length > 3 && G.blind < .5 && rnd() < PROBE) {
      let b = -1, v = -1; for (const i of T) { let m = 1e9; for (const j of seen) { const d = apart(i, j); if (d < m) { m = d; if (m <= v) break; } } if (m > v) { v = m; b = i; } } if (b >= 0) return { song: b, guided: false }; }
    // Thompson sampling: one possible taste is drawn according to its probability, and a song that fits it is played
    if (rnd() < ASK) { // a question: the song whose answer says most about the taste (mutual information between the answer and the possible tastes)
      const C = blank.slice(0, 150), h = p => -p * Math.log(p) - (1 - p) * Math.log(1 - p); for (let q = 0; q < 6; q++) { const o = G.pick(rnd); if (!o) continue; const L = []; for (let z = 0; z < 1500; z++) { const i = only ? only[Math.floor(rnd() * only.length)] : Math.floor(rnd() * N); if (fine(i) && o[i] > .1) L.push(i); } C.push(...L.slice(0, 25)); }
      const S = []; for (let q = 0; q < 24; q++) { const s = G.states[Math.floor(rnd() * G.states.length)]; S.push(s.map(r => G.strength(r))); }
      let b = -1, v = -1; for (const i of C) { let m = 0, e = 0; for (const s of S) { let u = 1; for (const o of s) u *= 1 - o[i]; const p = E0 + SPAN * (1 - u); m += p; e += h(p); } m /= S.length; e /= S.length; const x = h(m) - e + .3 * m; if (x > v) { v = x; b = i; } } if (b >= 0) return { song: b, guided: false }; }
    const o = G.pick(rnd); if (!o) return { song: blank[0], guided: false };
    if (rnd() < .2) { // the least known song that this taste accepts, so that the app does not stay in the first corner that it finds
      const L = []; for (let z = 0; z < 6000 && L.length < 60; z++) { const i = only ? only[Math.floor(rnd() * only.length)] : Math.floor(rnd() * N); if (fine(i) && o[i] > .4) L.push(i); } let b = -1, v = 1e9; for (const i of L) { let t = 0; for (const j of G.yes) { let d = 0; for (const f of [0, 1, 3, 4, 5, SOUND, GENRE, GENRE, GENRE, COUNTRY]) d += Math.min(2, far(f, i, j)); t += Math.exp(-d / 3); } if (t < v) { v = t; b = i; } } if (b >= 0) return { song: b, guided: true }; }
    const s = G.scores; let b = -1, v = -1e9; const see = i => { if (!fine(i)) return; const u = o[i] + .5 * s[i] + .02 * rnd(); if (u > v) { v = u; b = i; } }; if (only) only.forEach(see); else for (let i = 0; i < N; i++) see(i);
    return b < 0 ? null : { song: b, guided: true };
  }
  /* The final songs. Every song starts from one of the liked songs; liked songs in a crowded corner have fewer turns, so that each liked region is present.
     A rule that explains this liked song is drawn, and the new song follows the rule and is also similar in the other characteristics. This helps when the rule is not the true reason.
     One song per artist in each group of ten, and different styles when they are equally good. */
  function harvest(G, k, skip, only, rnd, ok) {
    if (!G.yes.length) return []; const L = [], bar = new Set(skip), s = G.scores, pool = only || every, turn = turns(G); G.from = new Map(); let g = new Set();
    for (let q = 0; L.length < k && q < 3 * k; q++) {
      if (L.length % 10 === 0) g = new Set(); const { c, o } = turn(rnd), H = new Map(); for (const i of L) { const z = E.code[GENRE][i]; H.set(z, (H.get(z) || 0) + 1); }
      const like = alike(c); let b = -1, v = -1e9; const step = Math.max(1, pool.length / 20000), from = rnd() * step;
      for (let z = from; z < pool.length; z += step) { const i = pool[Math.floor(z)]; if (bar.has(i) || g.has(E.songs[i].key) || ok && !ok[i]) continue; const a = (o ? o[i] : 0) + .5 * s[i]; if (a + NEAR < v) continue; const u = a + NEAR * like(i) - .1 * Math.sqrt(H.get(E.code[GENRE][i]) || 0); if (u > v) { v = u; b = i; } }
      if (b < 0) break; bar.add(b); g.add(E.songs[b].key); G.from.set(b, c); L.push(b); // from: the liked song where this song started
    }
    return L;
  }
  /* The tastes of a listener, the largest first: { yes: the liked songs, why: [[characteristic, how often a rule for these songs uses it], ...] }.
     Two liked songs belong together when the same rule often explains both. Groups are joined while at least half of the possible tastes agree. Liked songs without a group are left out. */
  function tastes(G, least = 2) {
    const n = G.yes.length, T = G.states.length; if (!T || n < 2) return [];
    const C = Array.from({ length: n }, () => new Float64Array(n)); for (const s of G.states) { const on = new Set(); for (const r of s) { const S = G.rules[r].S; for (let a = 0; a < n; a++) if (S[a] > .3) for (let b = 0; b < a; b++) if (S[b] > .3) on.add(a * n + b); } for (const k of on) { const a = Math.floor(k / n), b = k % n; C[a][b] += 1 / T; C[b][a] += 1 / T; } }
    let L = G.yes.map((_, q) => [q]); for (;;) { let v = JOIN, at = null; for (let a = 0; a < L.length; a++) for (let b = 0; b < a; b++) { let t = 0; for (const i of L[a]) for (const j of L[b]) t += C[i][j]; t /= L[a].length * L[b].length; if (t >= v) { v = t; at = [a, b]; } } if (!at) break; L[at[1]].push(...L[at[0]]); L.splice(at[0], 1); }
    return L.filter(g => g.length >= least).sort((a, b) => b.length - a.length).map(g => { const W = new Float64Array(NF); let m = 0; for (const s of G.states) { const R = s.filter(r => { let k = 0; for (const q of g) if (G.rules[r].S[q] > .3) k++; return k >= g.length / 2; }); if (!R.length) continue; m++; const U = new Set(R.flatMap(r => G.rules[r].T.map(t => t[0] === NF ? GENRE : t[0]))); for (const f of U) W[f]++; }
      return { yes: g.map(q => G.yes[q]), why: [...W].map((x, f) => [f, m ? x / m : 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]) }; });
  }
  /* How many of 20 final songs should fit. Their mean score is too optimistic, since they were chosen for their high score.
     The exponent corrects this; it was measured with simulated listeners. */
  function expect(G, skip, only, ok) { const H = harvest(G, 20, skip, only, E.random(3), ok); return H.length ? 20 * (H.reduce((t, i) => t + G.scores[i], 0) / H.length) ** POWER : 0; }
  /* Two parts of a list that lie far apart, or null. The songs are divided around two of them, in genre, sound and mood together or in one characteristic.
     s compares the distances inside the parts with the distances between them. Its limits come from lists that have one theme and from random lists. */
  const ALL = [.05, .05, 0, .1, .06, .1, 0, .06, 0, 0, 0, .2, .38, 0], ONE = [0, 3, 4, 5, 6, 7, TEMPO], PART = 3;
  function cut(L, W, most) {
    const n = L.length, D = L.map(i => L.map(j => { let t = 0; if (i !== j) for (const f of F) if (W[f]) t += W[f] * Math.min(most, far(f, i, j)); return Math.sqrt(t); })); let best = null;
    for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) {
      const g = L.map((_, i) => D[i][a] <= D[i][b] ? 0 : 1), m = g.reduce((x, y) => x + y, 0); if (Math.min(m, n - m) < Math.max(PART, n / 4)) continue;
      let u = 0, un = 0, v = 0, vn = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (g[i] === g[j]) { u += D[i][j]; un++; } else { v += D[i][j]; vn++; }
      const s = v ? 1 - u / un / (v / vn) : 0; if (!best || s > best.s) best = { s, g };
    }
    return best;
  }
  function parts(list) {
    const L = list.length > 60 ? list.filter((_, k) => k % Math.ceil(list.length / 60) === 0) : list, n = L.length; if (n < 2 * PART) return null;
    let best = cut(L, ALL, 3); best = best && best.s >= .3 ? { g: best.g, f: -1 } : null;
    if (!best) for (const f of ONE) {
      if (L.filter(i => E.code[f][i] >= 0).length < .8 * n) continue; const c = cut(L, F.map(k => k === f ? 1 : 0), 9); if (!c) continue;
      const place = z => { const v = L.filter((i, k) => c.g[k] === z && E.code[f][i] >= 0).map(i => E.rankOf[f][E.code[f][i]]); return v.reduce((a, b) => a + b, 0) / v.length; };
      const more = c.s - ((n < 8 ? .94 : n < 12 ? .9 : n < 18 ? .86 : .83) - (f === TEMPO ? .05 : 0)); if (more > 0 && Math.abs(place(0) - place(1)) > .45 && (!best || more > best.more)) best = { g: c.g, f, more };
    }
    if (!best) return null; const P = [0, 1].map(z => L.filter((_, k) => best.g[k] === z)), W = best.f < 0 ? ALL : F.map(k => k === best.f ? 1 : 0);
    if (L !== list) { const S = new Set(L), Q = P.map(p => p.slice()), near = (i, q) => q.reduce((t, j) => t + F.reduce((u, f) => u + (W[f] ? W[f] * Math.min(3, far(f, i, j)) : 0), 0), 0) / q.length; for (const i of list) if (!S.has(i)) P[near(i, Q[0]) <= near(i, Q[1]) ? 0 : 1].push(i); }
    if (P[1].length > P[0].length) P.reverse(); return { P, f: best.f };
  }
  return { learn, next, harvest, expect, far, parts, tastes };
}
