// The voices. Each singer is a small formant synth: a buzzy "vocal cord" wave
// pushed through four resonances that make it sound like oo, oh, ah, eh or ee.

const VOWELS = {
  //    [frequency, level, bandwidth] for each resonance
  oo: [[330, 1, 90], [820, .38, 100], [2300, .07, 140], [3200, .03, 180]],
  oh: [[480, 1, 95], [880, .55, 100], [2500, .1, 150], [3300, .05, 190]],
  ah: [[740, 1, 110], [1180, .65, 110], [2650, .24, 160], [3500, .12, 200]],
  eh: [[540, 1, 95], [1780, .45, 120], [2550, .28, 160], [3500, .12, 200]],
  ee: [[310, 1, 85], [2200, .42, 130], [2950, .34, 170], [3600, .15, 200]],
};

// Bass, tenor, alto, soprano, tiny soprano
const REG = [
  { name: 'Bass', mid: 45, throat: .84, level: 1.25 },
  { name: 'Tenor', mid: 54, throat: .95, level: 1 },
  { name: 'Alto', mid: 62, throat: 1.05, level: .85 },
  { name: 'Soprano', mid: 70, throat: 1.18, level: .62 },
  { name: 'Tiny soprano', mid: 79, throat: 1.5, level: .55 },
];

const hz = m => 440 * 2 ** ((m - 69) / 12);

const LOUD = .66; // leaves headroom for a full stage

class Hall {
  constructor(ctx) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = LOUD;
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14;
    squash.ratio.value = 5;
    squash.attack.value = .004;
    squash.release.value = .2;
    this.master.connect(squash).connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.connect(this.master);
    this.wet = ctx.createGain();
    this.wet.gain.value = .5;
    const echo = ctx.createConvolver();
    echo.buffer = this.room(2.3);
    this.wet.connect(echo).connect(this.master);
  }

  room(seconds) {
    const { sampleRate: sr } = this.ctx, n = sr * seconds | 0;
    const buf = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        soft += ((Math.random() * 2 - 1) - soft) * (.6 - .45 * u); // the tail gets darker
        d[i] = soft * (1 - u) ** 3.2 * Math.min(1, i / (sr * .012));
      }
    }
    return buf;
  }

  // A burst of short noises: used for claps, splats and thuds.
  noise(t, dur, freq, vel, q = 1) {
    const { ctx } = this;
    if (!this.hiss) {
      this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.hiss;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .5), t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    src.connect(f).connect(g);
    g.connect(this.dry);
    g.connect(this.wet);
    src.start(t, Math.random() * .7);
    src.stop(t + dur + .02);
  }

  applause(t, seconds = 4) {
    const { ctx } = this, sr = ctx.sampleRate, n = sr * seconds | 0;
    const buf = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let k = 0; k < 190 * seconds; k++) {
        const at = Math.random() * seconds, loud = Math.min(1, at * 2.5) * (1 - at / seconds) ** .7;
        const s = at * sr | 0, len = sr * .011 | 0, tone = 1100 + Math.random() * 900, a = loud * (.12 + Math.random() * .22);
        for (let i = 0; i < len && s + i < n; i++)
          d[s + i] += a * Math.exp(-i / (len * .22)) * (Math.random() * 1.2 - .6 + .5 * Math.sin(6.283 * tone * i / sr));
      }
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.value = .55;
    src.connect(g);
    g.connect(this.dry);
    g.connect(this.wet);
    src.start(t);
  }
}

class Voice {
  constructor(hall, { reg = 2, rasp = 0, pan = 0 }) {
    const ctx = this.ctx = hall.ctx;
    this.reg = REG[reg];
    this.rasp = rasp;

    // Smooth voices lose their overtones quickly; raspy ones keep them.
    const N = 48, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) im[n] = n ** -(1.45 - .75 * rasp) * (rasp > .5 && n % 2 ? 1.25 : 1);
    const wave = ctx.createPeriodicWave(re, im);

    this.mix = ctx.createGain();
    this.oscs = [-5, 5].map(cents => {
      const o = ctx.createOscillator();
      o.setPeriodicWave(wave);
      o.detune.value = cents;
      o.connect(this.mix);
      o.start();
      return o;
    });
    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = 5 + Math.random();
    this.vib = ctx.createGain();
    this.vib.gain.value = 0;
    this.lfo.connect(this.vib);
    this.oscs.forEach(o => this.vib.connect(o.detune));
    this.lfo.start();

    this.env = ctx.createGain();
    this.env.gain.value = 0;
    this.res = VOWELS.oh.map(() => {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass';
      this.mix.connect(f).connect(g).connect(this.env);
      return { f, g };
    });
    const chest = ctx.createBiquadFilter(), cg = ctx.createGain();
    chest.type = 'lowpass';
    chest.frequency.value = 420;
    cg.gain.value = .16;
    this.mix.connect(chest).connect(cg).connect(this.env);

    this.out = ctx.createStereoPanner();
    this.out.pan.value = pan;
    this.env.connect(this.out);
    this.out.connect(hall.dry);
    this.out.connect(hall.wet);
    this.shape('oh', hz(this.reg.mid), ctx.currentTime, .001);
  }

  shape(vowel, f0, t, glide = .04) {
    VOWELS[vowel].forEach(([f, lvl, bw], i) => {
      // Like a real soprano, open the lowest resonance up to the note being sung.
      const F = i ? f * this.reg.throat : Math.max(f * this.reg.throat, f0 * 1.03);
      this.res[i].f.frequency.setTargetAtTime(F, t, glide);
      this.res[i].f.Q.setTargetAtTime(F / bw * .8, t, glide);
      this.res[i].g.gain.setTargetAtTime(lvl * (i > 1 ? 1 + this.rasp * 1.4 : 1), t, glide);
    });
  }

  sing({ midi, t, dur, vel = .7, vowel = 'ah', pluck = false, from = 0 }) {
    const f = hz(midi), level = vel * this.reg.level * .5 * (1 + .75 * this.rasp); // raspy voices carry less, so lift them
    this.oscs.forEach(o => {
      if (from) o.frequency.setValueAtTime(hz(midi + from), t);
      o.frequency.setTargetAtTime(f, t, from ? .07 : pluck ? .008 : .028);
    });
    if (pluck) this.res[0].f.frequency.setValueAtTime(200, t); // lips closed: "b"
    this.shape(vowel, f, pluck ? t + .012 : t, pluck ? .022 : .05);
    this.vib.gain.setTargetAtTime(0, t, .02);
    if (dur > .55) this.vib.gain.setTargetAtTime(26, t + .28, .18);
    this.env.gain.setTargetAtTime(level, t, pluck ? .009 : .045);
    if (dur > 1.2) this.env.gain.setTargetAtTime(level * 1.2, t + .3, dur * .3);
    this.env.gain.setTargetAtTime(0, t + Math.max(.05, dur - .07), pluck ? .035 : .055);
  }

  hush(t = this.ctx.currentTime) {
    const all = [this.env.gain, this.vib.gain, ...this.oscs.map(o => o.frequency),
      ...this.res.flatMap(r => [r.f.frequency, r.f.Q, r.g.gain])];
    all.forEach(p => p.cancelScheduledValues(t));
    this.env.gain.setTargetAtTime(0, t, .025);
  }

  scream(midi) {
    const t = this.ctx.currentTime, f = hz(midi);
    this.oscs.forEach(o => o.frequency.setTargetAtTime(f, t, .035));
    this.shape('ah', f, t);
    this.vib.gain.setTargetAtTime(55, t, .05);
    this.env.gain.setTargetAtTime(this.reg.level * .4, t, .03);
  }

  leave() {
    this.hush();
    setTimeout(() => {
      [...this.oscs, this.lfo].forEach(o => o.stop());
      this.out.disconnect();
    }, 400);
  }
}
