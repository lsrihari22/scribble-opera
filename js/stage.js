// The theatre: scenery, curtain, singers, audience and flying vegetables.

const T = { // everything the picture needs to know
  cv: null, g: null, W: 0, H: 0, dpr: 1, cast: [], act: 0, open: .55, openTo: 1, squeeze: 1, beat: 0, heat: 0,
  lead: null, spot: null, clap: 0, look: null, bits: [], marks: [], held: null, calm: false,
};
const C = { deep: '#8a0d25', red: '#c4122f', lit: '#e63a50', pink: '#f7a9a8', rose: '#ffd5cc', dark: '#33060f', cord: '#ffd98a' };

function fitStage() {
  const r = T.cv.getBoundingClientRect();
  T.dpr = Math.min(2, devicePixelRatio || 1);
  const oldW = T.W;
  T.W = Math.max(200, r.width);
  T.H = Math.max(200, r.height);
  T.cv.width = T.W * T.dpr;
  T.cv.height = T.H * T.dpr;
  const { W, H } = T;
  Object.assign(T, { frame: clamp(W * .02, 9, 20), wing: clamp(W * .1, 34, 120), top: H * .12, back: H * .66, front: H * .85 });
  T.cast.forEach(s => { if (oldW) { s.x *= W / oldW; s.home *= W / oldW; } dress(s); });
}

function dress(s) { // size a singer for this stage and redraw its cut-out
  const base = Math.min(T.H * .47 / PAD.h, T.W * .33 / PAD.w);
  s.k = base * lerp(1.5, 1, clamp(s.a.size / .75)) * T.squeeze;
  s.sprite = cutout(s.strokes, s.a, Math.min(3, s.k * T.dpr));
  s.y = lerp(T.back + T.H * .05, T.front - T.H * .015, s.depth);
}

const flat = (g, fill, path) => { g.fillStyle = fill; g.beginPath(); path(g); g.fill(); };
const disc = (g, fill, x, y, r, ry = r) => flat(g, fill, g => g.ellipse(x, y, r, ry, 0, 0, 7));
const shape = (g, fill, P) => flat(g, fill, g => { P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); });
const fade = (g, x0, y0, x1, y1, a, b) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, a); f.addColorStop(1, b); return f; };
const rope = (g, x, y) => { g.strokeStyle = '#fff8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); };

function cloud(g, x, y, s, fill = '#fff', under = '#f3d9d4') {
  rope(g, x - s * .5, y); rope(g, x + s * .5, y);
  const puff = (f, dy) => flat(g, f, g => { for (const [a, b, r] of [[-.75, .1, .36], [-.25, -.15, .5], [.35, -.05, .44], [.85, .15, .3]]) { g.moveTo(x + (a + r) * s, y + b * s + dy); g.arc(x + a * s, y + b * s + dy, r * s, 0, 7); } g.rect(x - s * .8, y + dy, s * 1.7, s * .44); });
  puff(under, s * .07); puff(fill, 0);
}

const SCENES = [
  function sea(g, t, W, H, y) {
    g.fillStyle = fade(g, 0, 0, 0, y, '#6cc6d3', '#fdf0c8'); g.fillRect(0, 0, W, H);
    const cx = W * .5, cy = H * .36, R = Math.min(W, H) * .2;
    rope(g, cx - R * .5, cy); rope(g, cx + R * .5, cy);
    g.save(); g.translate(cx, cy); g.rotate(t * .06);
    for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); shape(g, i % 2 ? '#ffc84a' : '#ff9e5e', [[-R * .17, -R * 1.08], [R * .17, -R * 1.08], [0, -R * (i % 2 ? 1.62 : 1.42)]]); }
    g.restore();
    disc(g, '#ffc84a', cx, cy, R); disc(g, '#ffe08a', cx - R * .06, cy - R * .06, R * .86);
    cloud(g, W * .22 + Math.sin(t * .3) * 8, H * .26, H * .075); cloud(g, W * .8 + Math.sin(t * .27 + 2) * 8, H * .33, H * .06);
    const wave = (base, size, fill, edge, ph) => {
      const dx = Math.sin(t * 1.1 + ph) * size * .5, dy = Math.cos(t * 1.1 + ph) * size * .12;
      const run = (f, o) => flat(g, f, g => { g.moveTo(-size * 2, H); g.lineTo(-size * 2, base); for (let x = -size * 2; x < W + size * 2; x += size) { const a = x + dx; g.bezierCurveTo(a + size * .25, base + dy + o, a + size * .5, base - size * .1 + dy + o, a + size * .62, base - size * .5 + dy + o); g.bezierCurveTo(a + size * .95, base - size * .5 + dy + o, a + size * .98, base - size * .1 + dy + o, a + size, base + dy + o); } g.lineTo(W + size * 3, H); });
      run(edge, 0); run(fill, size * .13);
    };
    wave(y - H * .11, H * .1, '#2ba3ad', '#d9f5ee', 0);
    g.save(); g.translate(W * .27 + Math.sin(t * .5) * W * .03, y - H * .13 + Math.sin(t * 1.3) * 4); g.rotate(Math.sin(t * 1.3 + 1) * .07);
    const b = H * .1;
    shape(g, '#fff6e6', [[b * .08, -b * 1.7], [b * .08, -b * .25], [b * .95, -b * .25]]); shape(g, '#ff9da6', [[-b * .05, -b * 1.45], [-b * .05, -b * .25], [-b * .7, -b * .25]]);
    g.fillStyle = '#5c2a1c'; g.fillRect(-b * .04, -b * 1.75, b * .1, b * 1.7);
    flat(g, '#d3172f', g => { g.moveTo(-b * 1.05, -b * .15); g.lineTo(b * 1.15, -b * .15); g.quadraticCurveTo(b * .8, b * .5, b * .3, b * .5); g.lineTo(-b * .4, b * .5); g.quadraticCurveTo(-b * .9, b * .4, -b * 1.05, -b * .15); });
    g.restore();
    wave(y - H * .05, H * .12, '#167f92', '#a8e4e2', 2); wave(y + H * .015, H * .14, '#0d5f78', '#7fd0d4', 4);
  },
  function meadow(g, t, W, H, y) {
    g.fillStyle = fade(g, 0, 0, 0, y, '#ffc93f', '#fff2bf'); g.fillRect(0, 0, W, H);
    ['#e8384f', '#ff8a3d', '#ffe066', '#3fae6a', '#3a6de0'].forEach((c, i) => { const R = Math.min(W * .42, H * .56) - i * H * .034; flat(g, c, g => { g.arc(W * .5, y, R, Math.PI, 0); }); });
    { const R = Math.min(W * .42, H * .56) - 5 * H * .034; flat(g, '#ffecac', g => g.arc(W * .5, y, R, Math.PI, 0)); }
    cloud(g, W * .24 + Math.sin(t * .3) * 9, H * .24, H * .08); cloud(g, W * .78 + Math.sin(t * .25 + 1) * 9, H * .3, H * .07);
    const hill = (a, b, c, f, e) => { for (const [col, o] of [[e, 0], [f, H * .014]]) flat(g, col, g => { g.moveTo(0, H); g.lineTo(0, y - a * H + o); g.bezierCurveTo(W * .3, y - b * H + o, W * .6, y - c * H + o, W, y - a * H * .8 + o); g.lineTo(W, H); }); };
    hill(.12, .3, .02, '#8ccf62', '#c6ec8f');
    const mx = W * .74, my = y - H * .09, m = H * .1;
    shape(g, '#fff4e4', [[mx - m * .42, my], [mx + m * .42, my], [mx + m * .27, my - m * 1.7], [mx - m * .27, my - m * 1.7]]);
    shape(g, '#e9c9b8', [[mx + m * .1, my], [mx + m * .42, my], [mx + m * .27, my - m * 1.7], [mx + m * .06, my - m * 1.7]]);
    shape(g, '#c4122f', [[mx - m * .38, my - m * 1.65], [mx + m * .38, my - m * 1.65], [mx, my - m * 2.2]]);
    g.save(); g.translate(mx, my - m * 1.6); g.rotate(t * .8);
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = '#8a4b2a'; g.fillRect(-m * .03, 0, m * .06, m * 1.25); g.fillStyle = '#fffdf6'; g.fillRect(m * .03, m * .25, m * .26, m); }
    g.restore();
    hill(.05, .02, .15, '#55b457', '#a5e07a');
    for (const [x, s, o] of [[.2, 1, .09], [.31, .75, .075], [.88, .9, .1]]) {
      const X = W * x, Y = y - H * o + H * .06, r = H * .075 * s;
      g.fillStyle = '#8a4b2a'; g.fillRect(X - r * .12, Y - r * 1.8, r * .24, r * 1.9);
      disc(g, '#1f7d45', X, Y - r * 2, r); disc(g, '#3a9d56', X - r * .15, Y - r * 2.12, r * .8);
    }
    for (const [x, p] of [[.44, 0], [.58, 1.6]]) {
      const X = W * x, Y = y - H * .055 - Math.abs(Math.sin(T.beat * Math.PI / 2 + p)) * H * .012, r = H * .03;
      g.fillStyle = '#3b2430'; g.fillRect(X - r * .7, Y + r * .3, r * .22, r); g.fillRect(X + r * .45, Y + r * .3, r * .22, r);
      for (const [a, b] of [[-.7, 0], [0, -.35], [.7, 0], [0, .25]]) disc(g, '#fffaf0', X + a * r, Y + b * r, r * .75);
      disc(g, '#3b2430', X + r * 1.35, Y - r * .3, r * .45, r * .55);
    }
    hill(-.01, .035, -.02, '#2f8f4b', '#7ccc62');
  },
  function mountain(g, t, W, H, y) {
    g.fillStyle = fade(g, 0, 0, 0, y, '#0c2436', '#3f9a97'); g.fillRect(0, 0, W, H);
    const R = Math.min(W, H) * .23, mx = W * .5, my = H * .36;
    rope(g, mx, my); disc(g, '#ffffff14', mx, my, R * 1.35); disc(g, '#f8f0c6', mx, my, R);
    for (const [a, b, r] of [[-.4, -.3, .2], [.3, .1, .26], [-.2, .45, .13], [.45, -.45, .1]]) disc(g, '#e3d59a', mx + a * R, my + b * R, r * R);
    for (let i = 0; i < 9; i++) {
      const x = W * (.12 + i * .095), yy = H * (.2 + .13 * Math.abs(Math.sin(i * 2.3))) + Math.sin(t * .8 + i) * 3, r = H * .014 * (1 + .25 * Math.sin(t * 2 + i * 2));
      rope(g, x, yy); shape(g, '#ffe9a3', [0, 1, 2, 3, 4, 5, 6, 7].map(k => [x + Math.cos(k * Math.PI / 4) * r * (k % 2 ? .4 : 1.4), yy + Math.sin(k * Math.PI / 4) * r * (k % 2 ? .4 : 1.4)]));
    }
    const peak = (x, w, h, col, sh, snow) => {
      const X = W * x, a = W * w, h2 = H * h;
      shape(g, col, [[X - a, y], [X, y - h2], [X + a, y]]); shape(g, sh, [[X + a * .12, y], [X, y - h2], [X + a, y]]);
      if (snow) { const f = .3; shape(g, '#f4fbf6', [[X - a * f, y - h2 * (1 - f)], [X, y - h2], [X + a * f, y - h2 * (1 - f)], [X + a * f * .5, y - h2 * (1 - f * 1.35)], [X + a * f * .1, y - h2 * (1 - f * .8)], [X - a * f * .45, y - h2 * (1 - f * 1.4)]]); shape(g, '#a9d3d2', [[X, y - h2], [X + a * f, y - h2 * (1 - f)], [X + a * f * .5, y - h2 * (1 - f * 1.35)], [X + a * f * .1, y - h2 * (1 - f * .8)]]); }
    };
    peak(.2, .24, .4, '#2f7480', '#245d6b', 1); peak(.82, .26, .44, '#2f7480', '#245d6b', 1); peak(.53, .2, .26, '#285f6d', '#1d4c5b', 1);
    peak(.04, .2, .24, '#18404f', '#113240'); peak(.97, .2, .26, '#18404f', '#113240'); peak(.36, .17, .15, '#18404f', '#113240'); peak(.68, .17, .14, '#18404f', '#113240');
    flat(g, '#0b2430', g => { g.moveTo(0, H); g.lineTo(0, y - H * .06); for (let i = 0; i <= 12; i++) g.lineTo(W * i / 12, y - H * (.02 + .035 * Math.abs(Math.sin(i * 1.9)))); g.lineTo(W, H); });
    for (let i = 0; i < 7; i++) if (Math.sin(t * .9 + i * 1.7) > -.55 && Math.sin(t * 3.1 + i * 5) > -.93) { // trolls
      const x = W * (.14 + i * .12), yy = y - H * (.018 + .012 * (i % 3)), r = H * .008 * (1 + T.heat * .8);
      for (const d of [-1, 1]) { disc(g, '#ffe066', x + d * r * 1.6, yy, r * 1.15, r); disc(g, '#0b2430', x + d * r * 1.6 + Math.sin(t * .7 + i) * r * .4, yy, r * .42, r * .7); }
    }
  },
  function town(g, t, W, H, y) {
    g.fillStyle = fade(g, 0, 0, 0, y, '#7fc4ea', '#ffe3cf'); g.fillRect(0, 0, W, H);
    cloud(g, W * .24 + Math.sin(t * .3) * 9, H * .23, H * .065); cloud(g, W * .77 + Math.sin(t * .26 + 1) * 9, H * .27, H * .08);
    const house = (x, w, h, col, sh, roof) => {
      const X = W * x, a = W * w, b = H * h, r = H * .07;
      g.fillStyle = col; g.fillRect(X, y - b, a, b + H * .02); g.fillStyle = sh; g.fillRect(X + a * .78, y - b, a * .22, b + H * .02);
      shape(g, roof, [[X - a * .08, y - b], [X + a * .5, y - b - r], [X + a * 1.08, y - b]]);
      const n = Math.max(1, b / (H * .1) | 0);
      for (let i = 0; i < n; i++) for (const f of [.16, .5]) { g.fillStyle = (i * 7 + f * 10 + x * 100 | 0) % 3 ? '#fff0b8' : '#7a5668'; g.fillRect(X + a * f, y - b + H * (.03 + i * .095), a * .19, H * .05); g.fillStyle = '#fff8'; g.fillRect(X + a * f - 2, y - b + H * (.082 + i * .095), a * .19 + 4, 3); }
    };
    house(.09, .12, .27, '#f5b25c', '#dd9440', '#8a3b4a'); house(.7, .11, .3, '#e98a86', '#cf6d6c', '#5d3c66'); house(.31, .1, .22, '#8fc7b5', '#70ab9a', '#8a3b4a'); house(.6, .1, .2, '#f7d680', '#ddb95e', '#b0483c');
    const cx = W * .5, tw = Math.min(W * .085, H * .13), th = H * .4, by = y - th;
    g.fillStyle = '#fff1dd'; g.fillRect(cx - tw / 2, by, tw, th + H * .02); g.fillStyle = '#ebcdb6'; g.fillRect(cx + tw * .26, by, tw * .24, th + H * .02);
    shape(g, '#c4122f', [[cx - tw * .66, by], [cx, by - H * .13], [cx + tw * .66, by]]); shape(g, '#94102a', [[cx + tw * .1, by], [cx, by - H * .13], [cx + tw * .66, by]]);
    flat(g, '#4d2a45', g => { g.moveTo(cx - tw * .3, by + tw * 1.05); g.lineTo(cx - tw * .3, by + tw * .45); g.arc(cx, by + tw * .45, tw * .3, Math.PI, 0); g.lineTo(cx + tw * .3, by + tw * 1.05); });
    g.save(); g.translate(cx, by + tw * .28); g.rotate(Math.sin(T.beat * Math.PI / 2) * .5);
    disc(g, '#b5761c', 0, tw * .56, tw * .06); flat(g, '#ffc84a', g => { g.moveTo(-tw * .24, tw * .52); g.quadraticCurveTo(-tw * .13, tw * .4, -tw * .12, tw * .16); g.quadraticCurveTo(0, 0, tw * .12, tw * .16); g.quadraticCurveTo(tw * .13, tw * .4, tw * .24, tw * .52); });
    g.restore();
    disc(g, '#fff', cx, by + tw * 1.55, tw * .29); g.strokeStyle = '#4d2a45'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, by + tw * 1.55, tw * .29, 0, 7); g.moveTo(cx, by + tw * 1.55); g.lineTo(cx, by + tw * 1.34); g.moveTo(cx, by + tw * 1.55); g.lineTo(cx + tw * .13, by + tw * 1.62); g.stroke();
    house(.2, .13, .17, '#d9637a', '#bb4a63', '#5d3c66'); house(.39, .085, .13, '#f5b25c', '#dd9440', '#8a3b4a'); house(.56, .1, .15, '#7fa8dd', '#6289c2', '#4b3a63'); house(.79, .13, .18, '#fff1dd', '#ebcdb6', '#b0483c');
    g.fillStyle = '#7a5668'; g.fillRect(0, y - H * .012, W, H * .06);
  },
];

function boards(g) {
  const { W, H, back, front } = T;
  g.fillStyle = fade(g, 0, back, 0, front, '#b8643b', '#eeaf74'); g.fillRect(0, back, W, front - back);
  g.strokeStyle = '#8f442866'; g.lineWidth = 1.5;
  g.beginPath();
  for (let i = -14; i <= 14; i++) { g.moveTo(W / 2 + i * W * .055, back); g.lineTo(W / 2 + i * W * .088, front); }
  g.stroke();
  g.fillStyle = fade(g, 0, back, 0, back + H * .035, '#5a201855', '#5a201800'); g.fillRect(0, back, W, H * .035);
}

function lip(g) { // stage edge with footlights
  const { W, H, front } = T;
  g.fillStyle = '#7d2220'; g.fillRect(0, front, W, H);
  g.fillStyle = '#ffd9a0'; g.fillRect(0, front, W, H * .008);
  const n = Math.max(5, W / 90 | 0), r = H * .02;
  for (let i = 0; i < n; i++) {
    const x = W * (i + .5) / n, on = .5 + .5 * Math.max(0, Math.cos((T.beat - i % 2) * Math.PI));
    const glow = g.createRadialGradient(x, front, 0, x, front, H * .13);
    glow.addColorStop(0, `rgba(255,236,170,${.35 + .2 * on})`); glow.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = glow; g.fillRect(x - H * .13, front - H * .13, H * .26, H * .13);
    flat(g, '#fff3c4', g => g.arc(x, front + H * .012, r, Math.PI, 0)); flat(g, '#d99a52', g => g.arc(x, front + H * .012, r * 1.15, 0, Math.PI));
  }
}

function curtain(g) {
  const { W, H, wing, frame, top, front, open } = T, hem = front + H * .012, half = lerp(W / 2 + 4, wing + frame, open), N = 9;
  const tie = H * .52, tied = clamp((open - .6) / .4);
  const width = y => half * (1 + tied * (y < tie ? .75 * ((tie - y) / tie) ** 1.6 - .3 * (1 - (tie - y) / tie) ** 3 : -.3 + .42 * ((y - tie) / (hem - tie)) ** .7));
  const ys = Array.from({ length: 12 }, (_, i) => hem * i / 11);
  for (const side of [0, 1]) {
    const X = (f, y) => side ? W - f * width(y) : f * width(y), wob = y => Math.sin(T.now * 1.1 + y * .01) * 1.5 * (y / H);
    const strip = (a, b, col) => shape(g, col, [...ys.map(y => [X(a, y) + wob(y), y]), ...[...ys].reverse().map(y => [X(b, y) + wob(y), y])]);
    strip(0, 1.02, C.deep);
    for (let i = 0; i < N; i++) { strip((i + .3) / N, (i + 1.02) / N, C.red); strip((i + .72) / N, (i + .92) / N, C.lit); }
    if (tied > .3) {
      const w = width(tie), x0 = side ? W - w - 5 : -2;
      g.fillStyle = C.cord; g.fillRect(x0, tie - H * .012, w + 7, H * .026); g.fillStyle = '#d99a52'; g.fillRect(x0, tie + H * .007, w + 7, H * .007);
      const tx = side ? W - w + 6 : w - 6;
      shape(g, C.cord, [[tx - 6, tie + H * .015], [tx + 6, tie + H * .015], [tx + 10, tie + H * .085], [tx - 10, tie + H * .085]]);
    }
  }
}

function valance(g) {
  const { W, H, top, frame } = T, n = Math.max(4, Math.round(W / 150)), w = W / n;
  g.fillStyle = fade(g, 0, top, 0, top + H * .1, '#33060f66', '#33060f00'); g.fillRect(0, top * .7, W, H * .14);
  for (let i = 0; i < n; i++) {
    const x = i * w, drop = top * 1.12;
    const swag = (d, f) => flat(g, f, g => { g.moveTo(x, 0); g.lineTo(x, top * .55); g.bezierCurveTo(x + w * .2, d, x + w * .8, d, x + w, top * .55); g.lineTo(x + w, 0); });
    swag(drop * 1.24, C.cord); swag(drop * 1.13, C.deep); swag(drop * 1.02, C.red); swag(drop * .78, C.lit); swag(drop * .68, C.red); swag(drop * .42, C.deep); swag(drop * .34, C.red);
    shape(g, C.deep, [[x - 9, 0], [x + 9, 0], [x + 14, top * .95], [x, top * 1.05], [x - 14, top * .95]]); shape(g, C.lit, [[x - 3, 0], [x + 4, 0], [x + 6, top * .97], [x, top * 1.02], [x - 4, top * .97]]);
  }
  g.fillStyle = C.pink; g.fillRect(0, 0, frame, H); g.fillRect(W - frame, 0, frame, H); g.fillRect(0, 0, W, frame);
  g.fillStyle = '#d9787c'; g.fillRect(frame - 2, frame, 2, H); g.fillRect(W - frame, frame, 2, H); g.fillRect(frame, frame - 2, W - frame * 2, 2);
  const gap = 32, bulb = (x, y, i) => disc(g, (i + Math.floor(T.beat)) % 2 ? '#fffbe6' : '#ffdf8c', x, y, frame * .24);
  const nx = Math.round(W / gap), ny = Math.round(H / gap);
  for (let i = 0; i <= nx; i++) bulb(lerp(frame / 2, W - frame / 2, i / nx), frame / 2, i);
  for (let i = 1; i <= ny; i++) { bulb(frame / 2, lerp(frame / 2, H, i / ny), i); bulb(W - frame / 2, lerp(frame / 2, H, i / ny), i + nx); }
}

function crowd(g) {
  const { W, H, clap, now } = T;
  for (const [row, col, rim, R, base] of [[0, '#5e1022', '#8f2338', H * .034, H * .985], [1, '#33060f', '#6b1528', H * .044, H * 1.03]]) {
    const n = Math.ceil(W / (R * 3.1));
    for (let i = 0; i <= n; i++) {
      const id = i * 7 + row * 3, x = (i + (row ? .5 : 0)) * R * 3.1, bob = Math.max(0, Math.sin((T.beat + (id % 4) * .12) * Math.PI)) * R * (.12 + .25 * T.heat) + clap * Math.abs(Math.sin(now * 9 + id)) * R * .4;
      const y = base - R * 1.6 - bob - (id % 3) * R * .15;
      if (clap > .05 && id % 3) for (const d of [-1, 1]) { const c = Math.abs(Math.sin(now * 13 + id * 2)), hx = x + d * R * (.15 + .5 * c), hy = y - R * 1.5; g.strokeStyle = col; g.lineWidth = R * .4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + d * R * 1.1, y + R * 1.2); g.lineTo(hx, hy); g.stroke(); disc(g, rim, hx, hy, R * .27, R * .36); }
      const person = (f, o) => {
        disc(g, f, x, y + o, R * .8, R); flat(g, f, g => { g.moveTo(x - R * 1.4, H + 9); g.quadraticCurveTo(x - R * 1.35, y + R * 1.1 + o, x, y + R * .95 + o); g.quadraticCurveTo(x + R * 1.35, y + R * 1.1 + o, x + R * 1.4, H + 9); });
        const k = id % 6;
        if (k === 0) disc(g, f, x, y - R * 1.15 + o, R * .42);
        if (k === 1) { g.fillStyle = f; g.fillRect(x - R * .62, y - R * 1.95 + o, R * 1.24, R * 1.3); g.fillRect(x - R * 1.05, y - R * .85 + o, R * 2.1, R * .22); }
        if (k === 2) for (const a of [-.8, -.4, 0, .4, .8]) disc(g, f, x + a * R, y - R * (.75 - Math.abs(a) * .5) + o, R * .42);
        if (k === 4) { disc(g, f, x - R * .85, y + o, R * .3, R * .75); disc(g, f, x + R * .85, y + o, R * .3, R * .75); }
        if (k === 5) flat(g, f, g => { g.moveTo(x, y - R * .8 + o); g.quadraticCurveTo(x + R * .2, y - R * 2.4 + o, x + R * 1.2, y - R * 2.2 + o); g.quadraticCurveTo(x + R * .9, y - R * 1.3 + o, x + R * .3, y - R * .7 + o); });
      };
      person(rim, 0); person(col, R * .1);
    }
  }
}

const sway = (s, vn) => (T.calm ? 0 : Math.sin(T.beat * Math.PI / 2 + s.ph) * s.k * s.a.box.h * .05) * vn * vn + s.lean * vn;

function drawSinger(g, s) {
  const { a, k, sprite: sp } = s, { box } = a, t = T.now, leg = 24 * k + 5;
  const sy = clamp(1 + s.amp * .07 + s.sq, .45, 1.6), sx = 1 - (sy - 1) * .75;
  const at = (u, v) => { const vn = (box.y1 - v) / box.h; return [(u - (box.x0 + box.x1) / 2) * k * sx + sway(s, vn), -leg - (box.y1 - v) * k * sy]; };
  g.save();
  g.translate(s.x, s.y);
  g.fillStyle = '#4a141455';
  const sh = clamp(1 - s.z / (T.H * .7), .3, 1);
  g.beginPath(); g.ellipse(0, 0, box.w * k * .42 * sh, Math.max(4, 8 * k + 4) * sh, 0, 0, 7); g.fill();
  g.translate(0, -s.z);

  const ink = INKS[a.ink].ink, walk = Math.abs(s.vx) > 5 || s.z > 4;
  g.lineCap = 'round';
  a.feet.forEach((f, i) => {
    const [x, y] = at(f.x, Math.min(f.y, box.y1)), kick = walk ? Math.sin(t * (s.z > 4 ? 22 : 13) + i * Math.PI) : 0;
    const fx = x + kick * 11 * k, fy = -Math.max(0, kick) * 9 * k, d = i ? 1 : -1;
    for (const [c, w] of [['#fffaf0', 6 * k + 5], [ink, 5 * k + 1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(fx, fy - 3); g.lineTo(fx + d * (9 * k + 2), fy - 3); g.stroke(); }
  });

  const img = sp.frames[T.calm ? 0 : (t * 7 + s.seed | 0) % 3], m = sp.m, full = box.h + m * 2, rows = Math.ceil(full * k / 5);
  for (let i = 0; i < rows; i++) {
    const v0 = box.y0 - m + full * i / rows, v1 = box.y0 - m + full * (i + 1) / rows, [x, y] = at(box.x0 - m, v0), y2 = at(0, v1)[1];
    const sY = img.height * i / rows;
    g.drawImage(img, 0, sY, img.width, Math.min(img.height - sY, img.height / rows + 1), x, y, img.width / sp.scale * k * sx, y2 - y + 1);
  }

  const [fx, fy] = at(a.face.x, a.face.y), L = T.look;
  let look = [Math.sin(t * .7 + s.ph) * .5, -.2];
  if (L) { const dx = L[0] - s.x - fx, dy = L[1] - (s.y - s.z + fy), d = Math.hypot(dx, dy) || 1, q = Math.min(1, d / 60); look = [dx / d * q, dy / d * q]; }
  g.translate(fx, fy);
  g.rotate(s.lean * .003);
  drawFace(g, Math.max(6.5, a.face.r * k * 1.08), { eyes: s.eyes, look, open: s.amp, vowel: s.vowel, blink: (t + s.ph) % 4.3 < .13 && !s.shock, shock: s.shock > 0 });
  g.restore();
}

function spotlight(g) {
  const { W, H, frame } = T, s = T.lead;
  if (!s || !T.cast.includes(s)) return;
  T.spot = lerp(T.spot ?? s.x, s.x, .06);
  const r = Math.max(46, s.a.box.w * s.k * .62), from = W * .5 + (T.spot - W / 2) * .3;
  g.fillStyle = fade(g, 0, 0, 0, s.y, 'rgba(255,246,205,.34)', 'rgba(255,246,205,.13)');
  g.beginPath(); g.moveTo(from - 14, 0); g.lineTo(from + 14, 0); g.lineTo(T.spot + r, s.y); g.ellipse(T.spot, s.y, r, r * .2, 0, 0, Math.PI); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,246,205,.4)'; g.beginPath(); g.ellipse(T.spot, s.y, r, r * .2, 0, 0, 7); g.fill();
}

function tomato(g, x, y, r) { disc(g, '#a50f22', x, y, r); disc(g, '#ee3340', x - r * .1, y - r * .12, r * .85); disc(g, '#ff9da6', x - r * .4, y - r * .45, r * .2, r * .14); shape(g, '#2f8f4b', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => [x + Math.cos(i * .628) * r * (i % 2 ? .2 : .65), y - r * .75 + Math.sin(i * .628) * r * (i % 2 ? .1 : .3)])); }

function drawMarks(g) { // splats on the scenery
  for (const m of T.marks) {
    const f = clamp((m.until - T.now) / 1.5);
    g.globalAlpha = f;
    for (const [dx, dy, r] of m.dots) disc(g, '#c81a2c', m.x + dx, m.y + dy + (Math.abs(dx) < 12 ? (8 - m.until + T.now) * 5 : 0), r);
    disc(g, '#ee3340', m.x, m.y, 13, 11); disc(g, '#ffd98a', m.x - 4, m.y + 1, 2); disc(g, '#ffd98a', m.x + 5, m.y - 3, 2);
    g.globalAlpha = 1;
  }
  T.marks = T.marks.filter(m => m.until > T.now);
}

function drawBits(g, dt) {
  for (const b of T.bits) {
    b.age += dt;
    const u = b.age / b.life;
    if (b.kind === 'tomato') {
      const x = lerp(b.x0, b.x, u), y = lerp(b.y0, b.y, u) - Math.sin(u * Math.PI) * T.H * .3;
      tomato(g, x, y, lerp(T.H * .055, T.H * .024, u));
      if (u >= 1) b.land();
    } else if (b.kind === 'rose') {
      const e = Math.min(1, u * 2.2), x = lerp(b.x0, b.x, e), y = lerp(b.y0, b.y, e) - Math.sin(e * Math.PI) * T.H * .35;
      g.save(); g.translate(x, y); g.rotate(b.spin + (e < 1 ? e * 9 : 9)); g.globalAlpha = clamp((1 - u) * 5);
      const r = T.H * .015; g.strokeStyle = '#1f7d45'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r * 3.4); g.moveTo(0, r * 2); g.lineTo(r, r * 1.4); g.stroke();
      disc(g, '#a50f22', 0, 0, r); disc(g, '#ee3340', -r * .1, -r * .15, r * .7); disc(g, '#ff9da6', 0, -r * .1, r * .3); g.restore(); g.globalAlpha = 1;
    } else { // a little note floating out of a mouth
      const x = b.x + Math.sin(b.age * 3 + b.spin) * 9 + b.dx * u, y = b.y - u * T.H * .17, r = b.r;
      g.globalAlpha = clamp((1 - u) * 2);
      for (const [c, w] of [['#fffaf0', 5], [b.ink, 2]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); g.ellipse(x, y, r, r * .75, -.4, 0, 7); g.moveTo(x + r * .9, y - r * .2); g.lineTo(x + r * .9, y - r * 3.1); g.quadraticCurveTo(x + r * 1.2, y - r * 2.2, x + r * 2.1, y - r * 2); g.stroke(); g.beginPath(); g.ellipse(x, y, r, r * .75, -.4, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
  }
  T.bits = T.bits.filter(b => b.age < b.life);
}

function paint(dt) {
  const { g, W, H, dpr } = T;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  T.open += clamp(T.openTo - T.open, -dt * 1.7, dt * 1.1);
  const eased = T.open; T.open = eased * eased * (3 - 2 * eased);
  SCENES[T.act](g, T.calm ? 0 : T.now, W, H, T.back);
  drawMarks(g);
  boards(g);
  spotlight(g);
  const row = [...T.cast].sort((a, b) => a.y - b.y);
  row.filter(s => s !== T.held).forEach(s => drawSinger(g, s));
  lip(g);
  curtain(g);
  valance(g);
  T.open = eased;
  if (T.held) drawSinger(g, T.held);
  crowd(g);
  drawBits(g, dt);
}
