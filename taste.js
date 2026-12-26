/* Discovers which characteristics matter to a listener, from the answers yes and no.
   A hypothesis is a set of at most three characteristics, each with a width. It says: songs that are near in these characteristics receive the same answer.
   Its evidence is how well it predicts each answer from the other answers (leave one out). More characteristics need more evidence.
   All the good hypotheses are kept, with their probabilities, and they decide together. Two liked regions can be far apart: nothing is averaged between them. */
function makeTaste(E) {
  const N = E.songs.length, F = [...Array(NF).keys()], WIDTHS = [1.5, 5, 15], PRICE = 2.2, HINT = .3, BASE = .35;
  // Distance of two values of a characteristic. On a line it is the share of the catalogue between them. The square is divided by its mean over random pairs.
  const raw = (f, a, b) => f === TEMPO || f === KEY || f >= GENRE ? E.codeD(f, a, b) : Math.abs(E.rankOf[f][a] - E.rankOf[f][b]);
  const tone = (i, j) => { let t = 0; for (let k = 0, a = i * DIM, b = j * DIM; k < DIM; k++) { const d = E.sound[a + k] - E.sound[b + k]; t += d * d; } return t; };
  const rnd0 = E.random(5), unit = F.map(f => { let t = 0, n = 0; while (n < 3000) { const i = Math.floor(rnd0() * N), j = Math.floor(rnd0() * N); if (f === SOUND) { t += tone(i, j); n++; } else if (E.code[f][i] >= 0 && E.code[f][j] >= 0) { t += raw(f, E.code[f][i], E.code[f][j]) ** 2; n++; } } return t / n; });
  const far = (f, i, j) => f === SOUND ? tone(i, j) / unit[f] : E.code[f][i] < 0 || E.code[f][j] < 0 ? 1 : raw(f, E.code[f][i], E.code[f][j]) ** 2 / unit[f];
  const used = F.map(f => { const u = new Set(E.code[f]); u.delete(-1); return [...u]; }), rows = new Map();
  function row(f, j) { // distances from song j to every value of f; the last place is for unknown values
    const k = f * N + j; let r = rows.get(k); if (!r) { r = new Float32Array(2102).fill(1); const c = E.code[f][j]; if (c >= 0) for (const v of used[f]) r[v] = raw(f, v, c) ** 2 / unit[f]; if (rows.size > 4000) rows.clear(); rows.set(k, r); } return r;
  }

  /* hint: characteristics that the listener chose, for example the directions of an open map. They need less evidence. */
  function learn(yes, no, hint = []) {
    const A = [...yes, ...no], n = A.length, y = A.map((_, k) => k < yes.length ? 1 : 0), b = (yes.length + 1) / (n + 2), D = F.map(f => { const m = new Float32Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) m[i * n + j] = m[j * n + i] = far(f, A[i], A[j]); return m; });
    const own = y.map(v => (yes.length - v + 1) / (n + 1)), log = (p, v) => Math.log(.04 + .92 * (v ? p : 1 - p)), price = f => hint.includes(f) ? HINT : PRICE;
    const none = { T: [], e: own.reduce((t, p, i) => t + log(p, y[i]), 0), S: new Float32Array(n * n) }, all = [none], seen = new Set();
    const grow = (m, f, w) => { const S = m.S.slice(), d = D[f]; let e = m.price ? -m.price : 0; for (let k = 0; k < S.length; k++) S[k] += w * d[k]; for (let i = 0; i < n; i++) { let a = BASE * own[i], t = BASE; for (let j = 0; j < n; j++) if (j !== i) { const k = Math.exp(-S[i * n + j]); t += k; if (y[j]) a += k; } e += log(a / t, y[i]); } return { T: [...m.T, [f, w]], e: e - price(f), price: (m.price || 0) + price(f), S }; };
    let front = [none]; if (yes.length && no.length && n > 3) for (let size = 1; size <= 3; size++) { const next = []; for (const m of front) for (const f of F) if (!m.T.some(t => t[0] === f)) for (const w of WIDTHS) { const k = [...m.T, [f, w]].map(t => t.join()).sort().join('|'); if (seen.has(k)) continue; seen.add(k); next.push(grow(m, f, w)); } next.sort((a, b) => b.e - a.e); all.push(...next); front = next.slice(0, size === 1 ? 7 : 5); }
    const top = Math.max(...all.map(m => m.e)); let sum = 0; for (const m of all) { m.p = Math.exp(m.e - top); sum += m.p; } for (const m of all) m.p /= sum;
    const matter = F.map(f => all.reduce((t, m) => t + (m.T.some(x => x[0] === f) ? m.p : 0), 0));
    all.sort((a, b) => b.p - a.p); const M = all.filter(m => m.T.length).slice(0, 5), rest = M.reduce((t, m) => t + m.p, 0), blind = none.p; for (const m of M) m.q = rest ? m.p / rest * (1 - blind) : 0;
    // The probability of a yes by one hypothesis, for the songs I
    const guess = (m, I) => { const out = new Float32Array(I.length), up = new Float32Array(I.length).fill(BASE * b), t = new Float32Array(I.length).fill(BASE); for (let a = 0; a < n; a++) { const R = m.T.map(([f, w]) => f === SOUND ? null : row(f, A[a]).map(v => Math.exp(-w * v))), C = m.T.map(([f]) => E.code[f]); for (let q = 0; q < I.length; q++) { const i = I[q]; let k = 1; for (let z = 0; z < R.length; z++) { if (R[z]) { const c = C[z][i]; k *= R[z][c < 0 ? 2101 : c]; } else k *= Math.exp(-m.T[z][1] * far(SOUND, i, A[a])); } t[q] += k; if (y[a]) up[q] += k; } } for (let q = 0; q < I.length; q++) out[q] = up[q] / t[q]; return out; };
    const every = Int32Array.from({ length: N }, (_, i) => i); let scores = null, plain = null;
    const like = () => { if (plain) return plain; const s = yes.length ? E.scores(E.similarities(yes), F.map(() => 1 / NF)) : new Float64Array(N); if (no.length) { const t = E.scores(E.similarities(no), F.map(() => 1 / NF)); for (let i = 0; i < N; i++) s[i] -= t[i] / 2; } let m = 0, q = 0; for (const v of s) { m += v; q += v * v; } m /= N; const d = Math.sqrt(q / N - m * m) || 1; return plain = s.map(v => (v - m) / d); };
    const G = { yes, no, matter, blind, M, answers: n, get scores() { if (!scores) { const c = like(), k = .03 + .2 * blind; scores = Float64Array.from(c, v => k * v + blind * b); for (const m of M) if (m.q > .01) { const g = guess(m, every); for (let i = 0; i < N; i++) scores[i] += m.q * g[i]; } } return scores; } };
    // How much the hypotheses disagree about each song of I
    G.doubt = I => { const v = new Float32Array(I.length), e = new Float32Array(I.length).fill(blind * b); const P = M.map(m => guess(m, I)); M.forEach((m, k) => I.forEach((_, q) => { e[q] += m.q * P[k][q]; })); M.forEach((m, k) => I.forEach((_, q) => { v[q] += m.q * (P[k][q] - e[q]) ** 2; })); I.forEach((_, q) => { v[q] += blind * (b - e[q]) ** 2; }); return v; };
    // Distance to song j in the characteristics that matter
    const apart = (i, j) => { let t = 0; for (const m of M) if (m.q > .02) for (const [f, w] of m.T) t += m.q * w * far(f, i, j); return t; };
    G.place = rnd => { // one of the liked songs. Several yes in one corner count together, so that other liked corners have their turn
      if (!yes.length) return -1; const W = yes.map(i => { let Y = 0, X = 0; for (const j of yes) Y += Math.exp(-apart(i, j)); for (const j of no) X += Math.exp(-apart(i, j)); const p = Y / (Y + X + .4); return p * p * p / Y; }); let x = rnd() * W.reduce((a, b) => a + b, 0), q = 0; while (q < yes.length - 1 && (x -= W[q]) > 0) q++; return yes[q]; };
    G.around = (c, fine, only) => { const s = G.scores, R = []; for (const m of M) if (m.q > .02) for (const [f, w] of m.T) R.push([f, m.q * w, f === SOUND ? null : row(f, c), E.code[f]]); let b = -1, v = -1e9; const see = i => { if (!fine(i)) return; let t = 0; for (const [f, w, r, C] of R) t += w * (r ? r[C[i] < 0 ? 2101 : C[i]] : far(f, i, c)); const u = s[i] - .12 * Math.min(t, 4); if (u > v) { v = u; b = i; } }; if (only) only.forEach(see); else for (let i = 0; i < N; i++) see(i); return b; };
    return G;
  }

  /* The next song. draw: gives a random allowed song. map: the open map, if any. */
  function next(G, { log, draw, bar, near, only, rnd, map, gap }) {
    const fine = i => !bar.has(i) && !near.has(E.songs[i].key) && (!map || map.ok[i]), T = [...new Set(Array.from({ length: 260 }, draw))].filter(fine); if (!T.length) return null;
    let blank = T, share = 0; if (map) { const A = log.map(l => l[0]).filter(i => map.ok[i]); blank = T.filter(i => A.every(j => gap(map, i, j) > .1)); share = blank.length / T.length; if (!blank.length) blank = T; }
    if (!G || !G.yes.length || G.answers < 4 || rnd() < (map ? .15 + .5 * share : .2 + .25 * G.blind)) { // a question: the song about which the hypotheses disagree most
      if (!G || !G.yes.length || G.blind > .97 || map && share > .5) return { song: blank[0], guided: false }; const v = G.doubt(blank); let b = 0; for (let q = 1; q < v.length; q++) if (v[q] > v[b]) b = q; return { song: blank[b], guided: false }; }
    const c = G.place(rnd), b = G.around(c, fine, only); return b < 0 ? null : { song: b, guided: true };
  }
  // The final songs, from all the liked places. One song per artist in each group of ten.
  function harvest(G, k, skip, only, rnd, ok) { const L = [], bar = new Set(skip); let g = new Set(); for (let q = 0; L.length < k && q < 3 * k; q++) { if (L.length % 10 === 0) g = new Set(); const b = G.around(G.place(rnd), i => !bar.has(i) && !g.has(E.songs[i].key) && (!ok || ok[i]), only); if (b < 0) break; bar.add(b); g.add(E.songs[b].key); L.push(b); } return L; }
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
  return { learn, next, harvest, far, parts };
}
