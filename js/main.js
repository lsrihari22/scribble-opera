// The stage manager: paper, buttons, conductor, dragging, saving.
{
  const $ = id => document.getElementById(id), KEY = 'scribble-opera';
  const FULL = 8;
  let hall = null, muted = false, shapeNow = null;
  const pad = { cv: $('pad'), strokes: [], ink: 0, eyes: 0, drawing: null, pen: null, face: null, a: null, hum: 0, grab: false };
  const band = { piece: PIECES[0], bar: 0, next: 0, resting: false };

  T.cv = $('stage');
  T.g = T.cv.getContext('2d');
  T.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  T.now = 0;

  // One clock for sound and picture. Before the first click there is no sound, so use the page's own.
  const live = () => hall && hall.ctx.state === 'running';
  const clock = () => hall?.started ? hall.ctx.currentTime : performance.now() / 1000;

  // ---- The company ----
  function makeSinger({ strokes, name, eyes = 'two', x = null, face = null, depth = null }) {
    const a = analyse(strokes);
    depth ??= clamp(1.1 - a.size + rnd(-.15, .15)); // big ones at the back
    if (face) Object.assign(a.face, face);
    return { strokes, a, name: name || stageName(a), eyes, x, depth, reg: a.reg, rasp: a.rasp, bounce: a.bounce,
      seed: Math.random() * 1000 | 0, ph: Math.random() * 6, notes: [], amp: 0, vowel: 'oh', z: 0, vz: 0, vx: 0, sq: 0, sqv: 0, lean: 0, shock: 0, voice: null, last: null };
  }

  function openSpot(s) { // the widest gap on stage, favouring the middle
    const edge = Math.min(T.W * .4, T.wing * 1.25 + T.frame + s.a.box.w * s.k * .45), lo = edge, hi = T.W - edge, taken = T.cast.filter(s => !s.leaving).map(s => s.home);
    let best = -1, spot = T.W / 2;
    for (let i = 0; i <= 24; i++) {
      const x = lerp(lo, hi, i / 24), gap = Math.min(T.W * .3, ...taken.map(h => Math.abs(h - x))), score = gap - Math.abs(x - T.W / 2) * .12;
      if (score > best) best = score, spot = x;
    }
    return spot;
  }

  function addVoice(s) {
    if (hall && !s.voice) s.voice = new Voice(hall, { reg: s.reg, rasp: s.rasp, pan: clamp((s.home / T.W - .5) * 1.3, -.8, .8) });
  }

  function enter(s, from = null) {
    dress(s);
    s.home = s.x ?? openSpot(s);
    s.x = from ?? s.home;
    T.cast.push(s);
    addVoice(s);
    const here = T.cast.filter(o => !o.leaving);
    const full = here.length > FULL;
    if (full) dismiss(here[0], `The stage holds eight, so ${here[0].name} takes a bow.`);
    company();
    return full;
  }

  let lastOut = null;
  function dismiss(s, why = `${s.name} has left the opera.`) {
    if (s.leaving) return;
    s.leaving = true;
    s.notes = [];
    s.home = s.x < T.W / 2 ? -T.W * .25 : T.W * 1.25;
    s.voice?.leave();
    s.voice = null;
    lastOut = s;
    say(why, true);
    company();
  }

  function company() {
    const here = T.cast.filter(s => !s.leaving), squeeze = here.length > 5 ? .82 : 1;
    if (squeeze !== T.squeeze) { T.squeeze = squeeze; T.cast.forEach(dress); }
    $('count').textContent = here.length ? `(${here.length} of ${FULL})` : '(nobody yet)';
    $('cast').replaceChildren(...here.map(s => {
      const li = document.createElement('li'), who = document.createElement('button'), off = document.createElement('button');
      who.className = 'who';
      who.style.setProperty('--c', INKS[s.a.ink].ink);
      who.textContent = s.name;
      who.title = `${REG[s.reg].name}. Click for a solo note`;
      who.onclick = () => { begin(); poke(s); };
      off.className = 'off';
      off.textContent = '×';
      off.setAttribute('aria-label', `Send ${s.name} home`);
      off.onclick = () => dismiss(s);
      li.append(who, off);
      return li;
    }));
    save();
  }

  let hush;
  function say(text, undo = false) {
    $('notice').hidden = false;
    $('notice').firstElementChild.textContent = text;
    $('undoExit').hidden = !undo;
    clearTimeout(hush);
    hush = setTimeout(() => $('notice').hidden = true, undo ? 6000 : 3800);
  }
  $('undoExit').onclick = () => {
    const s = lastOut;
    $('notice').hidden = true;
    if (!s) return;
    T.cast = T.cast.filter(o => o !== s);
    lastOut = null;
    enter(makeSinger({ ...s, x: null, face: s.a.face }), s.x < T.W / 2 ? -40 : T.W + 40);
  };

  // ---- Saving: everything stays in this browser ----
  const state = () => ({ act: T.act, pad: pad.strokes, cast: T.cast.filter(s => !s.leaving).map(s => ({ strokes: s.strokes, name: s.name, eyes: s.eyes, depth: s.depth, face: s.a.face, at: s.home / T.W })) });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state())); } catch {} }

  // ---- Music ----
  let cues = [];
  function runCues() {
    const now = clock(), due = cues.filter(c => c.t <= now);
    cues = cues.filter(c => c.t > now);
    due.forEach(c => c.f());
  }

  function conduct() {
    const now = clock();
    if (band.resting || (hall?.started && !live())) return;
    if (band.next < now - .5) band.next = now + .1;
    while (band.next < now + .16) {
      const bar = band.piece.bar(band.bar), beat = 60 / bar.bpm, cast = T.cast.filter(s => !s.leaving && s !== T.held && s.ready);
      const { lead, out } = arrange(band.piece, bar, cast);
      T.lead = lead ?? null;
      T.heatTo = bar.heat ?? .25;
      band.at = band.next;
      band.beat = beat;
      for (const n of out) perform(n.s, { ...n, t: band.next + n.at * beat, dur: n.dur * beat });
      band.next += 4 * beat;
      band.bar++;
    }
  }

  function perform(s, n) {
    s.notes.push(n);
    if (live()) s.voice?.sing(n);
  }

  function cutOff(s) {
    s.notes = [];
    s.voice?.hush();
  }

  function restart(delay = .15) {
    T.cast.forEach(cutOff);
    band.bar = 0;
    band.next = clock() + delay;
    band.resting = false;
  }

  function choose(i, first = false) {
    band.piece = PIECES[i];
    [...$('songs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    clearTimeout(band.timer);
    if (first) { T.act = i; return; }
    T.cast.forEach(cutOff);
    band.resting = true;
    T.openTo = 0;
    band.timer = setTimeout(() => { T.act = i; T.marks = []; T.openTo = 1; restart(.55); save(); }, 720);
  }

  async function finale() {
    if (band.ending) return;
    await begin();
    if (band.ending) return;
    const cast = T.cast.filter(s => !s.leaving && s !== T.held);
    if (!cast.length) return say('Nobody is on stage. Draw someone first.');
    band.ending = band.resting = true;
    clearTimeout(band.timer);
    T.openTo = 1;
    T.cast.forEach(cutOff);
    const order = [...cast].sort((a, b) => a.reg - b.reg), t = clock() + .12;
    band.piece.end.forEach((pcs, step) => order.forEach((s, i) => {
      const want = REG[s.reg].mid + (step ? 3 : 0) + (i % 3 - 1) * 2, last = i === order.length - 1;
      const midi = i ? near(last ? [pcs[0]] : [pcs[(i + 1) % 3]], want) : near([pcs[0]], REG[s.reg].mid);
      perform(s, { t: t + step * 1.25 + (step ? i * .06 : 0), dur: step ? 3.6 : 1.15, midi, vel: step ? .95 : .7, vowel: step ? 'ah' : 'oh' });
    }));
    T.heatTo = 1;
    const later = (s, f) => cues.push({ t: t - .12 + s, f }); // on the music's clock, so picture and sound stay together
    later(4.7, () => {
      T.clapTo = 1;
      if (live()) hall.applause(hall.ctx.currentTime, 5);
      say(one(['Bravo! Bravissimo!', 'Not a dry eye in the house.', 'The critics are weeping.', 'Encore! Encore!', 'Five stars, says somebody’s mum.']));
      for (let i = 0; i < 16; i++) later(4.9 + i * .16, () => { const x = rnd(T.wing * 1.5, T.W - T.wing * 1.5); T.bits.push({ kind: 'rose', age: 0, life: 3.4, spin: rnd(0, 6), x0: rnd(0, T.W), y0: T.H, x, y: rnd(T.back + T.H * .06, T.front - 8) }); });
      cast.forEach((s, i) => later(5.1 + i * .12, () => { s.sqv = -3.4; }));
    });
    later(7.6, () => T.openTo = 0);
    later(9, () => { T.openTo = 1; T.clapTo = 0; T.heatTo = .25; band.ending = false; restart(.6); });
  }

  function begin() { // browsers only allow sound after a click
    $('start').hidden = true;
    if (hall) { if (hall.ctx.state !== 'running') hall.ctx.resume(); return hall.ready; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return Promise.resolve();
    hall = new Hall(new Ctx());
    if (muted) hall.master.gain.value = 0;
    T.cast.filter(s => !s.leaving).forEach(addVoice);
    return hall.ready = hall.ctx.resume().then(() => { hall.started = true; restart(.2); });
  }

  // ---- Mischief ----
  function poke(s) {
    if (s.leaving) return;
    cutOff(s);
    const t = clock() + .01, midi = near(band.piece.end[1], REG[s.reg].mid + 7 + (Math.random() * 5 | 0));
    perform(s, { t, dur: .42, midi, vel: .95, vowel: s.rasp > .5 ? 'eh' : 'oh', pluck: false, from: -9 });
    s.vz = T.H * .62;
    s.z = Math.max(s.z, 1);
    s.shock = .35;
  }

  function throwTomato(x, y) {
    T.bits.push({ kind: 'tomato', age: 0, life: .55, x0: clamp(x + rnd(-.3, .3) * T.W, 20, T.W - 20), y0: T.H * .95, x, y, land() {
      if (this.done) return;
      this.done = true;
      if (live()) { hall.noise(clock(), .16, 900, .5, .8); hall.noise(clock() + .02, .22, 260, .6, 1); }
      if (y < T.back) T.marks.push({ x, y, until: T.now + 8, dots: Array.from({ length: 11 }, () => { const a = rnd(0, 6.28), d = rnd(8, 30); return [Math.cos(a) * d, Math.sin(a) * d * .8, rnd(2, 9)]; }) });
      T.cast.filter(s => !s.leaving && Math.hypot(s.x - x, s.y - s.a.box.h * s.k / 2 - y) < s.a.box.w * s.k * .5 + T.H * .1).forEach(s => {
        cutOff(s);
        s.shock = 1.1;
        s.sqv = -4;
        perform(s, { t: clock() + .03, dur: .3, midi: REG[s.reg].mid + 14, vel: .8, vowel: 'ee', from: 5 });
      });
    } });
  }

  const pointAt = e => { const r = T.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function who(x, y) {
    return [...T.cast].filter(s => !s.leaving).sort((a, b) => b.y - a.y).find(s => {
      const { box } = s.a, leg = 24 * s.k + 5, w = Math.max(26, box.w * s.k / 2 + 8), foot = s.y - s.z;
      return Math.abs(x - s.x) < w && y < foot + 8 && y > foot - leg - box.h * s.k - 12;
    });
  }

  let press = null;
  T.cv.addEventListener('pointerdown', e => {
    begin();
    const [x, y] = pointAt(e), s = who(x, y);
    T.look = [x, y];
    if (!s) { if (y > T.top && y < T.front) throwTomato(x, y); return; }
    press = { s, x, y, dx: s.x - x, dz: s.y - s.z - y, moved: false };
    try { T.cv.setPointerCapture(e.pointerId); } catch {}
  });
  T.cv.addEventListener('pointermove', e => {
    const [x, y] = pointAt(e);
    T.look = [x, y];
    if (!press) { T.cv.style.cursor = who(x, y) ? 'grab' : 'pointer'; return; }
    const { s } = press;
    if (!press.moved && Math.hypot(x - press.x, y - press.y) > 7) {
      press.moved = true;
      cutOff(s);
      T.held = s;
      T.cv.style.cursor = 'grabbing';
    }
    if (!press.moved) return;
    const nx = clamp(x + press.dx, 0, T.W);
    s.lean = lerp(s.lean, clamp((s.x - nx) * 4, -60, 60), .3);
    s.x = nx;
    s.z = clamp(s.y - (y + press.dz), 0, T.H * .75);
    if (live()) s.voice?.scream(REG[s.reg].mid + 4 + s.z / T.H * 32);
  });
  const release = () => {
    if (!press) return;
    const { s, moved } = press;
    press = null;
    T.cv.style.cursor = 'pointer';
    if (!moved) return poke(s);
    T.held = null;
    s.voice?.hush();
    s.vz = 0;
    s.dropped = s.z;
    if (s.x < T.wing * .9 || s.x > T.W - T.wing * .9) return dismiss(s);
    s.home = s.x;
    s.voice?.out.pan.setTargetAtTime(clamp((s.home / T.W - .5) * 1.3, -.8, .8), hall.ctx.currentTime, .1);
    save();
  };
  T.cv.addEventListener('pointerup', release);
  T.cv.addEventListener('pointercancel', release);
  T.cv.addEventListener('pointerleave', () => { if (!press) T.look = null; });

  // ---- One frame ----
  function live_(s, dt) {
    const now = clock();
    s.notes = s.notes.filter(n => n.t + n.dur > now - .2);
    const n = s.notes.findLast(n => n.t <= now);
    let want = 0;
    if (s === T.held) { want = 1; s.vowel = 'ah'; s.shock = .2; }
    else if (n && now < n.t + n.dur) {
      want = clamp(n.vel * 1.15, .35, 1);
      s.vowel = n.vowel;
      if (!n.seen) {
        n.seen = true;
        if (n.dur > .3 && Math.random() < .5 && s.x > T.wing) T.bits.push({ kind: 'note', age: 0, life: 1.7, spin: rnd(0, 6), dx: rnd(-30, 30), r: clamp(T.H * .008, 4, 7), ink: INKS[s.a.ink].ink, x: s.x, y: s.y - s.z - 24 * s.k - (s.a.box.y1 - s.a.face.y + s.a.face.r) * s.k });
      }
    }
    s.amp = lerp(s.amp, want, 1 - Math.exp(-dt * (want > s.amp ? 26 : 14)));
    s.shock = Math.max(0, s.shock - dt);

    if (s !== T.held) {
      if (s.z > 0 || s.vz) { // falling
        s.vz -= T.H * 3.4 * dt;
        s.z += s.vz * dt;
        if (s.z <= 0) {
          const hit = Math.min(1, -s.vz / T.H);
          s.z = s.vz = 0;
          s.sqv = -9 * hit;
          if (s.dropped > T.H * .08 && live()) {
            hall.noise(now, .16, 170, .9 * hit, 1);
            if (!s.leaving) perform(s, { t: now + .03, dur: .3, midi: REG[s.reg].mid + 2, vel: .8, vowel: 'oo', from: 7 });
          }
          s.dropped = 0;
        }
      }
      const gap = s.home - s.x, speed = T.W * (s.leaving ? .42 : .34);
      s.vx = s.z > 0 ? 0 : Math.abs(gap) < 2 ? 0 : Math.sign(gap) * Math.min(speed, Math.abs(gap) * 6);
      s.x += s.vx * dt;
      s.ready = Math.abs(gap) < T.W * .12;
      s.lean = lerp(s.lean, clamp(s.vx * .05, -14, 14), 1 - Math.exp(-dt * 9));
    }
    s.sqv += (-170 * s.sq - 13 * s.sqv) * dt;
    s.sq += s.sqv * dt;
  }

  let then = performance.now();
  function frame(ms) {
    const dt = Math.min(.05, (ms - then) / 1000);
    then = ms;
    T.now += dt;
    conduct();
    runCues();
    if (band.beat && !band.resting) T.beat = band.bar * 4 - 4 + (clock() - band.at) / band.beat;
    T.heat = lerp(T.heat, T.heatTo ?? .25, dt * 2);
    T.clap = lerp(T.clap, T.clapTo ?? 0, dt * 3);
    T.cast.forEach(s => live_(s, dt));
    T.cast = T.cast.filter(s => !(s.leaving && (s.x < -T.W * .2 || s.x > T.W * 1.2)));
    paint(dt);
    drawPad(ms / 1000);
    requestAnimationFrame(frame);
  }

  // ---- The paper ----
  function fitPad() {
    const r = pad.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    pad.cv.width = Math.max(1, r.width * d);
    pad.cv.height = Math.max(1, r.height * d);
    pad.scale = Math.min(r.width / PAD.w, r.height / PAD.h);
    pad.ox = (r.width - PAD.w * pad.scale) / 2;
    pad.oy = (r.height - PAD.h * pad.scale) / 2;
    pad.d = d;
  }

  function drawPad(t) {
    const g = pad.cv.getContext('2d'), all = pad.drawing ? [...pad.strokes, pad.drawing] : pad.strokes;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pad.cv.width, pad.cv.height);
    g.setTransform(pad.d * pad.scale, 0, 0, pad.d * pad.scale, pad.d * pad.ox, pad.d * pad.oy);
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 7;
    all.forEach(s => { g.strokeStyle = INKS[s.ink].ink; trace(g, s.pts, T.calm ? null : 1 + (t * 5 | 0) % 3); });
    if (!pad.a) return;
    const f = pad.a.face, p = pad.pen, d = p ? Math.hypot(p[0] - f.x, p[1] - f.y) || 1 : 1;
    pad.hum = Math.max(0, pad.hum - .03);
    g.save();
    g.translate(f.x, f.y);
    drawFace(g, f.r, { eyes: EYES[pad.eyes], look: p ? [(p[0] - f.x) / d * Math.min(1, d / 40), (p[1] - f.y) / d * Math.min(1, d / 40)] : [0, 0], open: Math.min(1, pad.hum), vowel: pad.a.rasp > .5 ? 'eh' : 'oh', blink: t % 3.7 < .12 });
    g.restore();
  }

  function rethink({ hum = false, name = true } = {}) { // the drawing changed: new body, new voice
    const has = pad.strokes.length > 0;
    $('hint').hidden = has || !!pad.drawing;
    $('enter').disabled = $('clear').disabled = $('undo').disabled = !has;
    $('voice').classList.toggle('on', has);
    if (!has) { pad.a = pad.face = null; $('name').value = ''; pad.named = false; save(); return; }
    const a = pad.a = analyse(pad.strokes), kind = [a.reg < 2, a.rasp > .55, a.bounce > .75, a.bounce < .25].join();
    if (pad.face) Object.assign(a.face, pad.face);
    $('mSize').style.left = clamp((a.size - .15) / .8, .04, .96) * 100 + '%';
    $('mRasp').style.left = clamp(a.rasp, .04, .96) * 100 + '%';
    $('mWide').style.left = clamp(a.bounce, .04, .96) * 100 + '%';
    if (name && !pad.named && (kind !== shapeNow || !$('name').value)) $('name').value = stageName(a);
    shapeNow = kind;
    if (hum) {
      pad.hum = 1.4;
      if (live()) {
        const v = new Voice(hall, { reg: a.reg, rasp: a.rasp });
        v.sing({ midi: near(band.piece.end[1], REG[a.reg].mid + 3), t: clock() + .02, dur: .5, vel: .6, vowel: a.rasp > .5 ? 'eh' : 'oh' });
        setTimeout(() => v.leave(), 900);
      }
    }
    save();
  }

  const padAt = e => { const r = pad.cv.getBoundingClientRect(); return [clamp((e.clientX - r.left - pad.ox) / pad.scale, 4, PAD.w - 4), clamp((e.clientY - r.top - pad.oy) / pad.scale, 4, PAD.h - 4)].map(v => +v.toFixed(1)); };
  const onEye = p => pad.a && EYES[pad.eyes] !== 'none' && Math.hypot((p[0] - pad.a.face.x) / 2, p[1] - pad.a.face.y) < pad.a.face.r;
  pad.cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = padAt(e);
    pad.pen = p;
    try { pad.cv.setPointerCapture(e.pointerId); } catch {}
    if (onEye(p)) { pad.grab = [pad.a.face.x - p[0], pad.a.face.y - p[1]]; return; }
    pad.drawing = { ink: pad.ink, pts: [p] };
    $('hint').hidden = true;
  });
  pad.cv.addEventListener('pointermove', e => {
    const p = pad.pen = padAt(e);
    if (pad.grab) { pad.face = { x: p[0] + pad.grab[0], y: p[1] + pad.grab[1] }; Object.assign(pad.a.face, pad.face); return; }
    if (!pad.drawing) { pad.cv.style.cursor = onEye(p) ? 'grab' : 'crosshair'; return; }
    const more = e.getCoalescedEvents?.() ?? [];
    for (const q of (more.length ? more : [e]).map(padAt)) { const l = pad.drawing.pts.at(-1); if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2.5) pad.drawing.pts.push(q); }
  });
  const lift = () => {
    if (pad.grab) { pad.grab = false; save(); return; }
    if (!pad.drawing) return;
    pad.strokes.push(pad.drawing);
    pad.drawing = null;
    rethink({ hum: true });
  };
  pad.cv.addEventListener('pointerup', lift);
  pad.cv.addEventListener('pointercancel', lift);
  pad.cv.addEventListener('pointerleave', () => { if (!pad.drawing && !pad.grab) pad.pen = null; });

  // ---- Buttons ----
  $('inks').append(...INKS.map((c, i) => {
    const b = document.createElement('button');
    b.style.setProperty('--c', c.ink);
    b.setAttribute('aria-label', c.name);
    b.setAttribute('aria-pressed', i === 0);
    b.onclick = () => { pad.ink = i; [...$('inks').children].forEach((o, k) => o.setAttribute('aria-pressed', k === i)); };
    return b;
  }));
  $('songs').append(...PIECES.map((p, i) => {
    const b = document.createElement('button'), by = document.createElement('span');
    b.textContent = p.name;
    by.textContent = p.by;
    b.append(by);
    b.onclick = async () => { await begin(); if (!band.ending) choose(i); };
    return b;
  }));
  $('start').onclick = begin;
  $('finale').onclick = finale;
  $('mute').onclick = () => {
    muted = !muted;
    $('mute').textContent = muted ? 'Sound off' : 'Sound on';
    $('mute').setAttribute('aria-pressed', muted);
    if (!hall) return;
    hall.master.gain.setTargetAtTime(muted ? 0 : LOUD, hall.ctx.currentTime, .03);
  };
  $('eyes').onclick = () => { pad.eyes = (pad.eyes + 1) % EYES.length; $('eyes').title = `Eyes: ${EYES[pad.eyes]}`; };
  $('undo').onclick = () => { pad.strokes.pop(); rethink(); };
  $('clear').onclick = () => { pad.strokes = []; rethink(); };
  $('name').oninput = () => pad.named = !!$('name').value;
  $('random').onclick = () => {
    const kinds = Object.keys(HOUSE).filter(k => k !== pad.last);
    pad.last = one(kinds);
    pad.strokes = houseDoodle(pad.last);
    pad.face = null;
    pad.named = false;
    $('name').value = '';
    rethink({ hum: true });
  };
  $('enter').onclick = () => {
    if (!pad.strokes.length) return;
    begin();
    const s = makeSinger({ strokes: pad.strokes, name: $('name').value.trim(), eyes: EYES[pad.eyes], face: pad.face });
    const full = enter(s, innerWidth >= 900 ? T.W + 30 : -30);
    const feel = s.rasp > .55 ? 'raspy' : s.bounce > .75 ? 'bouncy' : s.rasp < .2 ? 'smooth' : 'slightly wobbly';
    if (!full) say(`Please welcome ${s.name}, ${feel} ${REG[s.reg].name.toLowerCase()}.`);
    pad.strokes = [];
    pad.eyes = 0;
    rethink();
    if (innerWidth < 900) $('house').scrollIntoView({ behavior: T.calm ? 'auto' : 'smooth', block: 'center' });
  };

  // ---- Curtain up ----
  function open(saved) {
    fitStage();
    fitPad();
    const company0 = saved?.cast?.length ? saved.cast.map(c => ({ ...c, x: c.at * T.W })) : [
      { strokes: houseDoodle('cactus', 262), name: 'Maestro Spikoletti', depth: .15, x: T.W * .29 },
      { strokes: houseDoodle('potato', 222), name: 'Don Pudgerini', depth: .75, x: T.W * .48 },
      { strokes: houseDoodle('ghost', 178), name: 'Contessa Wobbletti', depth: .3, x: T.W * .66 },
      { strokes: houseDoodle('star', 104), name: 'Little Pricklia', depth: .95, x: T.W * .755 },
    ];
    choose(clamp(saved?.act | 0, 0, PIECES.length - 1), true);
    company0.forEach(c => { try { enter(makeSinger(c)); } catch {} });
    pad.strokes = saved?.pad ?? [];
    rethink();
    band.next = clock() + .3;
    new ResizeObserver(() => { fitStage(); T.cast.forEach(s => { if (!s.leaving) s.home = clamp(s.home, 0, T.W); }); }).observe($('house'));
    new ResizeObserver(fitPad).observe($('sheet'));
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    if (!hall) return;
    if (document.hidden) hall.ctx.suspend();
    else hall.ctx.resume();
  });
  const hot = window.claude?.hot;
  hot?.snapshot?.(state);
  const boot = kept => {
    let saved = kept?.cast ? kept : null;
    if (!saved) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
    open(saved);
  };
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
