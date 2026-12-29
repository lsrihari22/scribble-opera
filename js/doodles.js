// Turning scribbles into singers: find the body, find a place for the face,
// work out the voice, and render a wobbly paper cut-out of it.

const PAD = { w: 360, h: 300 };
const INKS = [
  { name: 'Blue', ink: '#2340d9', tint: '#a9bbff' },
  { name: 'Red', ink: '#d3172f', tint: '#ff9da6' },
  { name: 'Green', ink: '#137a43', tint: '#a4e2a0' },
  { name: 'Orange', ink: '#d95b06', tint: '#ffcb7d' },
  { name: 'Plum', ink: '#6d1f6b', tint: '#eab0e6' },
  { name: 'Black', ink: '#2a0a14', tint: '#fff3df' },
];
const EYES = ['two', 'one', 'three', 'sleepy', 'none'];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

function trace(g, pts, wob = null) {
  const P = wob ? pts.map((p, i) => [
    p[0] + Math.sin(i * .37 + wob * 2.1) * .9 + Math.sin(i * .93 + wob * 4.3) * .5,
    p[1] + Math.cos(i * .41 + wob * 3.7) * .9 + Math.sin(i * .87 + wob * 1.9) * .5]) : pts;
  g.beginPath();
  g.moveTo(...P[0]);
  if (P.length < 3) g.lineTo(P.at(-1)[0] + .1, P.at(-1)[1]);
  else {
    for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    g.lineTo(...P.at(-1));
  }
  g.stroke();
}

// Distance from every cell to the nearest cell where on[i] is true.
function distance(on, w, h) {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : 1e4;
  const D = Math.SQRT2;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + D, d[i - w + 1] + D);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x;
    d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + D, d[i + w - 1] + D);
  }
  return d;
}

function closedShape(solid, w, h, R) { // the outline plus whatever it encloses, ignoring gaps up to 2R
  const near = distance(solid, w, h), out = new Uint8Array(w * h), todo = [0];
  out[0] = 1;
  while (todo.length) {
    const i = todo.pop(), x = i % w;
    for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w])
      if (j > 0 && j < out.length && !out[j] && near[j] > R) { out[j] = 1; todo.push(j); }
  }
  const back = distance(out, w, h);
  return solid.map((s, i) => s || back[i] > R + .5 ? 1 : 0);
}

function analyse(strokes) {
  const S = 2, M = 24, w = PAD.w / S + M * 2, h = PAD.h / S + M * 2;
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.translate(M, M);
  g.scale(1 / S, 1 / S);
  g.lineWidth = 8;
  g.lineCap = g.lineJoin = 'round';
  strokes.forEach(s => trace(g, s.pts));
  const px = g.getImageData(0, 0, w, h).data, solid = new Uint8Array(w * h);
  let ink = 0;
  for (let i = 0; i < solid.length; i++) if (px[i * 4 + 3] > 70) { solid[i] = 1; ink++; }

  let body;
  for (const R of [1, 4, 8]) { // only bridge gaps if the outline is not already closed
    body = closedShape(solid, w, h, R);
    if (body.reduce((a, b) => a + b, 0) > ink * 1.6) break;
  }

  let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
  for (const s of strokes) for (const [x, y] of s.pts) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const bw = Math.max(12, x1 - x0), bh = Math.max(12, y1 - y0);

  // The face goes where the body is thickest, leaning towards the top.
  const deep = distance(body.map(b => 1 - b), w, h);
  let best = -1, face = { x: (x0 + x1) / 2, y: y0 + bh * .3, r: 10 };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const d = deep[y * w + x];
    if (!d) continue;
    const px = (x - M) * S, py = (y - M) * S, score = d * (1.25 - .7 * clamp((py - y0) / bh));
    if (score > best) best = score, face = { x: px, y: py, r: clamp(d * S * .36, 9, 25) };
  }
  face.y -= face.r * .5;

  // Feet hang from the lowest bit of body on the left and on the right.
  const feet = [.3, .7].map(f => {
    const x = x0 + bw * f, c = Math.round(x / S + M);
    for (let y = h - 1; y > 0; y--) if (body[y * w + c]) return { x, y: (y - M) * S };
    return { x: face.x + (f - .5) * 14, y: y1 };
  });

  // Corners per length of line: 0 for a circle, 1 for a star.
  let len = 0, corners = 0;
  for (const { pts } of strokes) {
    const P = [pts[0]];
    for (const p of pts) if (Math.hypot(p[0] - P.at(-1)[0], p[1] - P.at(-1)[1]) >= 6) P.push(p);
    len += P.length * 7;
    if (P.length < 4) { corners += .4; continue; }
    let last = -9;
    for (let i = 2; i < P.length - 2; i++) {
      const a = Math.atan2(P[i][1] - P[i - 2][1], P[i][0] - P[i - 2][0]), b = Math.atan2(P[i + 2][1] - P[i][1], P[i + 2][0] - P[i][0]);
      const turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
      if (turn > 1 && i - last > 2) corners++, last = i;
    }
  }

  const size = clamp(Math.hypot(bw, bh) / Math.hypot(PAD.w, PAD.h));
  const paint = {};
  strokes.forEach(s => paint[s.ink] = (paint[s.ink] || 0) + s.pts.length);
  return {
    box: { x0, x1, y0, y1, w: bw, h: bh }, face, feet, body, grid: { w, h, S, M }, size,
    reg: size > .78 ? 0 : size > .62 ? 1 : size > .46 ? 2 : size > .3 ? 3 : 4,
    rasp: clamp(corners * 60 / Math.max(120, len)),
    bounce: clamp((bw / bh - .55) / 1.1),
    ink: +Object.entries(paint).sort((a, b) => b[1] - a[1])[0][0],
  };
}

// Three slightly different drawings of the same doodle, flipped through like a flip book.
function cutout(strokes, a, scale) {
  const m = 14, { box, grid } = a, tint = INKS[a.ink].tint;
  const mask = Object.assign(document.createElement('canvas'), { width: grid.w, height: grid.h }), mg = mask.getContext('2d');
  const img = mg.createImageData(grid.w, grid.h), rgb = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
  a.body.forEach((b, i) => { if (b) img.data.set([...rgb, 255], i * 4); });
  mg.putImageData(img, 0, 0);
  const frames = [1, 2, 3].map(f => {
    const c = Object.assign(document.createElement('canvas'), { width: Math.ceil((box.w + m * 2) * scale), height: Math.ceil((box.h + m * 2) * scale) });
    const g = c.getContext('2d');
    g.scale(scale, scale);
    g.translate(m - box.x0, m - box.y0);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#fffaf0';
    g.lineWidth = 19;
    strokes.forEach(s => trace(g, s.pts, f));
    g.imageSmoothingQuality = 'high';
    g.drawImage(mask, -grid.M * grid.S, -grid.M * grid.S, grid.w * grid.S, grid.h * grid.S);
    g.lineWidth = 7;
    strokes.forEach(s => { g.strokeStyle = INKS[s.ink].ink; trace(g, s.pts, f); });
    return c;
  });
  return { frames, m, scale };
}

// Eyes and mouth, drawn around 0,0. look = [-1..1, -1..1], open = 0..1
function drawFace(g, r, { eyes = 'two', look = [0, 0], open = 0, vowel = 'oh', blink = false, shock = false }) {
  const dark = '#2a0a14', big = shock ? 1.25 : 1;
  const spots = { two: [[-1.05, 0, 1], [1.05, 0, 1]], sleepy: [[-1.05, 0, 1], [1.05, 0, 1]], one: [[0, 0, 1.4]], three: [[-1.5, .1, .8], [0, -.35, .95], [1.5, .1, .8]], none: [] }[eyes];
  for (const [ex, ey, k] of spots) {
    const x = ex * r, y = ey * r, R = r * k * big;
    g.lineWidth = Math.max(1.5, r * .16);
    g.strokeStyle = dark;
    if (blink) {
      g.beginPath(); g.arc(x, y - R * .2, R * .8, .3, Math.PI - .3); g.stroke();
      continue;
    }
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke();
    const pr = R * (shock ? .32 : .5), lx = x + look[0] * (R - pr) * .8, ly = y + look[1] * (R - pr) * .8;
    g.fillStyle = dark;
    g.beginPath(); g.arc(lx, ly, pr, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(lx - pr * .35, ly - pr * .4, pr * .32, 0, 7); g.fill();
    if (eyes === 'sleepy' && !shock) {
      g.fillStyle = '#c9a0b4';
      g.beginPath(); g.arc(x, y, R, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    }
  }
  const [mw, mh] = { oo: [.5, .75], oh: [.7, .95], ah: [.95, 1.25], eh: [1.15, .8], ee: [1.35, .5] }[vowel];
  const y = r * (eyes === 'one' ? 2 : eyes === 'none' ? .6 : 1.65);
  g.lineWidth = Math.max(1.5, r * .18);
  g.strokeStyle = dark;
  g.lineCap = 'round';
  if (open < .08) {
    g.beginPath(); g.arc(0, y - r * .3, r * .6, .5, Math.PI - .5); g.stroke();
    return;
  }
  const w = r * mw * (.6 + .4 * open), h = r * mh * open;
  g.fillStyle = '#5c0a1c';
  g.beginPath(); g.ellipse(0, y + h * .5, w, Math.max(2, h), 0, 0, 7); g.fill();
  g.save(); g.clip();
  g.fillStyle = '#ff6b7d';
  g.beginPath(); g.ellipse(0, y + h * 1.35, w * .8, h * .75, 0, 0, 7); g.fill();
  g.restore();
  g.beginPath(); g.ellipse(0, y + h * .5, w, Math.max(2, h), 0, 0, 7); g.stroke();
}

const rnd = (a, b) => a + Math.random() * (b - a);
function stageName(a) {
  const base = a.rasp > .55 ? ['Pricklia', 'Spikoletti', 'Thornello', 'Zigzagoni', 'Scratchmaninov', 'Jaggerelli']
    : a.bounce > .75 ? ['Loafini', 'Pancetta', 'Flattorio', 'Dumplingo', 'Squatterini', 'Widebottom']
    : a.bounce < .25 ? ['Longfellini', 'Stiltano', 'Noodleman', 'Lankyanova', 'Beanstalk', 'Spaghettina']
    : ['Blobini', 'Wobbletti', 'Pudgerini', 'Bulbino', 'Lumpkin', 'Roundolfo'];
  const title = one(a.reg < 2 ? ['Don', 'Baron', 'Maestro', 'Sir', 'Big', 'Captain', 'Old'] : ['Donna', 'Contessa', 'Dame', 'Madame', 'Little', 'Lady', 'Miss']);
  return `${title} ${one(base)}`;
}

// ---- House doodles, for a first cast and for "Draw one for me" ----

function curve(points, closed = false, n = 9) {
  const P = points, L = P.length, out = [];
  const at = i => closed ? P[(i + L) % L] : P[clamp(i, 0, L - 1)];
  for (let i = 0; i < (closed ? L : L - 1); i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
  }
  out.push(closed ? out[0] : P[L - 1]);
  return out;
}
const poly = (P, closed = true) => {
  const Q = closed ? [...P, P[0]] : P, out = [];
  for (let i = 0; i < Q.length - 1; i++) { const n = Math.max(2, Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]) / 5 | 0); for (let k = 0; k < n; k++) out.push([0, 1].map(q => lerp(Q[i][q], Q[i + 1][q], k / n))); }
  out.push(Q.at(-1));
  return out;
};
const ring = (x, y, rx, ry = rx, bumps = 0) => Array.from({ length: 41 }, (_, i) => {
  const a = i / 40 * Math.PI * 2 - 1.5, k = 1 + bumps * (Math.sin(a * 3 + 1) + Math.sin(a * 2)) * .5;
  return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
});

const HOUSE = {
  potato: () => [[3, ring(0, 0, 100, 72, .1)], [3, [[-66, 14], [-58, 18]]], [3, [[60, -28], [68, -24]]], [3, [[48, 34], [56, 32]]], [3, [[-34, 50], [-26, 52]]],
    [2, curve([[4, -72], [0, -90], [-10, -102]])], [2, curve([[-10, -102], [-30, -112], [-34, -98], [-10, -102]])]],
  cactus: () => [[2, curve([[-30, 140], [-32, 60], [-62, 54], [-84, 34], [-86, -14], [-70, -28], [-55, -12], [-52, 16], [-32, 20], [-32, -92], [0, -128], [32, -92], [32, -14], [50, -18], [54, -52], [70, -64], [86, -48], [84, 0], [64, 22], [32, 26], [30, 140]])],
    [2, [[-30, 140], [0, 142], [30, 140]]],
    ...[[-32, -60, -1], [32, -70, 1], [32, -38, 1], [-32, -24, -1], [-86, 6, -1], [86, -24, 1], [32, 60, 1], [-32, 90, -1], [32, 100, 1]].map(([x, y, d]) => [2, [[x, y], [x + d * 13, y - 6]]]),
    [1, ring(0, -138, 13, 10)]],
  ghost: () => [[0, curve([[-60, 84], [-62, 0], [-52, -58], [0, -92], [52, -58], [62, 0], [60, 84], [42, 64], [22, 86], [0, 66], [-22, 86], [-42, 64], [-60, 84]])]],
  star: () => [[1, poly(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 47 : 100; return [Math.cos(a) * r, Math.sin(a) * r]; }))]],
  cat: () => [[5, curve([[-70, 80], [-82, 20], [-70, -30]])], [5, poly([[-70, -30], [-68, -92], [-32, -58], [32, -58], [68, -92], [70, -30]], false)], [5, curve([[70, -30], [82, 20], [70, 80], [0, 88], [-70, 80]])],
    [5, curve([[74, 70], [112, 60], [116, 14], [100, 4]])], ...[-1, 1].flatMap(d => [[5, [[d * 48, 6], [d * 104, -4]]], [5, [[d * 48, 16], [d * 102, 22]]]]), [3, [[-10, -56], [-8, -40]]], [3, [[8, -56], [8, -40]]]],
  mushroom: () => [[1, curve([[-100, 0], [-84, -58], [0, -96], [84, -58], [100, 0], [60, 12], [0, 14], [-60, 12], [-100, 0]])], [5, curve([[-36, 14], [-40, 70], [-30, 100], [0, 106], [30, 100], [40, 70], [36, 14]])],
    [1, ring(-52, -30, 13, 10)], [1, ring(54, -34, 14, 11)], [1, ring(0, -74, 12, 9)]],
  fish: () => [[0, curve([[-90, 0], [-50, -46], [10, -52], [62, -14], [104, -46], [100, 0], [104, 48], [62, 16], [10, 54], [-50, 46], [-90, 0]])], [3, curve([[-16, -50], [6, -84], [34, -44]])], [0, curve([[20, -14], [32, 0], [20, 14]])], [0, curve([[42, -10], [52, 2], [42, 12]])]],
  cloud: () => [[0, curve([[-100, 40], [-118, 8], [-88, -16], [-70, -52], [-26, -46], [6, -78], [50, -56], [66, -24], [108, -14], [112, 26], [84, 44], [0, 46], [-100, 40]])], ...[-60, -20, 20, 60].map(x => [0, [[x, 62], [x - 8, 84]]])],
  worm: () => [[4, curve([[-34, 130], [-44, 80], [10, 50], [36, 10], [-14, -30], [-34, -70], [0, -120], [40, -104], [36, -66], [4, -34], [66, 10], [40, 70], [-6, 96], [0, 132], [-34, 130]])]],
  pineapple: () => [[3, ring(0, 34, 62, 84)], [2, poly([[-24, -44], [-60, -96], [-20, -72], [-26, -128], [2, -80], [30, -130], [24, -72], [62, -92], [26, -44]], false)], ...[-1, 1].flatMap(d => [-34, 0, 34].map(o => [3, poly([[d * -40, o + 34], [d * 40, o + 74]], false)]))],
  teapot: () => [[4, ring(0, 14, 74, 62)], [4, curve([[72, 0], [104, -14], [112, -48], [126, -56], [118, -10], [70, 36]])], [4, curve([[-70, -14], [-116, -24], [-118, 34], [-68, 36]])], [4, curve([[-36, -42], [0, -62], [36, -42]])], [1, ring(0, -72, 10)]],
  blob: () => [[one([0, 1, 4]), ring(0, 0, rnd(60, 100), rnd(60, 110), .16)]],
};

function houseDoodle(kind, height = null) {
  const raw = HOUSE[kind](), all = raw.flatMap(s => s[1]);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((height ?? rnd(70, 262)) / (y1 - y0), 330 / (x1 - x0));
  const cx = PAD.w / 2 - (x0 + x1) / 2 * k, cy = PAD.h - 18 - y1 * k;
  return raw.map(([ink, pts]) => ({ ink, pts: pts.map(([x, y]) => [+(x * k + cx + rnd(-.7, .7)).toFixed(1), +(y * k + cy + rnd(-.7, .7)).toFixed(1)]) }));
}
