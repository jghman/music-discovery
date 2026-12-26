/* The map. The visitor chooses one, two or three characteristics, and each one becomes a direction of the map.
   Most characteristics are lines. Four are not, and they have their own shape:
     key      a circle (the circle of fifths). With another characteristic it is the angle, and the other one is the distance from the centre.
     genre    a plane: one disc per genre, placed so that similar genres are near. A line keeps much less of the distances.
     country  a plane: one disc per country, near its place on the globe.
     sound    a plane: the two main directions of the 13 numbers for the timbre.
   They receive their plane when there is room, that is, alone or with one line. Otherwise they become a line whose neighbours are alike.
   On a line, the distance between two songs is the share of the catalogue between them. Only the tempo keeps its own scale, the logarithm. */
function makeMap(E, L, main) {
  const N = E.songs.length, YEAR = 0, T0 = Math.log2(58), T1 = Math.log2(205);
  // Random numbers that separate songs with equal values. They are fixed, and independent for each characteristic: otherwise the cloud would show patterns that do not exist.
  const noise = (i, salt) => { let t = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(salt + 1, 0x85EBCA6B); t = Math.imul(t ^ t >>> 15, 0x2C1B3C6D); t = Math.imul(t ^ t >>> 12, 0x297A2D39); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
  const shape = f => f === KEY ? 'circle' : f === GENRE || f === COUNTRY || f === SOUND ? 'plane' : 'line';
  const pc = [0, 1].map(k => { const v = new Float32Array(N); for (let i = 0; i < N; i++) { let t = 0; for (let d = 0; d < DIM; d++) t += (E.sound[i * DIM + d] / 3 * 28 - L.sound.mean[d]) * L.sound.axes[k][d]; v[i] = t; } return v; });
  const short = n => n.replace(/^the /, ''), lines = new Map();

  function ranks(value, f) { // equal values are spread at random, in a fixed way
    const I = []; for (let i = 0; i < N; i++) if (value(i) != null) I.push(i);
    I.sort((a, b) => value(a) - value(b) || noise(a, f) - noise(b, f)); const u = new Float32Array(N).fill(-1); I.forEach((i, k) => { u[i] = (k + .5) / I.length; }); return { u, I };
  }
  // A characteristic as a line: position from 0 to 1 of each song (-1 if unknown), and the marks of the axis. wide: length of a band.
  function line(f) {
    if (lines.has(f)) return lines.get(f);
    const c = E.code[f], known = i => c[i] >= 0 ? c[i] : null; let u, ticks = [], ends = ['', ''];
    if (f === TEMPO) {
      // the measured tempos leave gaps between 160 and 200, so each song is placed at random between the neighbouring values
      const h = new Uint32Array(401), V = []; for (const v of c) if (v > 0) h[v]++; h.forEach((k, v) => { if (k > 29) V.push(v); });
      const lo = v => { const q = V.findLast(x => x < v); return q == null || v - q > 9 ? v - .5 : (v + q) / 2; }, hi = v => { const q = V.find(x => x > v); return q == null || q - v > 9 ? v + .5 : (v + q) / 2; }, A = Array.from(h, (_, v) => h[v] > 29 ? [lo(v), hi(v)] : [v - .5, v + .5]);
      u = new Float32Array(N); for (let i = 0; i < N; i++) if (c[i] > 0) { const [a, b] = A[c[i]]; u[i] = Math.max(0, Math.min(1, (Math.log2(Math.max(20, a + (b - a) * noise(i, f))) - T0) / (T1 - T0))); } else u[i] = -1;
      ticks = []; for (let v = 60; v <= 200; v++) ticks.push({ u: (Math.log2(v) - T0) / (T1 - T0), t: String(v), l: v % 20 && v !== 90 && v !== 70 ? v % 10 ? v % 5 ? 3 : 2 : 1 : 0 }); ends = ['slow', 'fast'];
    } else if (f === KEY) {
      u = new Float32Array(N); for (let i = 0; i < N; i++) u[i] = c[i] >= 0 ? (c[i] + noise(i, f)) / 12 : -1;
      ticks = KEYS.map((k, i) => ({ u: (i + .5) / 12, t: k.replace(' major or ', ' / ').replace(' minor', 'm'), wide: 1 / 12 }));
    } else if (f === GENRE || f === COUNTRY) {
      const g = f === GENRE ? main : c, o = L[f === GENRE ? 'genre' : 'country'].order, n = new Float64Array(o.length), at = []; let all = 0, s = 0;
      for (let i = 0; i < N; i++) if (g[i] >= 0) { n[g[i]]++; all++; }
      for (const k of o) { at[k] = s; if (n[k]) ticks.push({ u: (s + n[k] / 2) / all, t: f === GENRE ? E.genres[k] : short(E.countries[k][1]), wide: n[k] / all }); s += n[k]; }
      u = new Float32Array(N); for (let i = 0; i < N; i++) u[i] = g[i] >= 0 ? (at[g[i]] + noise(i, f) * n[g[i]]) / all : -1;
    } else if (f === SOUND) { u = ranks(i => pc[0][i], f).u; ends = ['acoustic, relaxed', 'rhythmic, dense']; }
    else {
      const r = ranks(known, f); u = r.u;
      if (f === YEAR) for (let y = 1950; y <= 2014; y++) { const k = r.I.findIndex(i => c[i] >= y); if (k > 0) ticks.push({ u: k / r.I.length, t: String(y), l: y % 10 ? y % 5 ? 2 : 1 : 0 }); }
      else if (f === 10) { const k = r.I.findIndex(i => c[i] > 50) / r.I.length; ticks = [{ u: k / 2, t: 'minor', wide: k }, { u: (1 + k) / 2, t: 'major', wide: 1 - k }]; }
      else ends = [FACETS[f].lo, FACETS[f].hi];
    }
    const x = { f, u, ticks, ends, name: FACETS[f].name }; lines.set(f, x); return x;
  }
  // A characteristic as a plane: x and y from -1 to 1, and names inside it.
  function plane(f) {
    const x = new Float32Array(N), y = new Float32Array(N), ok = new Uint8Array(N), names = [];
    if (f === SOUND) { const a = line(SOUND).u, b = ranks(i => pc[1][i], 51).u; for (let i = 0; i < N; i++) { x[i] = a[i] * 2 - 1; y[i] = b[i] * 2 - 1; ok[i] = 1; } return { x, y, ok, names, ends: line(SOUND).ends }; }
    if (f === KEY) { const a = line(KEY); for (let i = 0; i < N; i++) if (a.u[i] >= 0) { const r = Math.sqrt(.36 + .64 * noise(i, 50)), t = (a.u[i] - 1 / 24) * 2 * Math.PI; x[i] = r * Math.sin(t); y[i] = r * Math.cos(t); ok[i] = 1; } for (const t of a.ticks) { const w = (t.u - 1 / 24) * 2 * Math.PI; names.push({ x: .44 * Math.sin(w), y: .44 * Math.cos(w), t: t.t, r: .2 }); } return { x, y, ok, names }; }
    const M = L[f === GENRE ? 'genre' : 'country'], g = f === GENRE ? main : E.code[f];
    for (let i = 0; i < N; i++) {
      const k = g[i]; if (k < 0) continue; const a = 2 * Math.PI * noise(i, 40 + f), r = Math.sqrt(noise(i, 60 + f)); let dx = r * Math.cos(a) * .96, dy = r * Math.sin(a) * .96;
      if (f === GENRE) { // a song with a second genre lies on the side of that genre
        let b = -1; for (let q = 0; q < E.genres.length; q++) if (q !== k && E.mask[i] >> q & 1 && (b < 0 || M.r[q] < M.r[b])) b = q;
        if (b >= 0) { const ex = M.x[b] - M.x[k], ey = M.y[b] - M.y[k], e = Math.hypot(ex, ey); dx = dx * .5 + ex / e * .46; dy = dy * .5 + ey / e * .46; }
      }
      x[i] = M.x[k] + M.r[k] * dx; y[i] = M.y[k] + M.r[k] * dy; ok[i] = 1;
    }
    M.x.forEach((v, k) => names.push({ x: v, y: M.y[k], r: M.r[k], t: f === GENRE ? E.genres[k] : short(E.countries[k][1]), disc: 1 })); return { x, y, ok, names };
  }
  /* The position of all songs. F: the chosen characteristics. flat: use a line also for genre, country and sound, to stay in two dimensions. */
  function layout(F, flat) {
    const P = new Float32Array(N * 3), ok = new Uint8Array(N), hard = F.filter(f => shape(f) === 'plane'), circle = F.includes(KEY), rest = F.filter(f => f !== KEY);
    const out = { F, P, ok, dims: 2, kind: 'flat', axes: [], names: [], n: 0 };
    const put = (i, x, y, z = 0) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; ok[i] = 1; out.n++; };
    if (F.length === 1 && shape(F[0]) !== 'line') { const p = plane(F[0]); for (let i = 0; i < N; i++) if (p.ok[i]) put(i, p.x[i], p.y[i]); out.kind = 'plane'; out.names = p.names; out.ends = p.ends; return out; }
    if (F.length === 1) { // one line: the height has no meaning, it only separates the songs
      const a = line(F[0]), H = new Float64Array(64); for (const v of a.u) if (v >= 0) H[Math.min(63, v * 64 | 0)]++; const m = Math.max(...H);
      for (let i = 0; i < N; i++) if (a.u[i] >= 0) { const k = a.u[i] * 64 - .5, q = Math.max(0, Math.min(62, Math.floor(k))), w = Math.max(0, Math.min(1, k - q)); put(i, a.u[i] * 2 - 1, (noise(i, 50) - .5) * 1.1 * ((1 - w) * H[q] + w * H[q + 1]) / m); }
      out.kind = 'line'; out.axes = [a]; return out;
    }
    if (F.length === 2 && hard.length === 1 && !circle && shape(F.find(f => f !== hard[0])) === 'line' && !flat) { // plane and height
      const p = plane(hard[0]), a = line(F.find(f => f !== hard[0])); for (let i = 0; i < N; i++) if (p.ok[i] && a.u[i] >= 0) put(i, p.x[i], a.u[i] * 2 - 1, p.y[i]);
      out.dims = 3; out.kind = 'tower'; out.axes = [null, a, null]; out.names = p.names; return out;
    }
    if (circle) { // angle, distance from the centre and, if there is a third one, height
      const k = line(KEY), a = line(rest[0]), b = rest[1] != null ? line(rest[1]) : null;
      for (let i = 0; i < N; i++) if (k.u[i] >= 0 && a.u[i] >= 0 && (!b || b.u[i] >= 0)) { const r = Math.sqrt(.06 + .94 * a.u[i]), t = (k.u[i] - 1 / 24) * 2 * Math.PI; if (b) put(i, r * Math.sin(t), b.u[i] * 2 - 1, r * Math.cos(t)); else put(i, r * Math.sin(t), r * Math.cos(t)); }
      out.dims = b ? 3 : 2; out.kind = b ? 'cylinder' : 'polar'; out.axes = [k, a, b]; return out;
    }
    const A = F.map(line); for (let i = 0; i < N; i++) if (A.every(a => a.u[i] >= 0)) put(i, A[0].u[i] * 2 - 1, A[1].u[i] * 2 - 1, A[2] ? A[2].u[i] * 2 - 1 : 0);
    out.dims = A.length; out.kind = A.length === 3 ? 'box' : 'flat'; out.axes = A; return out;
  }
  const between = (o, i, j) => Math.hypot(o.P[i * 3] - o.P[j * 3], o.kind === 'line' ? 0 : o.P[i * 3 + 1] - o.P[j * 3 + 1], o.P[i * 3 + 2] - o.P[j * 3 + 2]);
  function nearest(o, i, k, on) { const I = []; for (let j = 0; j < N; j++) if (o.ok[j] && j !== i && (!on || on[j])) I.push(j); const d = new Float32Array(N); for (const j of I) d[j] = between(o, i, j); return I.sort((a, b) => d[a] - d[b]).slice(0, k); }
  const gap = (o, i, j) => { const x = o.P[i * 3] - o.P[j * 3], y = o.kind === 'line' ? 0 : o.P[i * 3 + 1] - o.P[j * 3 + 1]; return x * x + y * y; }; // squared distance on a flat map
  return { layout, nearest, shape, line, gap };
}

/* Drawing and gestures. canvas: where to draw. cb: { hover(i, x, y), pick(i) }. */
function mapView(canvas, E, cb, top = 58) { // top: free space for the buttons
  const g = canvas.getContext('2d'), N = E.songs.length, sx = new Float32Array(N), sy = new Float32Array(N), sd = new Float32Array(N), TAU = 2 * Math.PI;
  const COLORS = ['#3987e5', '#d95926', '#199e70'], INK = '#f4f5f7', SOFT = '#a7adb6', FAINT = '#343840', rgb = c => 0xff000000 | parseInt(c.slice(5, 7), 16) << 16 | parseInt(c.slice(3, 5), 16) << 8 | parseInt(c.slice(1, 3), 16);
  let o = null, W = 0, H = 0, R = 1, v = {}, img = null, buf = null, groups = [], mine = [], way = null, on = null, turn3 = { c: [0, 0, 0], s: [1, 1, 1] }, tween = 0, sel = -1, over = -1, due = 0, seen = [];
  const deep = () => o && o.dims === 3, reset = () => { v = { x: 0, y: 0, k: 1, kx: 1, ky: 1, yaw: v.yaw ?? -.6, pitch: v.pitch ?? .42 }; };
  const box = () => { const b = o.kind === 'flat' || o.kind === 'line' ? { l: 12, r: 12, t: top, b: 44 } : { l: 8, r: 8, t: top * .55, b: 8 }; if (o.kind === 'flat') b.l = 28; return b; };
  function scale() { const b = box(), w = (W - b.l - b.r) / 2, h = (H - b.t - b.b) / 2, cx = b.l + w, cy = b.t + h; if (o.kind === 'flat' || o.kind === 'line') return { cx, cy, w: w * v.kx, h: h * v.ky }; let m = Math.min(w, h); if (o.kind === 'plane' && o.F[0] === COUNTRY) return { cx, cy, w: Math.min(w, h * 1.7) * v.kx, h: Math.min(w, h * 1.7) * v.kx }; let up = 0; if (deep()) { m *= o.kind === 'box' ? .52 : .62; up = h * (o.kind === 'box' ? .07 : .03); } if (o.kind === 'polar') m *= .9; const k = deep() ? v.k : v.kx; return { cx, cy: cy - up, w: m * k, h: m * k }; }
  function point(x, y, z) { const s = scale(); if (!deep()) return [s.cx + (x - v.x) * s.w, s.cy - (y - v.y) * s.h, 0]; const a = Math.cos(v.yaw), b = Math.sin(v.yaw), c = Math.cos(v.pitch), d = Math.sin(v.pitch), X = x * a + z * b, Z = -x * b + z * a, Y = y * c - Z * d, D = y * d + Z * c, p = 4 / (4 - D); return [s.cx + X * s.w * p, s.cy - Y * s.h * p, D]; }
  function project() { const s = scale(), P = o.P, a = Math.cos(v.yaw), b = Math.sin(v.yaw), c = Math.cos(v.pitch), d = Math.sin(v.pitch), q = deep(), T = turn3; seen = [];
    for (let i = 0; i < N; i++) { if (!o.ok[i] || on && !on[i]) { sx[i] = -1e6; continue; } let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (q) { x = (x - T.c[0]) * T.s[0]; y = (y - T.c[1]) * T.s[1]; z = (z - T.c[2]) * T.s[2]; } if (q) { const X = x * a + z * b, Z = -x * b + z * a, D = y * d + Z * c, p = 4 / (4 - D); sx[i] = s.cx + X * s.w * p; sy[i] = s.cy - (y * c - Z * d) * s.h * p; sd[i] = D; } else { sx[i] = s.cx + (x - v.x) * s.w; sy[i] = s.cy - (y - v.y) * s.h; } if (sx[i] > 0 && sx[i] < W && sy[i] > 0 && sy[i] < H) seen.push(i); } }
  const groupOf = i => { for (let k = 0; k < groups.length; k++) if (E.mask[i] >> groups[k] & 1) return k; return -1; };
  function text(t, x, y, c = SOFT, a = 'center', size = 13, w = 500) { g.font = `${w} ${size}px Figtree,system-ui,sans-serif`; g.textAlign = a; g.lineWidth = 4; g.strokeStyle = '#191b1fdd'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); return g.measureText(t).width; }
  function draw() {
    due = 0; if (!o || !W) return; project(); const w = canvas.width, h = canvas.height, few = seen.length < 2500;
    if (!img || img.width !== w || img.height !== h) { img = g.createImageData(w, h); buf = new Uint32Array(img.data.buffer); } buf.fill(rgb('#191b1f'));
    if (!few) { const s = Math.max(1, Math.round(R * (seen.length > 20000 ? 1.6 : 2.2))), base = groups.length ? ['#434953', '#505762', '#5d6571', '#6b7480'] : ['#4f5763', '#646d7b', '#7d8797', '#98a2b3'], shades = base.map(rgb), col = COLORS.map(rgb), dot = (i, c, s) => { const X = sx[i] * R | 0, Y = sy[i] * R | 0; if (X < 0 || Y < 0 || X + s > w || Y + s > h) return; for (let q = 0; q < s; q++) { const r = (Y + q) * w + X; for (let p = 0; p < s; p++) buf[r + p] = c; } }, late = [];
      for (const i of seen) { const k = groups.length ? groupOf(i) : -1; if (k >= 0) late.push(i, k); else dot(i, shades[deep() ? Math.max(0, Math.min(3, (sd[i] + 1.2) * 1.6 | 0)) : 2], s); }
      for (let q = 0; q < late.length; q += 2) dot(late[q], col[late[q + 1]], s + Math.max(1, Math.round(R * .5))); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(img, 0, 0); g.setTransform(R, 0, 0, R, 0, 0);
    if (few) for (const i of seen) { const k = groupOf(i); g.fillStyle = k < 0 ? '#727b8a' : COLORS[k]; g.strokeStyle = '#191b1f'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx[i], sy[i], seen.length < 400 ? 6 : 4, 0, TAU); g.fill(); g.stroke(); }
    frame(); const used = [];
    const ring = (i, r, c, lw) => { g.beginPath(); g.arc(sx[i], sy[i], r, 0, TAU); g.lineWidth = lw + 2; g.strokeStyle = '#191b1f'; g.stroke(); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); };
    const tag = (i, c) => { if (sx[i] < 0 || sx[i] > W || sy[i] < 0 || sy[i] > H) return; const t = E.songs[i].title.slice(0, 34), z = t.length * 7 + 14, L = sx[i] + z > W; const b = [L ? sx[i] - z : sx[i], sy[i] - 9, z, 18]; if (used.some(u => u[0] < b[0] + b[2] && b[0] < u[0] + u[2] && u[1] < b[1] + b[3] && b[1] < u[1] + u[3])) return; used.push(b); text(t, sx[i] + (L ? -11 : 11), sy[i] + 4, c, L ? 'right' : 'left', 13, 600); };
    if (way) { // the way of a swipe: a line through the last songs, rings for yes and crosses for no
      const L = way.log.filter(q => o.ok[q[0]] && sx[q[0]] > -1e5), last = [...L.slice(-12).map(q => q[0]), ...(sel >= 0 && o.ok[sel] ? [sel] : [])]; g.lineWidth = 2; for (let q = 1; q < last.length; q++) { g.strokeStyle = `rgba(244,245,247,${(.12 + .6 * q / last.length).toFixed(2)})`; g.beginPath(); g.moveTo(sx[last[q - 1]], sy[last[q - 1]]); g.lineTo(sx[last[q]], sy[last[q]]); g.stroke(); }
      for (const [i, yes] of L) if (yes) { g.beginPath(); g.arc(sx[i], sy[i], 6, 0, TAU); g.fillStyle = INK; g.fill(); g.lineWidth = 2; g.strokeStyle = '#191b1f'; g.stroke(); } else for (const [c, z] of [['#191b1f', 6], ['#ff8a8a', 2.5]]) { g.lineWidth = z; g.strokeStyle = c; g.beginPath(); g.moveTo(sx[i] - 4, sy[i] - 4); g.lineTo(sx[i] + 4, sy[i] + 4); g.moveTo(sx[i] + 4, sy[i] - 4); g.lineTo(sx[i] - 4, sy[i] + 4); g.stroke(); } }
    const here = i => o.ok[i] && sx[i] > -1e5; for (const i of mine) if (here(i)) ring(i, 6, INK, 2); if (sel >= 0 && here(sel)) { ring(sel, way ? 11 : 9, way ? '#ffd166' : '#3ee0c5', 3); tag(sel, INK); } if (mine.length <= 40) for (const i of mine) if (here(i) && i !== sel) tag(i, INK);
    if (seen.length <= 160) for (const i of seen) if (i !== sel && !mine.includes(i)) tag(i, SOFT); if (over >= 0 && over !== sel) ring(over, 8, INK, 2);
  }
  function frame() { // axes, marks and names
    const s = scale(), A = o.axes, line = (p, q, c = FAINT) => { g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
    const cap = t => t[0].toUpperCase() + t.slice(1);
    if (o.kind === 'flat' || o.kind === 'line') {
      const X = u => s.cx + (u * 2 - 1 - v.x) * s.w, Y = u => s.cy - (u * 2 - 1 - v.y) * s.h, b = H - 26; g.fillStyle = '#191b1fee'; g.fillRect(0, H - 42, W, 42); if (A[1]) g.fillRect(0, 0, 26, H);
      { const put = []; for (let l = 0; l < 4; l++) for (const t of A[0].ticks) { if ((t.l || 0) !== l) continue; const x = X(t.u); if (x < 30 || x > W - 14) continue; g.font = '500 13px Figtree,system-ui,sans-serif'; const m = g.measureText(t.t).width / 2 + 7; if (t.wide && t.wide * 2 * s.w < m * 2 || put.some(q => Math.abs(q[0] - x) < q[1] + m)) continue; if (!t.wide) line([x, H - 42], [x, H - 37], SOFT); text(t.t, x, b, SOFT); put.push([x, m]); } }
      for (const [a, q] of [[A[0], 0], [A[1], 1]]) if (a) for (const t of a.ticks) if (t.wide && t.wide * 2 * (q ? s.h : s.w) > 7) for (const e of [-.5, .5]) { const w = t.u + e * t.wide; if (q) { const y = Y(w); if (y > top && y < H - 42) line([28, y], [W, y], '#2b2f36'); } else { const x = X(w); if (x > 28) line([x, 0], [x, H - 42], '#2b2f36'); } }
      if (!A[0].ticks.length) { text('← ' + A[0].ends[0], A[1] ? 32 : 14, b, SOFT, 'left'); text(A[0].ends[1] + ' →', W - 12, b, SOFT, 'right'); } text(cap(A[0].name), W / 2 + 6, H - 8, INK, 'center', 14, 700);
      if (A[1]) { const side = (t, y, c, a = 'center', z = 13, wt = 500, x = 19) => { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); text(t, 0, 0, c, a, z, wt); g.restore(); }; const put = [], hi = top + 2, low = H - 48; for (let l = 0; l < 4; l++) for (const t of A[1].ticks) { if ((t.l || 0) !== l) continue; const y = Y(t.u); if (t.wide) { if (t.wide * 2 * s.h >= 13 && y > hi && y < low + 4) text(t.t, 32, y + 4, INK, 'left', 12, 600); continue; } g.font = '500 13px Figtree,system-ui,sans-serif'; const m = g.measureText(t.t).width / 2 + 7; if (y - m < hi || y + m > low || put.some(q => Math.abs(q[0] - y) < q[1] + m)) continue; side(t.t, y, SOFT); put.push([y, m]); }
        if (!A[1].ticks.length) { g.font = '500 13px Figtree,system-ui,sans-serif'; if (g.measureText(A[1].ends[0] + A[1].ends[1]).width + 60 < low - hi) side('← ' + A[1].ends[0], low, SOFT, 'left'); side(A[1].ends[1] + ' →', hi, SOFT, 'right'); } g.fillStyle = '#191b1fcc'; text(cap(A[1].name) + ' ↑', 30, top > 40 ? 34 : 20, INK, 'left', 14, 700); }
    } else if (o.kind === 'plane') { discs(); if (o.ends) { text('← ' + o.ends[0], 14, H - 14, SOFT, 'left'); text(o.ends[1] + ' →', W - 14, H - 14, SOFT, 'right'); } }
    else if (o.kind === 'polar') { for (const t of A[0].ticks) { const w = (t.u - 1 / 24) * TAU, p = point(1.09 * Math.sin(w), 1.05 * Math.cos(w), 0); text(t.t, p[0], p[1] + 4); } const c = point(0, 0, 0), a = A[1]; text(cap(a.name), c[0], c[1] - 2, INK, 'center', 14, 700); text((a.ends[0] || a.ticks[0].t) + ' inside,', c[0], c[1] + 15, SOFT, 'center', 12); text((a.ends[1] || a.ticks.at(-1).t) + ' outside', c[0], c[1] + 30, SOFT, 'center', 12); }
    else { // space
      const B = (x, y, z) => point(x, y, z), low = (at, q) => B(...at(q))[1] > B(...at(-q))[1] ? q : -q, left = q => [[q, q], [q, -q], [-q, q], [-q, -q]].sort((a, b) => B(a[0], 0, a[1])[0] - B(b[0], 0, b[1])[0])[0], names = (a, p, q, K) => { if (!a) return; const m = [0, 1, 2].map(k => (p[k] + q[k]) / 2); const e = B(...p), f = B(...q), c = B(...m); line(e, f, SOFT); let last = null; const pos = t => ((t.u * 2 - 1 - turn3.c[K]) * turn3.s[K] + 1) / 2, tight = turn3.s[K] > 3; for (const t of a.ticks) { const u = pos(t); if (u < .05 || u > 1.001 || (t.l || 0) > (tight ? 2 : 0) + (a.f === 0 && t.t === '2005' ? 1 : 0)) continue; const r = B(...[0, 1, 2].map(k => p[k] + (q[k] - p[k]) * u)); if (last && Math.hypot(r[0] - last[0], (r[1] - last[1]) * 2.4) < (t.wide ? 60 : 44)) continue; text(t.t, r[0], r[1] + 4, SOFT, 'center', 12); last = r; } if (a.ends[1] && !a.ticks.length) text(a.ends[1], f[0], f[1] + 4, SOFT, 'center', 12); const n = B(...m.map(x => x * 1.3)); text(cap(a.name), n[0], n[1] + 4, INK, 'center', 14, 700); };
      if (o.kind === 'box') { for (const [p, q] of [[[-1, -1, 1], [1, -1, 1]], [[1, -1, 1], [1, -1, -1]], [[-1, 1, -1], [1, 1, -1]], [[1, 1, -1], [1, 1, 1]], [[1, 1, 1], [-1, 1, 1]], [[-1, 1, 1], [-1, 1, -1]], [[1, -1, -1], [1, 1, -1]], [[1, -1, 1], [1, 1, 1]], [[-1, -1, 1], [-1, 1, 1]]]) line(B(...p), B(...q)); const z = low(k => [0, -1, k], 1), x = low(k => [k, -1, 0], 1), c = left(1); names(A[0], [-1, -1, z], [1, -1, z], 0); names(A[1], [c[0], -1, c[1]], [c[0], 1, c[1]], 1); names(A[2], [x, -1, -1], [x, -1, 1], 2); }
      if (o.kind === 'cylinder') { for (const y of [-1, 1]) for (let q = 0; q < 48; q++) line(B(Math.sin(q / 48 * TAU), y, Math.cos(q / 48 * TAU)), B(Math.sin((q + 1) / 48 * TAU), y, Math.cos((q + 1) / 48 * TAU))); for (const t of A[0].ticks) { const w = (t.u - 1 / 24) * TAU, p = B(1.14 * Math.sin(w), -1, 1.14 * Math.cos(w)); text(t.t, p[0], p[1] + 4, SOFT, 'center', 12); } const c = left(.78); names(A[2], [c[0], -1, c[1]], [c[0], 1, c[1]], 1); const p = B(0, 1.22, 0); text('From the centre: ' + A[1].name + (A[1].ends[1] ? ' (' + A[1].ends[1] + ' outside)' : ''), p[0], p[1], INK, 'center', 13, 700); }
      if (o.kind === 'tower') { discs(-1); const c = left(.8); names(A[1], [c[0], -1, c[1]], [c[0], 1, c[1]], 1); }
    }
  }
  function discs(floor) { const s = scale(), put = []; [...o.names].sort((a, b) => b.r - a.r).forEach(n => { const p = floor == null ? point(n.x, n.y, 0) : point(n.x, floor, n.y), r = n.r * s.w; if (n.disc && floor == null) { g.strokeStyle = '#4b515c'; g.lineWidth = 1; g.beginPath(); g.arc(p[0], p[1], r + 1, 0, TAU); g.stroke(); } g.font = '700 14px Figtree,system-ui,sans-serif'; const z = g.measureText(n.t).width / 2 + 3; if (r < 9 || put.some(q => Math.abs(q[0] - p[0]) < q[2] + z && Math.abs(q[1] - p[1]) < 17)) return; put.push([p[0], p[1], z]); text(n.t, p[0], p[1] + 5, INK, 'center', 14, 700); }); }
  const again = () => { due ||= requestAnimationFrame(draw); };
  function size() { const b = canvas.getBoundingClientRect(); W = b.width; H = b.height; R = Math.min(2, devicePixelRatio || 1); const w = Math.round(W * R), h = Math.round(H * R); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } again(); }
  function at(x, y, r) { let b = -1, d = r * r; for (const i of seen) { const q = (sx[i] - x) ** 2 + (sy[i] - y) ** 2 - (deep() ? sd[i] * 6 : 0); if (q < d) { d = q; b = i; } } return b; }
  function zoom(f, x, y) {
    if (deep()) v.k = Math.max(1, Math.min(12, v.k * f));
    else { f = Math.min(f, 80 / Math.max(v.kx, v.ky)); const s = scale(), a = Math.max(1, v.kx * f), b = Math.max(1, v.ky * f); v.x += (x - s.cx) / s.w * (1 - v.kx / a); v.y -= (y - s.cy) / s.h * (1 - v.ky / b); v.kx = a; v.ky = b; }
    hold(); again();
  }
  function hold() { if (deep()) return; const e = o.kind === 'plane' || o.kind === 'polar' ? .4 : 0, m = k => 1 - 1 / k + e * (k > 1); v.x = Math.max(-m(v.kx), Math.min(m(v.kx), v.x)); v.y = Math.max(-m(v.ky), Math.min(m(v.ky), v.y)); }
  /* Shows a part of the map. b: for each direction the ends [low, high] between -1 and 1, or null for the whole direction. */
  function fit(b, slow) {
    const e = [0, 1, 2].map(k => { const q = b && b[k]; if (!q) return [0, 1]; const l = Math.max(-1, q[0]), h = Math.min(1, q[1]), d = Math.max(h - l, .03); return [(l + h) / 2, Math.min(60, 2 / d)]; });
    if (deep()) { turn3 = { c: e.map(x => x[0]), s: e.map(x => x[1]) }; if (o.kind !== 'box') { turn3.c[0] = turn3.c[2] = 0; turn3.s[0] = turn3.s[2] = 1; } v.k = 1; again(); return; }
    let to = { x: e[0][0], y: e[1][0], kx: e[0][1], ky: e[1][1] }; if (o.kind === 'line') { to.y = 0; to.ky = 1; } if (o.kind === 'plane' || o.kind === 'polar') { to.kx = to.ky = Math.min(to.kx, to.ky); if (to.kx === 1) to.x = to.y = 0; }
    const from = { ...v }, t0 = performance.now(), id = ++tween; if (!slow || matchMedia('(prefers-reduced-motion:reduce)').matches) { Object.assign(v, to); hold(); again(); return; }
    const step = t => { if (id !== tween) return; const u = Math.min(1, (t - t0) / 350), w = u * u * (3 - 2 * u); v.kx = from.kx * (to.kx / from.kx) ** w; v.ky = from.ky * (to.ky / from.ky) ** w; const p = (a, z, ka, kz, k) => ka === kz ? a + (z - a) * w : a + (z - a) * (1 / k - 1 / ka) / (1 / kz - 1 / ka); v.x = p(from.x, to.x, from.kx, to.kx, v.kx); v.y = p(from.y, to.y, from.ky, to.ky, v.ky); again(); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function move(dx, dy) { if (deep()) { v.yaw += dx * .008; v.pitch = Math.max(-1.5, Math.min(1.5, v.pitch + dy * .008)); } else { const s = scale(); v.x -= dx / s.w; v.y += dy / s.h; hold(); } again(); }
  const down = new Map(); let far = 0; const xy = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.onpointerdown = e => { tween++; canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, xy(e)); if (down.size === 1) far = 0; else far = 99; };
  canvas.onpointermove = e => { const p = xy(e), q = down.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse') { const i = at(p[0], p[1], 14); if (i !== over) { over = i; again(); } cb.hover(i, p[0], p[1]); } return; }
    if (down.size === 2) { const r = [...down].find(x => x[0] !== e.pointerId)[1], a = Math.hypot(q[0] - r[0], q[1] - r[1]), b = Math.hypot(p[0] - r[0], p[1] - r[1]); if (a > 5) zoom(b / a, (p[0] + r[0]) / 2, (p[1] + r[1]) / 2); move((p[0] - q[0]) / 2, (p[1] - q[1]) / 2); } else { far += Math.hypot(p[0] - q[0], p[1] - q[1]); if (far > 5) { move(p[0] - q[0], p[1] - q[1]); over = -1; cb.hover(-1); } } down.set(e.pointerId, p); };
  canvas.onpointerup = e => { const p = xy(e), was = down.delete(e.pointerId); if (was && far <= 5) { const i = at(p[0], p[1], e.pointerType === 'mouse' ? 14 : 26); if (i >= 0) cb.pick(i); } }; canvas.onpointercancel = e => down.delete(e.pointerId); canvas.onpointerleave = () => { if (over >= 0) { over = -1; again(); } cb.hover(-1); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); tween++; const p = xy(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022)), p[0], p[1]); }, { passive: false });
  canvas.onkeydown = e => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) move(...k); else if (e.key === '+' || e.key === '=') zoom(1.5, W / 2, H / 2); else if (e.key === '-') zoom(1 / 1.5, W / 2, H / 2); else if (e.key === 'Enter') { const i = at(W / 2, H / 2, 1e4); if (i >= 0) cb.pick(i); } else return; e.preventDefault(); };
  new ResizeObserver(() => { if (canvas.offsetParent) size(); }).observe(canvas); reset();
  return { COLORS, size, zoom: f => zoom(f, W / 2, H / 2), show(l) { o = l; over = -1; turn3 = { c: [0, 0, 0], s: [1, 1, 1] }; reset(); size(); }, marks(G, M, w = null) { groups = G; mine = M; way = w; again(); }, filter(a) { on = a; over = -1; again(); }, fit,
    select(i, go) { sel = i; if (go && i >= 0 && o.ok[i] && !deep()) { const z = Math.max(1, 6 / Math.min(v.kx, v.ky)); v.kx *= z; v.ky *= z; v.x = o.P[i * 3]; v.y = o.kind === 'line' ? 0 : o.P[i * 3 + 1]; hold(); } again(); }, home() { reset(); again(); }, state: () => ({ v: { ...v }, seen: seen.length, sx, sy, W, H }) };
}
