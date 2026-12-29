// The programme. A piece gives one bar at a time (chords + tune); arrange()
// then hands out parts so that any mix of singers makes a proper choir.

const roll = seed => () => { // small seeded random
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const one = (list, r = Math.random) => list[r() * list.length | 0];

// Turns [[midi, beats], …] into [{at, dur, midi}, …]
const line = notes => { let at = 0; return notes.map(([midi, dur]) => { const n = { at, dur, midi }; at += dur; return n; }); };

const CH = { // chords as pitch classes, root first
  D: [2, 6, 9], A: [9, 1, 4], Bm: [11, 2, 6], E7: [4, 8, 2],
  F: [5, 9, 0], C: [0, 4, 7], Dm: [2, 5, 9], Bb: [10, 2, 5], Gm: [7, 10, 2], Am: [9, 0, 4],
};

const odeA = [[[66, 1], [66, 1], [67, 1], [69, 1]], [[69, 1], [67, 1], [66, 1], [64, 1]], [[62, 1], [62, 1], [64, 1], [66, 1]]];
const ode = [
  ...odeA, [[66, 1.5], [64, .5], [64, 2]],
  ...odeA, [[64, 1.5], [62, .5], [62, 2]],
  [[64, 1], [64, 1], [66, 1], [62, 1]], [[64, 1], [66, .5], [67, .5], [66, 1], [62, 1]],
  [[64, 1], [66, .5], [67, .5], [66, 1], [64, 1]], [[62, 1], [64, 1], [57, 2]],
  ...odeA, [[64, 1.5], [62, .5], [62, 2]],
];
const odeCh = ['D', 'A', 'D', 'D A', 'D', 'A', 'D', 'A D', 'A D', 'A D', 'A Bm', 'E7 A', 'D', 'A', 'D', 'A D'];

const king = (() => {
  const h = .5;
  const a = [[59, h], [61, h], [62, h], [64, h], [66, h], [62, h], [66, 1]];
  const home = [a, [[65, h], [61, h], [65, 1], [64, h], [60, h], [64, 1]],
    [...a.slice(0, 6), [66, h], [71, h]], [[69, h], [66, h], [62, h], [66, h], [69, 2]]];
  const b = [[66, h], [68, h], [70, h], [71, h], [73, h], [70, h], [73, 1]];
  const away = [b, [[74, h], [70, h], [74, 1], [73, h], [70, h], [73, 1]], b, [[74, h], [70, h], [74, 1], [73, 2]]];
  const hc = [[[11, 2, 6]], [[1, 5, 8], [0, 4, 7]], [[11, 2, 6]], [[2, 6, 9]]];
  const ac = [[[6, 10, 1]], [[2, 6, 10], [6, 10, 1]], [[6, 10, 1]], [[2, 6, 10], [6, 10, 1]]];
  return { tune: [...home, ...away, ...home], ch: [...hc, ...ac, ...hc] };
})();

const jacques = [
  [[65, 1], [67, 1], [69, 1], [65, 1]], [[65, 1], [67, 1], [69, 1], [65, 1]],
  [[69, 1], [70, 1], [72, 2]], [[69, 1], [70, 1], [72, 2]],
  [[72, .5], [74, .5], [72, .5], [70, .5], [69, 1], [65, 1]], [[72, .5], [74, .5], [72, .5], [70, .5], [69, 1], [65, 1]],
  [[65, 1], [60, 1], [65, 2]], [[65, 1], [60, 1], [65, 2]],
];

const spread = list => list.map((pcs, i) => ({ at: i * 4 / list.length, dur: 4 / list.length, pcs }));

const PIECES = [
  {
    id: 'sea', name: 'Make it up', by: 'A new tune every time', mid: 70,
    end: [CH.C, CH.F],
    bar(i) {
      const verse = i >> 3, b = i & 7, r = roll(verse * 977 + (this.seed ||= Math.random() * 1e6 | 0));
      const prog = one([['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm C', 'F'], ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb C', 'F'],
        ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm C', 'F'], ['F', 'Am', 'Bb', 'C', 'Dm', 'Am', 'Bb C', 'F']], r);
      // Two motifs in an A A B A shape, so it sounds like a song and not like noodling.
      const beats = [[1, 1, 2], [1.5, .5, 1, 1], [.5, .5, 1, 2], [1, .5, .5, 2], [2, 1, 1]];
      const motif = () => { const d = one(beats, r); return d.map(x => [x, (r() * 5 | 0) - 2]); };
      const A = motif(), B = motif(), start = 4 + (r() * 4 | 0);
      const shape = b % 4 === 3 ? [[b === 7 ? 4 : 3, 0]] : b >> 1 === 2 ? B : A;
      const scale = [60, 62, 65, 67, 69, 72, 74, 77, 79], chords = prog[b].split(' ').map(c => CH[c]);
      let at = 0, k = start + (b % 4);
      const tune = shape.map(([dur, step], j) => {
        k = Math.max(1, Math.min(8, j ? k + (step || 1) : k));
        let midi = scale[k];
        const pcs = chords[at >= 2 && chords[1] ? 1 : 0];
        if (at % 2 === 0) midi = [0, -1, 1, -2, 2, -3, 3].map(d => midi + d).find(m => pcs.includes(m % 12));
        const n = { at, dur, midi };
        at += dur;
        return n;
      });
      return { bpm: 92, chords: spread(chords), tune };
    },
  },
  {
    id: 'meadow', name: 'Ode to Joy', by: 'Beethoven', mid: 65, end: [CH.A, CH.D],
    bar: i => ({ bpm: 126, chords: spread(odeCh[i % 16].split(' ').map(c => CH[c])), tune: line(ode[i % 16]) }),
  },
  {
    id: 'mountain', name: 'Mountain King', by: 'Grieg, and it speeds up', mid: 65, end: [[6, 10, 1], [11, 2, 6]],
    bar(i) {
      const lap = i % 36;
      return { bpm: 104 * 2.2 ** (lap / 35), chords: spread(king.ch[lap % 12]), tune: line(king.tune[lap % 12]), chug: true, heat: lap / 35 };
    },
  },
  {
    id: 'town', name: 'Frère Jacques', by: 'Everyone starts late', mid: 67, end: [CH.C, CH.F],
    bar: i => ({ bpm: 132, chords: spread([CH.F]), round: k => i < k * 2 ? [] : line(jacques[(i - k * 2) % 8]) }),
  },
];

const near = (pcs, target) => { // closest note to target that belongs to pcs
  for (let d = 0; d < 12; d++) for (const m of [target - d, target + d]) if (pcs.includes((m % 12 + 12) % 12)) return m;
};

const lyric = (s, i) => (s.rasp > .5 ? ['eh', 'ah', 'ee', 'eh', 'oh'] : ['oo', 'ah', 'oh', 'oo', 'oh'])[(i * 3 + s.seed) % 5];

// Who sings what in this bar. Returns [{s, at, dur, midi, vel, vowel, pluck}], in beats.
function arrange(piece, bar, cast) {
  const out = [], order = [...cast].sort((a, b) => b.reg - a.reg || a.seed - b.seed);
  const octave = s => 12 * Math.round((REG[s.reg].mid + 2 - piece.mid) / 12);
  const tune = (s, vel, notes = bar.tune) => notes.forEach((n, i) => out.push({
    s, at: n.at, dur: n.dur * (s.bounce > .6 ? .6 : .96), midi: n.midi + octave(s), vel, vowel: lyric(s, i + Math.round(n.midi)), pluck: s.bounce > .6 }));

  if (bar.round) {
    cast.forEach((s, i) => tune(s, .72, bar.round(i % 4)));
    return { lead: cast[0], out };
  }
  const lead = order[0], bass = order.length > 1 ? order.at(-1) : null, inner = order.slice(1, -1);
  if (lead) tune(lead, .85);

  if (bar.chug) { // Mountain King: stomping bass, "ha!" on the off-beats
    const loud = .5 + .4 * bar.heat;
    if (bass) bar.chords.forEach(c => { for (let b = c.at; b < c.at + c.dur; b++) out.push({
      s: bass, at: b, dur: .45, midi: near([c.pcs[b % 2 ? 2 : 0]], REG[bass.reg].mid), vel: loud + .15, vowel: 'oh', pluck: true }); });
    inner.forEach((s, i) => i % 2 ? tune(s, .5) : bar.chords.forEach(c => { for (let b = c.at; b < c.at + c.dur; b++) out.push({
      s, at: b + .5, dur: .3, midi: near(c.pcs, REG[s.reg].mid + i * 2), vel: loud, vowel: 'ah', pluck: true }); }));
    return { lead, out };
  }

  bar.chords.forEach(c => {
    if (bass) {
      const root = near([c.pcs[0]], REG[bass.reg].mid), fifth = near([c.pcs[2]], root + 5);
      if (bass.bounce > .5) for (let b = 0; b < c.dur; b++) out.push({ s: bass, at: c.at + b, dur: .7, midi: b % 2 ? fifth : root, vel: .72, vowel: 'oh', pluck: true });
      else out.push({ s: bass, at: c.at, dur: c.dur * .97, midi: root, vel: .7, vowel: lyric(bass, c.at) });
    }
    const taken = new Set();
    inner.forEach((s, i) => {
      if (i === 0 && inner.length > 2) return; // sings the duet below instead
      const free = c.pcs.filter(p => !taken.has(p)), want = s.last ?? REG[s.reg].mid;
      const midi = near(free.length ? free : c.pcs, Math.round(want * .7 + REG[s.reg].mid * .3));
      taken.add(midi % 12);
      s.last = midi;
      if (s.bounce > .6) for (let b = .5; b < c.dur; b++) out.push({ s, at: c.at + b, dur: .4, midi, vel: .55, vowel: 'ah', pluck: true });
      else out.push({ s, at: c.at, dur: c.dur * .97, midi, vel: .5, vowel: lyric(s, c.at + 1) });
    });
  });
  if (inner.length > 2) { // a second voice shadows the tune from below
    const s = inner[0], up = octave(lead);
    bar.tune.forEach((n, i) => {
      const c = bar.chords.findLast(c => c.at <= n.at), top = n.midi + up - 3;
      let m = top;
      while (!c.pcs.includes(m % 12)) m--;
      out.push({ s, at: n.at, dur: n.dur * .95, midi: m + 12 * Math.round((REG[s.reg].mid - m) / 12), vel: .55, vowel: lyric(s, i) });
    });
  }
  return { lead, out };
}
