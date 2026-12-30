/**
 * Synthesizes every sound in Wonder Island from scratch: no samples, no
 * downloads, no licences. Run with `pnpm generate:sounds` (needs ffmpeg to
 * compress the result to small MP3 files in public/audio). With names after it,
 * `node scripts/generate-sounds.mjs step land`, it makes only those and leaves
 * every other file as it is. Sounds that were not changed come out the same,
 * byte for byte.
 *
 * All sounds are deliberately soft and round: this is a game for small ears.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SR = 44100;
const TAU = Math.PI * 2;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "audio");

// ---------------------------------------------------------------------------
// Tiny synth
// ---------------------------------------------------------------------------

const buffer = (seconds) => new Float32Array(Math.ceil(seconds * SR));

/** Deterministic noise so the generated files never change between runs. */
function makeNoise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

const WAVES = {
  sine: (p) => Math.sin(p),
  triangle: (p) => (2 / Math.PI) * Math.asin(Math.sin(p)),
  // Band-limited-ish saw built from a few harmonics: bright but never harsh.
  saw: (p) => Math.sin(p) + Math.sin(2 * p) / 2 + Math.sin(3 * p) / 3 + Math.sin(4 * p) / 4 + Math.sin(5 * p) / 5,
};

/**
 * Adds a tone to a buffer.
 * freq: number or (t) => Hz. partials: [[multiple, gain], ...].
 * decay: exponential time constant in seconds (0 = sustained).
 * wrap: write past the end back to the start (for seamless loops).
 */
function tone(buf, opts) {
  const {
    at = 0,
    dur,
    freq,
    gain = 0.5,
    attack = 0.004,
    release = 0.03,
    decay = 0,
    wave = "sine",
    partials = [[1, 1]],
    vibrato = null,
    tremolo = null,
    wrap = false,
  } = opts;
  const fn = WAVES[wave];
  const start = Math.floor(at * SR);
  const count = Math.floor(dur * SR);
  const phases = partials.map(() => 0);
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    let f = typeof freq === "function" ? freq(t) : freq;
    if (vibrato) f *= 1 + vibrato.depth * Math.sin(TAU * vibrato.rate * t);
    let sample = 0;
    for (let p = 0; p < partials.length; p++) {
      phases[p] += (TAU * f * partials[p][0]) / SR;
      sample += fn(phases[p]) * partials[p][1];
    }
    let env = Math.min(1, t / attack) * Math.min(1, (dur - t) / release);
    if (decay > 0) env *= Math.exp(-t / decay);
    if (tremolo) env *= 1 - tremolo.depth * (0.5 + 0.5 * Math.sin(TAU * tremolo.rate * t));
    let index = start + i;
    if (wrap) index %= buf.length;
    else if (index >= buf.length) break;
    buf[index] += sample * env * gain;
  }
}

/** Adds filtered noise: lowpass and highpass are one-pole cutoffs in Hz. */
function noise(buf, opts) {
  const { at = 0, dur, gain = 0.3, attack = 0.003, decay = 0.05, lowpass = 4000, highpass = 0, seed = 1 } = opts;
  const rand = makeNoise(seed);
  const start = Math.floor(at * SR);
  const count = Math.floor(dur * SR);
  let lp = 0;
  let hp = 0;
  for (let i = 0; i < count && start + i < buf.length; i++) {
    const t = i / SR;
    const cutoff = typeof lowpass === "function" ? lowpass(t) : lowpass;
    const a = 1 - Math.exp((-TAU * cutoff) / SR);
    lp += (rand() - lp) * a;
    let sample = lp;
    if (highpass > 0) {
      hp += (lp - hp) * (1 - Math.exp((-TAU * highpass) / SR));
      sample = lp - hp;
    }
    const env = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (dur - t) / 0.01);
    buf[start + i] += sample * env * gain;
  }
}

/** Feedback echo. With wrap, the tail folds back onto the start. */
function echo(buf, delay, feedback, wrap = false) {
  const d = Math.floor(delay * SR);
  const passes = wrap ? 2 : 1;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < buf.length; i++) {
      const from = i - d;
      if (from >= 0) buf[i] += buf[from] * feedback;
      else if (wrap && pass === 1) buf[i] += buf[from + buf.length] * feedback * feedback;
    }
  }
}

function normalize(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < buf.length; i++) buf[i] = (buf[i] / max) * peak;
  return buf;
}

/** Short fades so nothing ever clicks. */
function fadeEdges(buf, seconds = 0.004) {
  const n = Math.min(Math.floor(seconds * SR), Math.floor(buf.length / 2));
  for (let i = 0; i < n; i++) {
    buf[i] *= i / n;
    buf[buf.length - 1 - i] *= i / n;
  }
  return buf;
}

const note = (semitonesFromA4) => 440 * 2 ** (semitonesFromA4 / 12);
const N = {
  F2: note(-28), G2: note(-26), A2: note(-24), C3: note(-21),
  C4: note(-9), D4: note(-7), E4: note(-5), F4: note(-4), G4: note(-2), A4: note(0), B4: note(2),
  C5: note(3), D5: note(5), E5: note(7), F5: note(8), G5: note(10), A5: note(12), B5: note(14),
  C6: note(15), D6: note(17), E6: note(19), G6: note(22), A6: note(24), B6: note(26), C7: note(27), E7: note(31),
};

/** Glassy music-box / bell voice. */
const BELL = [[1, 1], [2, 0.32], [3, 0.1], [4.2, 0.06]];
/** Soft wooden marimba voice. */
const MARIMBA = [[1, 1], [4, 0.18], [9.2, 0.04]];
/**
 * The upper overtones of a deep voice, between 500 and 1500 Hz. A phone's
 * little speaker plays nothing below that, but an ear that hears these still
 * hears the deep note they belong to.
 */
const SMALL = [[5, 0.25], [7, 0.16], [9, 0.08]];

function bell(buf, at, freq, gain = 0.4, decay = 0.28, wrap = false) {
  tone(buf, { at, dur: decay * 5, freq, gain, decay, partials: BELL, attack: 0.002, release: 0.05, wrap });
}

/** A hoof put down on soft ground: a hollow little knock, and the turf under it. */
function clop(buf, at, freq, gain, seed) {
  tone(buf, { at, dur: 0.12, freq: (t) => freq - freq * 0.9 * t, gain, attack: 0.005, decay: 0.026, partials: [[1, 1], [2.7, 0.2]] });
  noise(buf, { at, dur: 0.07, gain: gain * 0.45, attack: 0.005, decay: 0.02, lowpass: 700, highpass: 70, seed });
}

/** A soft tap between 900 and 1600 Hz: what is left of a dull thud on a phone's little speaker, which plays nothing much lower. */
function softTap(buf, at, gain, seed) {
  const tap = buffer(0.06);
  noise(tap, { dur: 0.05, attack: 0.004, decay: 0.016, gain: 1, lowpass: 1600, highpass: 900, seed });
  normalize(tap, gain);
  const start = Math.floor(at * SR);
  for (let i = 0; i < tap.length && start + i < buf.length; i++) buf[start + i] += tap[i];
}

// ---------------------------------------------------------------------------
// Sound effects
// ---------------------------------------------------------------------------

const sounds = {
  /** Sparkly rising chime: a star was collected. */
  star() {
    const b = buffer(1.1);
    [N.E6, N.G6, N.B6, N.E7].forEach((f, i) => bell(b, i * 0.065, f, 0.34, 0.2));
    bell(b, 0.26, N.B6 * 2, 0.12, 0.25);
    echo(b, 0.11, 0.28);
    return normalize(b, 0.8);
  },

  /** Soft upward "boing": Milo jumps. */
  jump() {
    const b = buffer(0.24);
    tone(b, { dur: 0.22, freq: (t) => 300 + 520 * (t / 0.22) ** 0.7, gain: 0.5, decay: 0.12, partials: [[1, 1], [2, 0.2]] });
    return normalize(b, 0.55);
  },

  /** Gentle thud: Milo lands. */
  land() {
    const b = buffer(0.2);
    tone(b, { dur: 0.18, freq: (t) => 150 - 380 * t, gain: 0.7, decay: 0.05 });
    noise(b, { dur: 0.08, gain: 0.25, decay: 0.02, lowpass: 700, seed: 3 });
    softTap(b, 0, 0.42, 6);
    return normalize(b, 0.5);
  },

  /** Tiny soft pat: a footstep on grass. */
  step() {
    const b = buffer(0.09);
    noise(b, { dur: 0.08, gain: 0.5, decay: 0.018, lowpass: 1100, highpass: 150, seed: 5 });
    tone(b, { dur: 0.06, freq: (t) => 210 - 900 * t, gain: 0.3, decay: 0.02 });
    softTap(b, 0, 0.14, 7);
    return normalize(b, 0.35);
  },

  /** Watery plip: a footstep in the river. */
  splash() {
    const b = buffer(0.34);
    noise(b, { dur: 0.3, gain: 0.5, decay: 0.07, lowpass: (t) => 5200 - 9000 * t, highpass: 500, seed: 7 });
    tone(b, { at: 0.02, dur: 0.1, freq: (t) => 520 + 2600 * t, gain: 0.25, decay: 0.04 });
    tone(b, { at: 0.1, dur: 0.09, freq: (t) => 700 + 3000 * t, gain: 0.16, decay: 0.035 });
    return normalize(b, 0.5);
  },

  /** Round little pop: a button was tapped. */
  tap() {
    const b = buffer(0.12);
    tone(b, { dur: 0.1, freq: (t) => 520 + 3600 * t, gain: 0.6, decay: 0.03 });
    return normalize(b, 0.5);
  },

  /** Quick two-note blip: something was picked up. */
  pick() {
    const b = buffer(0.2);
    tone(b, { dur: 0.08, freq: N.E5, gain: 0.5, decay: 0.05, partials: MARIMBA });
    tone(b, { at: 0.06, dur: 0.12, freq: N.A5, gain: 0.5, decay: 0.07, partials: MARIMBA });
    return normalize(b, 0.5);
  },

  /** Happy ding-ding: a correct match. */
  correct() {
    const b = buffer(0.9);
    bell(b, 0, N.C6, 0.4, 0.2);
    bell(b, 0.11, N.E6, 0.4, 0.22);
    bell(b, 0.22, N.G6, 0.36, 0.3);
    echo(b, 0.13, 0.2);
    return normalize(b, 0.75);
  },

  /** Soft wooden "boop-boop": not a buzzer, just "have another go". */
  tryagain() {
    const b = buffer(0.5);
    tone(b, { dur: 0.2, freq: N.G4, gain: 0.5, decay: 0.09, partials: MARIMBA });
    tone(b, { at: 0.16, dur: 0.26, freq: N.E4, gain: 0.5, decay: 0.11, partials: MARIMBA });
    return normalize(b, 0.5);
  },

  /** Little fanfare: a round, a mission or a badge was won. */
  win() {
    const b = buffer(2.2);
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(b, i * 0.11, f, 0.36, 0.22));
    for (const f of [N.C6, N.E6, N.G6]) bell(b, 0.5, f, 0.3, 0.5);
    bell(b, 0.62, N.C7, 0.18, 0.5);
    echo(b, 0.17, 0.3);
    return normalize(b, 0.8);
  },

  /** Rising run with a sparkle on top: level up. */
  levelup() {
    const b = buffer(2.2);
    [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6, N.G6].forEach((f, i) => bell(b, i * 0.06, f, 0.3, 0.18));
    for (const f of [N.C6, N.E6, N.G6, N.C7]) bell(b, 0.6, f, 0.26, 0.55);
    echo(b, 0.15, 0.32);
    return normalize(b, 0.8);
  },

  /** Two tiny chirps: a duckling peeps. */
  peep() {
    const b = buffer(0.36);
    const chirp = (at, base) =>
      tone(b, {
        at,
        dur: 0.1,
        freq: (t) => base + 900 * Math.sin((t / 0.1) * Math.PI),
        gain: 0.5,
        attack: 0.008,
        release: 0.03,
        partials: [[1, 1], [2, 0.25]],
      });
    chirp(0, 2300);
    chirp(0.16, 2600);
    return normalize(b, 0.5);
  },

  /** Friendly double quack: Dottie says hello. */
  quack() {
    const b = buffer(0.62);
    const quack = (at, base, dur) =>
      tone(b, {
        at,
        dur,
        freq: (t) => base * (1 - 0.22 * (t / dur)),
        gain: 0.5,
        attack: 0.012,
        release: 0.05,
        wave: "saw",
        // Emphasise the upper partials for that nasal duck sound.
        partials: [[1, 0.5], [2, 0.8], [3, 1], [4, 0.6], [5, 0.3]],
        tremolo: { rate: 38, depth: 0.35 },
      });
    quack(0, 330, 0.2);
    quack(0.27, 300, 0.26);
    return normalize(b, 0.5);
  },

  /** Soft "hoo-hoo": Olive says hello. */
  hoot() {
    const b = buffer(1.0);
    const hoo = (at, dur, f) =>
      tone(b, {
        at,
        dur,
        freq: (t) => f * (1 - 0.06 * (t / dur)),
        gain: 0.5,
        attack: 0.05,
        release: 0.1,
        partials: [[1, 1], [2, 0.12], [3, 0.04]],
        vibrato: { rate: 5.5, depth: 0.012 },
      });
    hoo(0, 0.26, 392);
    hoo(0.38, 0.5, 349);
    noise(b, { dur: 0.9, gain: 0.02, attack: 0.05, decay: 0.6, lowpass: 900, seed: 11 });
    return normalize(b, 0.55);
  },

  /** Warm low "hm-hmm": Bruno says hello. */
  bear() {
    const b = buffer(0.9);
    const hum = (at, dur, f) =>
      tone(b, {
        at,
        dur,
        freq: (t) => f * (1 + 0.05 * Math.sin((t / dur) * Math.PI)),
        gain: 0.5,
        attack: 0.04,
        release: 0.1,
        wave: "triangle",
        partials: [[1, 1], [2, 0.4], [3, 0.2], ...SMALL],
        vibrato: { rate: 6, depth: 0.015 },
      });
    hum(0, 0.24, 147);
    hum(0.32, 0.46, 131);
    return normalize(b, 0.6);
  },

  /** Two bright little toots: Penny the penguin says hello. */
  honk() {
    const b = buffer(0.5);
    const toot = (at, base, dur) =>
      tone(b, {
        at,
        dur,
        freq: (t) => base * (1 + 0.1 * Math.sin((t / dur) * Math.PI)),
        gain: 0.5,
        attack: 0.015,
        release: 0.04,
        wave: "triangle",
        partials: [[1, 1], [2, 0.55], [3, 0.4], [4, 0.15]],
        vibrato: { rate: 26, depth: 0.03 },
      });
    toot(0, 520, 0.14);
    toot(0.2, 590, 0.2);
    return normalize(b, 0.5);
  },

  /** Quick, cheerful "yip-yip": Finn the fox says hello. */
  yip() {
    const b = buffer(0.42);
    const yip = (at, from, to) =>
      tone(b, {
        at,
        dur: 0.11,
        freq: (t) => from + (to - from) * (t / 0.11) ** 0.6,
        gain: 0.5,
        attack: 0.006,
        release: 0.04,
        partials: [[1, 1], [2, 0.38], [3, 0.14]],
      });
    yip(0, 620, 1080);
    yip(0.17, 700, 1240);
    return normalize(b, 0.5);
  },

  /** Deep, rolling "hrum-hrumm": Wally the walrus says hello. */
  grunt() {
    const b = buffer(1.0);
    const hrum = (at, dur, f) =>
      tone(b, {
        at,
        dur,
        freq: (t) => f * (1 - 0.08 * (t / dur)),
        gain: 0.5,
        attack: 0.03,
        release: 0.12,
        wave: "triangle",
        partials: [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2], [6, 0.5], [9, 0.35], [12, 0.2]],
        tremolo: { rate: 21, depth: 0.45 },
      });
    hrum(0, 0.26, 104);
    hrum(0.34, 0.52, 92);
    noise(b, { dur: 0.9, gain: 0.03, attack: 0.04, decay: 0.5, lowpass: 600, seed: 17 });
    return normalize(b, 0.6);
  },

  /** Springy boing: the bouncy mushroom. */
  bounce() {
    const b = buffer(0.55);
    tone(b, {
      dur: 0.5,
      freq: (t) => 170 + 420 * (1 - Math.exp(-t * 9)) + 60 * Math.sin(TAU * 13 * t) * Math.exp(-t * 6),
      gain: 0.6,
      decay: 0.18,
      partials: [[1, 1], [2, 0.3], [3, 0.1]],
    });
    return normalize(b, 0.6);
  },

  /** Bubbly whoosh: a friendly bubble carries Milo back to dry land. */
  bubble() {
    const b = buffer(0.7);
    for (let i = 0; i < 7; i++) {
      tone(b, { at: i * 0.07, dur: 0.09, freq: (t) => 420 + i * 130 + 2400 * t, gain: 0.3, decay: 0.035 });
    }
    noise(b, { dur: 0.6, gain: 0.08, attack: 0.1, decay: 0.3, lowpass: 2500, highpass: 400, seed: 13 });
    return normalize(b, 0.5);
  },

  /** Soft squeaky crunch: a footstep in fresh snow. */
  crunch() {
    const b = buffer(0.13);
    noise(b, { dur: 0.07, gain: 0.5, decay: 0.02, lowpass: 3200, highpass: 700, seed: 19 });
    noise(b, { at: 0.035, dur: 0.08, gain: 0.34, decay: 0.022, lowpass: 2100, highpass: 500, seed: 23 });
    tone(b, { dur: 0.06, freq: (t) => 170 - 700 * t, gain: 0.16, decay: 0.02 });
    return normalize(b, 0.35);
  },

  /** A long breath of wind with a sparkle at the end: the balloon flies to another world. */
  whoosh() {
    const b = buffer(1.9);
    noise(b, {
      dur: 1.6,
      gain: 0.5,
      attack: 0.45,
      decay: 0.55,
      lowpass: (t) => 500 + 2600 * Math.sin(Math.min(1, t / 1.3) * Math.PI),
      highpass: 250,
      seed: 29,
    });
    // The burner's soft rising hum.
    tone(b, { dur: 1.3, freq: (t) => 170 + 190 * t, gain: 0.1, attack: 0.3, release: 0.5, partials: [[1, 1], [2, 0.3]] });
    [N.C6, N.E6, N.G6].forEach((f, i) => bell(b, 1.0 + i * 0.09, f, 0.16, 0.22));
    echo(b, 0.14, 0.22);
    return normalize(b, 0.6);
  },

  /** Soft, dry "shff": a footstep in warm sand. */
  sand() {
    const b = buffer(0.14);
    noise(b, { dur: 0.12, gain: 0.5, attack: 0.012, decay: 0.032, lowpass: 2600, highpass: 900, seed: 31 });
    noise(b, { at: 0.03, dur: 0.1, gain: 0.22, attack: 0.01, decay: 0.03, lowpass: 5200, highpass: 2200, seed: 37 });
    return normalize(b, 0.32);
  },

  /** Slow, kind "mm-hmm?": Tilly the turtle says hello. */
  hum() {
    const b = buffer(1.05);
    const mm = (at, dur, from, to) =>
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur) ** 1.4,
        gain: 0.5,
        attack: 0.07,
        release: 0.14,
        partials: [[1, 1], [2, 0.22], [3, 0.07]],
        vibrato: { rate: 4.5, depth: 0.01 },
      });
    mm(0, 0.3, 233, 226);
    mm(0.4, 0.55, 247, 311);
    noise(b, { dur: 0.95, gain: 0.015, attack: 0.06, decay: 0.6, lowpass: 700, seed: 41 });
    return normalize(b, 0.55);
  },

  /** "Clack-clack, clack!": Coral the crab says hello with her claws. */
  click() {
    const b = buffer(0.5);
    const clack = (at, pitch, gain) => {
      tone(b, { at, dur: 0.05, freq: (t) => pitch * (1 - 2.2 * t), gain, attack: 0.001, decay: 0.012, partials: [[1, 1], [2.7, 0.4]] });
      noise(b, { at, dur: 0.03, gain: gain * 0.5, attack: 0.001, decay: 0.006, lowpass: 6000, highpass: 1800, seed: 43 + Math.round(at * 100) });
    };
    clack(0, 1500, 0.5);
    clack(0.1, 1750, 0.42);
    clack(0.27, 2050, 0.55);
    return normalize(b, 0.5);
  },

  /** Cheeky "oo-oo-ah!": Mango the monkey says hello. */
  ook() {
    const b = buffer(0.62);
    const oo = (at, dur, from, to, bright) =>
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur) ** 0.7,
        gain: 0.5,
        attack: 0.012,
        release: 0.05,
        partials: bright ? [[1, 1], [2, 0.7], [3, 0.45], [4, 0.15]] : [[1, 1], [2, 0.3], [3, 0.08]],
      });
    oo(0, 0.12, 430, 640, false);
    oo(0.16, 0.12, 470, 700, false);
    oo(0.33, 0.2, 760, 620, true);
    return normalize(b, 0.5);
  },

  /** Dry, crackly "krsh": a footstep in fallen leaves. */
  rustle() {
    const b = buffer(0.17);
    noise(b, { dur: 0.06, gain: 0.5, attack: 0.002, decay: 0.014, lowpass: 6500, highpass: 1800, seed: 59 });
    noise(b, { at: 0.032, dur: 0.07, gain: 0.36, attack: 0.003, decay: 0.02, lowpass: 4200, highpass: 1200, seed: 61 });
    noise(b, { at: 0.078, dur: 0.07, gain: 0.2, attack: 0.004, decay: 0.022, lowpass: 7500, highpass: 2600, seed: 67 });
    tone(b, { dur: 0.05, freq: (t) => 190 - 800 * t, gain: 0.1, decay: 0.018 });
    return normalize(b, 0.33);
  },

  /** "Snff-snff" and a tiny happy squeak: Hattie the hedgehog says hello. */
  snuffle() {
    const b = buffer(0.62);
    const sniff = (at, dur, seed) =>
      noise(b, {
        at,
        dur,
        gain: 0.5,
        attack: dur * 0.45,
        decay: dur * 0.5,
        lowpass: (t) => 1400 + 2600 * (t / dur),
        highpass: 700,
        seed,
      });
    sniff(0, 0.14, 71);
    sniff(0.19, 0.14, 73);
    tone(b, {
      at: 0.38,
      dur: 0.16,
      freq: (t) => 1250 + 500 * Math.sin((t / 0.16) * Math.PI),
      gain: 0.3,
      attack: 0.02,
      release: 0.06,
      partials: [[1, 1], [2, 0.2]],
    });
    return normalize(b, 0.5);
  },

  /** Quick "chk-chk-chk, chk-chk": Sadie the squirrel says hello. */
  chitter() {
    const b = buffer(0.5);
    const chk = (at, pitch, gain) => {
      tone(b, { at, dur: 0.04, freq: (t) => pitch * (1 - 3 * t), gain, attack: 0.002, decay: 0.014, partials: [[1, 1], [2, 0.5], [3, 0.2]] });
      noise(b, { at, dur: 0.025, gain: gain * 0.35, attack: 0.001, decay: 0.007, lowpass: 7000, highpass: 2500, seed: 79 + Math.round(at * 1000) });
    };
    [0, 0.065, 0.125, 0.19, 0.3, 0.355].forEach((at, i) => chk(at, 1900 + (i % 3) * 260, i === 4 ? 0.55 : 0.45));
    return normalize(b, 0.5);
  },

  /** Soft, purring "churr-churrr": Rosie the raccoon says hello. */
  churr() {
    const b = buffer(0.8);
    const purr = (at, dur, from, to) =>
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur),
        gain: 0.5,
        attack: 0.03,
        release: 0.08,
        wave: "triangle",
        partials: [[1, 1], [2, 0.45], [3, 0.25]],
        tremolo: { rate: 31, depth: 0.7 },
      });
    purr(0, 0.24, 400, 470);
    purr(0.32, 0.4, 430, 540);
    return normalize(b, 0.5);
  },

  /** A soft "too-toot!" like a toy trumpet: Tessa the triceratops says hello. */
  toot() {
    const b = buffer(0.62);
    const horn = (at, dur, freq) =>
      tone(b, {
        at,
        dur,
        freq: (t) => freq * (1 - 0.06 * Math.exp(-t / 0.03)),
        gain: 0.5,
        attack: 0.02,
        release: 0.07,
        wave: "triangle",
        partials: [[1, 1], [2, 0.42], [3, 0.2], [4, 0.08]],
        vibrato: { rate: 6, depth: 0.006 },
      });
    horn(0, 0.17, N.G4);
    horn(0.21, 0.36, N.C5);
    return normalize(b, 0.5);
  },

  /** A gentle, purring "brrrm?" that goes up at the end: Stella the stegosaurus says hello. */
  coo() {
    const b = buffer(0.72);
    tone(b, {
      dur: 0.66,
      freq: (t) => 235 + 30 * (t / 0.66) + 95 * Math.max(0, (t - 0.4) / 0.26) ** 2,
      gain: 0.5,
      attack: 0.06,
      release: 0.14,
      partials: [[1, 1], [2, 0.3], [3, 0.1]],
      tremolo: { rate: 13, depth: 0.45 },
    });
    return normalize(b, 0.5);
  },

  /** A small, happy "rraow!": more of a kitten than a monster. Rory the rex says hello. */
  rawr() {
    const b = buffer(0.6);
    tone(b, {
      dur: 0.54,
      freq: (t) => 330 + 250 * Math.sin(Math.min(1, t / 0.4) * Math.PI * 0.82),
      gain: 0.5,
      attack: 0.04,
      release: 0.16,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.26]],
      tremolo: { rate: 24, depth: 0.5 },
    });
    return normalize(b, 0.5);
  },

  /** A long, low, friendly "hoooom" from high above: Benny the brontosaurus says hello. */
  low() {
    const b = buffer(0.95);
    tone(b, {
      dur: 0.9,
      freq: (t) => 168 - 26 * (t / 0.9) + 14 * Math.exp(-t / 0.08),
      gain: 0.5,
      attack: 0.09,
      release: 0.3,
      partials: [[1, 1], [2, 0.55], [3, 0.3], [4, 0.1], ...SMALL],
      vibrato: { rate: 4.5, depth: 0.012 },
    });
    return normalize(b, 0.5);
  },

  /** "Tok-tok" with the club on her tail, and a pleased little squeak: Annie the ankylosaurus says hello. */
  knock() {
    const b = buffer(0.66);
    const tok = (at, freq) => {
      tone(b, { at, dur: 0.16, freq, gain: 0.55, decay: 0.035, attack: 0.001, partials: MARIMBA });
      noise(b, { at, dur: 0.02, gain: 0.2, attack: 0.001, decay: 0.006, lowpass: 3000, highpass: 600, seed: 97 + Math.round(at * 100) });
    };
    tok(0, 430);
    tok(0.15, 540);
    tone(b, {
      at: 0.36,
      dur: 0.22,
      freq: (t) => 760 + 380 * Math.sin((t / 0.22) * Math.PI * 0.75),
      gain: 0.3,
      attack: 0.025,
      release: 0.08,
      partials: [[1, 1], [2, 0.25]],
    });
    return normalize(b, 0.5);
  },

  /** A short "pa" and a long, happy "rooo!" through a trunk: Ellie the elephant says hello. */
  trumpet() {
    const b = buffer(0.95);
    const blow = (at, dur, freq, gain) =>
      tone(b, {
        at,
        dur,
        freq,
        gain,
        attack: 0.035,
        release: 0.14,
        wave: "triangle",
        partials: [[1, 0.7], [2, 1], [3, 0.6], [4, 0.3], [5, 0.12]],
        vibrato: { rate: 7, depth: 0.012 },
        // A soft buzz of breath through the trunk, never a blare.
        tremolo: { rate: 42, depth: 0.22 },
      });
    blow(0, 0.13, (t) => 400 + 320 * t, 0.36);
    blow(0.17, 0.7, (t) => 430 + 280 * (1 - Math.exp(-t / 0.09)) - 150 * Math.max(0, (t - 0.42) / 0.28) ** 2, 0.5);
    noise(b, { at: 0.17, dur: 0.55, gain: 0.05, attack: 0.04, decay: 0.3, lowpass: 3200, highpass: 900, seed: 157 });
    return normalize(b, 0.5);
  },

  /** Crunch, crunch, crunch go the treetop leaves, then a pleased "mm!": Gigi the giraffe says hello. */
  munch() {
    const b = buffer(0.85);
    [0, 0.15, 0.3].forEach((at, i) => {
      noise(b, { at, dur: 0.1, gain: 0.42, attack: 0.003, decay: 0.03, lowpass: 3800, highpass: 900, seed: 163 + i });
      noise(b, { at: at + 0.03, dur: 0.06, gain: 0.2, attack: 0.002, decay: 0.015, lowpass: 6500, highpass: 2600, seed: 167 + i });
    });
    tone(b, {
      at: 0.47,
      dur: 0.32,
      freq: (t) => 230 + 90 * (t / 0.32),
      gain: 0.42,
      attack: 0.03,
      release: 0.1,
      partials: [[1, 1], [2, 0.35], [3, 0.1]],
      tremolo: { rate: 9, depth: 0.15 },
    });
    return normalize(b, 0.5);
  },

  /** A big, happy "hmmf!" from under the water, and three bubbles popping up: Hugo the hippo says hello. */
  blub() {
    const b = buffer(0.85);
    tone(b, {
      dur: 0.32,
      freq: (t) => 125 - 30 * (t / 0.32),
      gain: 0.5,
      attack: 0.02,
      release: 0.1,
      wave: "triangle",
      // Low notes vanish on a phone speaker: the overtones carry the "hmmf".
      partials: [[1, 1], [2, 0.7], [3, 0.45], [4, 0.2], [6, 0.5], [8, 0.4], [11, 0.2]],
      tremolo: { rate: 22, depth: 0.5 },
    });
    [0.36, 0.48, 0.6].forEach((at, i) =>
      tone(b, { at, dur: 0.09, freq: (t) => 260 + i * 80 + 1600 * t, gain: 0.3, attack: 0.004, decay: 0.035, partials: [[1, 1], [2, 0.15]] }),
    );
    return normalize(b, 0.5);
  },

  /** A bouncy "hee-hee-hee" that tumbles down, then a little snort: Zara the zebra says hello. */
  whinny() {
    const b = buffer(0.85);
    tone(b, {
      dur: 0.62,
      freq: (t) => 760 + 300 * Math.sin(Math.min(1, t / 0.62) * Math.PI * 0.35) - 330 * (t / 0.62) ** 1.5,
      gain: 0.5,
      attack: 0.03,
      release: 0.12,
      wave: "triangle",
      partials: [[1, 1], [2, 0.4], [3, 0.2]],
      vibrato: { rate: 12, depth: 0.045 },
      tremolo: { rate: 12, depth: 0.45 },
    });
    noise(b, { at: 0.66, dur: 0.14, gain: 0.25, attack: 0.01, decay: 0.05, lowpass: 1600, highpass: 300, seed: 173 });
    return normalize(b, 0.5);
  },

  /** A quick little trill, then a "chirrup?" that goes up like a question: Mika the meerkat says hello. */
  chirp() {
    const b = buffer(0.55);
    tone(b, {
      dur: 0.2,
      freq: (t) => 1500 + 300 * (t / 0.2),
      gain: 0.45,
      attack: 0.01,
      release: 0.03,
      partials: [[1, 1], [2, 0.2]],
      tremolo: { rate: 40, depth: 0.8 },
    });
    tone(b, {
      at: 0.26,
      dur: 0.16,
      freq: (t) => 1400 + 1400 * (t / 0.16) ** 1.3,
      gain: 0.5,
      attack: 0.008,
      release: 0.04,
      partials: [[1, 1], [2, 0.2]],
    });
    return normalize(b, 0.5);
  },

  /** A soft purr of little clicks, then a gentle, whistly "wheek!": Lulu the capybara says hello. */
  squeak() {
    const b = buffer(0.8);
    tone(b, {
      dur: 0.3,
      freq: 210,
      gain: 0.32,
      attack: 0.02,
      release: 0.06,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.25]],
      tremolo: { rate: 26, depth: 0.85 },
    });
    // The whistle slides up and turns over at the top.
    tone(b, {
      at: 0.36,
      dur: 0.34,
      freq: (t) => 950 + 650 * Math.sin(Math.min(1, t / 0.34) * Math.PI * 0.6),
      gain: 0.45,
      attack: 0.02,
      release: 0.08,
      partials: [[1, 1], [2, 0.15]],
      vibrato: { rate: 8, depth: 0.012 },
    });
    return normalize(b, 0.5);
  },

  /** Two soft "plips", one for each eye, then a shimmer as her colours change: Cleo the chameleon says hello. */
  blink() {
    const b = buffer(0.9);
    [0, 0.17].forEach((at, i) =>
      tone(b, { at, dur: 0.09, freq: (t) => 600 + i * 150 + 2200 * t, gain: 0.45, attack: 0.003, decay: 0.035, partials: [[1, 1], [2, 0.12]] }),
    );
    [N.C6, N.E6, N.G6, N.B6].forEach((f, i) => bell(b, 0.36 + i * 0.06, f, 0.16, 0.18));
    tone(b, { at: 0.36, dur: 0.45, freq: N.E7, gain: 0.04, attack: 0.04, decay: 0.2, tremolo: { rate: 15, depth: 0.7 } });
    return normalize(b, 0.5);
  },

  /** A bright, friendly "kree-ah! kree-ah!" from the treetops: Toby the toucan says hello. */
  squawk() {
    const b = buffer(0.75);
    const call = (at, lift) =>
      tone(b, {
        at,
        dur: 0.24,
        freq: (t) => 980 + lift + 260 * Math.sin(Math.min(1, t / 0.24) * Math.PI) - 380 * (t / 0.24) ** 2,
        gain: 0.42,
        attack: 0.012,
        release: 0.06,
        wave: "triangle",
        partials: [[1, 1], [2, 0.55], [3, 0.3], [4, 0.12]],
        // A little rasp, like a bird's, but soft.
        tremolo: { rate: 55, depth: 0.3 },
      });
    call(0, 0);
    call(0.3, 90);
    return normalize(b, 0.5);
  },

  /** "Rib-bit!": two round, bubbly croaks, the second one higher: Fern the frog says hello. */
  ribbit() {
    const b = buffer(0.6);
    const croak = (at, dur, freq) =>
      tone(b, {
        at,
        dur,
        freq: (t) => freq + 60 * (t / dur),
        gain: 0.5,
        attack: 0.008,
        release: 0.04,
        wave: "triangle",
        // Low notes vanish on a phone speaker: the overtones carry the croak.
        partials: [[1, 1], [2, 0.8], [3, 0.5], [4, 0.25]],
        tremolo: { rate: 38, depth: 0.75 },
      });
    croak(0, 0.13, 260);
    croak(0.2, 0.2, 340);
    return normalize(b, 0.5);
  },

  /** A long, slow, sleepy "haa-ooom" that sinks down, then a little smack of the lips: Sasha the sloth says hello. */
  yawn() {
    const b = buffer(1.3);
    tone(b, {
      dur: 1.0,
      freq: (t) => 300 + 140 * Math.sin(Math.min(1, t / 0.5) * Math.PI * 0.5) - 210 * Math.max(0, (t - 0.4) / 0.6) ** 1.4,
      gain: 0.5,
      attack: 0.12,
      release: 0.25,
      wave: "triangle",
      partials: [[1, 1], [2, 0.45], [3, 0.2]],
      vibrato: { rate: 4, depth: 0.01 },
    });
    noise(b, { dur: 0.9, gain: 0.07, attack: 0.15, decay: 0.6, lowpass: 2200, highpass: 400, seed: 223 });
    tone(b, { at: 1.08, dur: 0.06, freq: (t) => 900 - 3000 * t, gain: 0.18, attack: 0.002, decay: 0.02 });
    return normalize(b, 0.5);
  },

  /** A glassy "ti-ling!" with a shimmer after it: a hidden gem is found. */
  gem() {
    const b = buffer(1.0);
    bell(b, 0, N.B6, 0.4, 0.16);
    bell(b, 0.085, N.E7, 0.42, 0.24);
    bell(b, 0.2, note(34), 0.22, 0.2);
    // The shimmer: very quiet, very high, wavering.
    tone(b, { at: 0.1, dur: 0.75, freq: N.E7 * 2, gain: 0.06, attack: 0.05, decay: 0.25, tremolo: { rate: 17, depth: 0.8 } });
    noise(b, { at: 0, dur: 0.05, gain: 0.08, attack: 0.001, decay: 0.012, lowpass: 12000, highpass: 6000, seed: 101 });
    return normalize(b, 0.5);
  },

  /**
   * One note of a stone xylophone: a wooden knock, then a warm ring. The singing stones all play
   * this one sound, each at its own speed, so it is recorded on their lowest note.
   */
  chime() {
    const b = buffer(1.25);
    tone(b, { dur: 0.3, freq: N.C5, gain: 0.5, decay: 0.07, attack: 0.001, partials: MARIMBA });
    bell(b, 0, N.C5, 0.34, 0.24);
    tone(b, { dur: 1.2, freq: N.C5, gain: 0.12, attack: 0.004, decay: 0.4, release: 0.2 });
    return normalize(b, 0.5);
  },

  // The helping jobs: each sounds like its work, then ends in a little run of bells as the place changes.

  /** A watering can: a trickle with droplets in it, then the flowers open. */
  pour() {
    const b = buffer(1.35);
    noise(b, { dur: 0.62, gain: 0.32, attack: 0.06, decay: 0.5, lowpass: 2600, highpass: 500, seed: 131 });
    [0.05, 0.13, 0.2, 0.31, 0.4, 0.5].forEach((at, i) =>
      tone(b, { at, dur: 0.07, freq: (t) => 600 + 120 * (i % 3) + 2400 * t, gain: 0.14, decay: 0.03 }),
    );
    [N.G5, N.C6, N.E6, N.G6].forEach((f, i) => bell(b, 0.6 + i * 0.09, f, 0.22, 0.24));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** An ice lantern catches: a soft "fwoomp" of warm light, then a glassy shimmer. */
  glow() {
    const b = buffer(1.4);
    noise(b, {
      dur: 0.42,
      gain: 0.4,
      attack: 0.12,
      decay: 0.16,
      lowpass: (t) => 400 + 3000 * Math.min(1, t / 0.3),
      highpass: 200,
      seed: 137,
    });
    tone(b, { dur: 0.5, freq: (t) => 160 + 140 * t, gain: 0.16, attack: 0.08, release: 0.2, partials: [[1, 1], [2, 0.35]] });
    [N.E6, N.G6, N.B6].forEach((f, i) => bell(b, 0.28 + i * 0.08, f, 0.2, 0.3));
    tone(b, { at: 0.35, dur: 0.9, freq: N.E7, gain: 0.05, attack: 0.08, decay: 0.3, tremolo: { rate: 13, depth: 0.7 } });
    echo(b, 0.13, 0.2);
    return normalize(b, 0.55);
  },

  /** Pat, pat, pat goes the sand, then a little "ta-da!": a sandcastle stands. */
  pat() {
    const b = buffer(1.3);
    [0, 0.15, 0.3].forEach((at, i) => {
      noise(b, { at, dur: 0.09, gain: 0.5, attack: 0.002, decay: 0.025, lowpass: 1500, highpass: 150, seed: 139 + i });
      tone(b, { at, dur: 0.08, freq: (t) => 220 + i * 20 - 900 * t, gain: 0.3, decay: 0.025 });
    });
    bell(b, 0.5, N.C6, 0.3, 0.16);
    bell(b, 0.64, N.G6, 0.34, 0.32);
    echo(b, 0.12, 0.16);
    return normalize(b, 0.55);
  },

  /** Two soft pats of earth, then a sprout pops up with a rising "bloop" and a twinkle. */
  sprout() {
    const b = buffer(1.3);
    [0, 0.14].forEach((at, i) => {
      noise(b, { at, dur: 0.08, gain: 0.42, attack: 0.002, decay: 0.022, lowpass: 1200, highpass: 120, seed: 149 + i });
      tone(b, { at, dur: 0.07, freq: (t) => 180 - 700 * t, gain: 0.26, decay: 0.022 });
    });
    tone(b, {
      at: 0.3,
      dur: 0.32,
      freq: (t) => 330 + 900 * (t / 0.32) ** 1.6,
      gain: 0.3,
      attack: 0.02,
      release: 0.08,
      partials: [[1, 1], [2, 0.2]],
      vibrato: { rate: 9, depth: 0.02 },
    });
    [N.E6, N.A6].forEach((f, i) => bell(b, 0.6 + i * 0.1, f, 0.24, 0.26));
    echo(b, 0.12, 0.16);
    return normalize(b, 0.55);
  },

  /** Scrape, scrape goes the spade, "tok!" it finds something, then a happy little run of bells. */
  dig() {
    const b = buffer(1.45);
    [0, 0.17].forEach((at, i) => {
      noise(b, { at, dur: 0.13, gain: 0.45, attack: 0.01, decay: 0.05, lowpass: 2400, highpass: 500, seed: 151 + i });
      tone(b, { at, dur: 0.06, freq: (t) => 200 - 800 * t, gain: 0.14, decay: 0.02 });
    });
    tone(b, { at: 0.36, dur: 0.18, freq: 520, gain: 0.5, decay: 0.035, attack: 0.001, partials: MARIMBA });
    [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => bell(b, 0.52 + i * 0.08, f, 0.22, 0.26));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** "Glug, glug, glug" goes the jug into the dry pool, a splash, then the water shines. */
  glug() {
    const b = buffer(1.5);
    noise(b, { dur: 0.6, gain: 0.2, attack: 0.05, decay: 0.45, lowpass: 1800, highpass: 300, seed: 179 });
    [0, 0.12, 0.24, 0.36].forEach((at, i) =>
      tone(b, { at, dur: 0.1, freq: (t) => 230 + 35 * (i % 2) + 1100 * t, gain: 0.34, attack: 0.006, decay: 0.04, partials: [[1, 1], [2, 0.3]] }),
    );
    noise(b, { at: 0.48, dur: 0.25, gain: 0.3, attack: 0.005, decay: 0.08, lowpass: 5000, highpass: 900, seed: 181 });
    [N.A5, N.C6, note(20), N.A6].forEach((f, i) => bell(b, 0.62 + i * 0.09, f, 0.22, 0.26));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** Tap, tap: the birdhouse goes back up on its post, then a little bird sings "tweet-tweet!" as it moves in. */
  tweet() {
    const b = buffer(1.5);
    [0, 0.14].forEach((at, i) => {
      tone(b, { at, dur: 0.14, freq: 470 + i * 60, gain: 0.45, decay: 0.03, attack: 0.001, partials: MARIMBA });
      noise(b, { at, dur: 0.02, gain: 0.16, attack: 0.001, decay: 0.006, lowpass: 3000, highpass: 600, seed: 227 + i });
    });
    [0.36, 0.47].forEach((at) =>
      tone(b, { at, dur: 0.08, freq: (t) => 2300 + 1500 * (t / 0.08), gain: 0.3, attack: 0.004, release: 0.02, partials: [[1, 1], [2, 0.1]] }),
    );
    tone(b, { at: 0.58, dur: 0.14, freq: (t) => 3400 - 900 * (t / 0.14), gain: 0.26, attack: 0.006, release: 0.03, vibrato: { rate: 30, depth: 0.03 } });
    [N.D6, N.G6, N.B6].forEach((f, i) => bell(b, 0.8 + i * 0.09, f, 0.22, 0.26));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** A pitter-patter of tiny feet, then two tiny happy squeaks: Mimi the moon mouse says hello. */
  patter() {
    const b = buffer(0.75);
    [0, 0.07, 0.15, 0.22].forEach((at, i) => {
      tone(b, { at, dur: 0.06, freq: 1150 + (i % 2) * 260, gain: 0.3, attack: 0.001, decay: 0.018, partials: MARIMBA });
      noise(b, { at, dur: 0.015, gain: 0.08, attack: 0.001, decay: 0.005, lowpass: 5000, highpass: 1500, seed: 241 + i });
    });
    [0.36, 0.5].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.1,
        freq: (t) => 2300 + i * 250 + 900 * Math.sin(Math.min(1, t / 0.1) * Math.PI * 0.7),
        gain: 0.36,
        attack: 0.008,
        release: 0.03,
        partials: [[1, 1], [2, 0.12]],
      }),
    );
    return normalize(b, 0.5);
  },

  /** A soft, rolling purr, then a little "mew?": Luna the cat says hello. */
  purr() {
    const b = buffer(1.05);
    tone(b, {
      dur: 0.52,
      freq: (t) => 150 + 14 * Math.sin(TAU * 1.6 * t),
      gain: 0.34,
      attack: 0.05,
      release: 0.1,
      wave: "triangle",
      // Low notes vanish on a phone speaker: the overtones carry the purr.
      partials: [[1, 1], [2, 0.7], [3, 0.45], [4, 0.2]],
      tremolo: { rate: 24, depth: 0.9 },
    });
    noise(b, { dur: 0.5, gain: 0.05, attack: 0.05, decay: 0.4, lowpass: 900, highpass: 200, seed: 251 });
    tone(b, {
      at: 0.6,
      dur: 0.36,
      freq: (t) => 640 + 330 * Math.sin(Math.min(1, t / 0.36) * Math.PI * 0.75),
      gain: 0.42,
      attack: 0.03,
      release: 0.12,
      wave: "triangle",
      partials: [[1, 1], [2, 0.35], [3, 0.12]],
      vibrato: { rate: 7, depth: 0.012 },
    });
    return normalize(b, 0.5);
  },

  /** "Woof, woof!": two round, friendly barks, the second a little higher: Cosmo the dog says hello. */
  woof() {
    const b = buffer(0.62);
    const bark = (at, lift) => {
      tone(b, {
        at,
        dur: 0.16,
        freq: (t) => 300 + lift + 190 * Math.exp(-t / 0.035) - 80 * (t / 0.16),
        gain: 0.5,
        attack: 0.008,
        release: 0.06,
        wave: "triangle",
        partials: [[1, 1], [2, 0.65], [3, 0.35], [4, 0.15]],
      });
      noise(b, { at, dur: 0.09, gain: 0.12, attack: 0.004, decay: 0.03, lowpass: 1800, highpass: 300, seed: 257 + lift });
    };
    bark(0, 0);
    bark(0.27, 45);
    return normalize(b, 0.5);
  },

  /** A long, mellow "mmm-ooo!" that swells and settles: Nova the cow says hello. */
  moo() {
    const b = buffer(1.15);
    const pitch = (t) => 165 + 42 * Math.sin(Math.min(1, t / 1.0) * Math.PI * 0.85);
    // "Mmm": lips closed, round and dark.
    tone(b, { dur: 0.42, freq: pitch, gain: 0.3, attack: 0.08, release: 0.2, wave: "triangle", partials: [[1, 1], [2, 0.3]] });
    // "Ooo": it opens up, and the overtones carry it on a phone speaker.
    tone(b, {
      at: 0.22,
      dur: 0.82,
      freq: (t) => pitch(t + 0.22),
      gain: 0.5,
      attack: 0.16,
      release: 0.3,
      wave: "triangle",
      partials: [[1, 1], [2, 0.75], [3, 0.5], [4, 0.2]],
      vibrato: { rate: 5, depth: 0.008 },
    });
    return normalize(b, 0.5);
  },

  /** A wobbly, friendly "baa-aa!": Dusty the sheep says hello. */
  baa() {
    const b = buffer(0.85);
    tone(b, { dur: 0.05, freq: (t) => 220 + 2600 * t, gain: 0.3, attack: 0.002, decay: 0.02, partials: [[1, 1], [2, 0.3]] });
    tone(b, {
      at: 0.03,
      dur: 0.7,
      freq: (t) => 440 - 50 * (t / 0.7),
      gain: 0.5,
      attack: 0.03,
      release: 0.2,
      wave: "triangle",
      partials: [[1, 1], [2, 0.6], [3, 0.45], [4, 0.2]],
      // The wobble that makes it a bleat.
      tremolo: { rate: 10.5, depth: 0.6 },
      vibrato: { rate: 10.5, depth: 0.022 },
    });
    return normalize(b, 0.5);
  },

  /** A fizz, a rising "wheee!" as the toy rocket flies up, and a sprinkle of stars where it went. */
  liftoff() {
    const b = buffer(1.6);
    noise(b, { dur: 0.5, gain: 0.3, attack: 0.05, decay: 0.3, lowpass: (t) => 1200 + 5000 * t, highpass: 500, seed: 263 });
    tone(b, {
      at: 0.12,
      dur: 0.7,
      freq: (t) => 380 + 1900 * (t / 0.7) ** 1.6,
      gain: 0.34,
      attack: 0.05,
      release: 0.25,
      partials: [[1, 1], [2, 0.18]],
      vibrato: { rate: 9, depth: 0.01 },
    });
    [N.E6, N.A6, N.C7, N.E7].forEach((f, i) => bell(b, 0.86 + i * 0.085, f, 0.2, 0.24));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** A tiny, bubbly "hee-hee-hee!" of a neigh, then two bubbles that pop: Simon the seahorse says hello. */
  neigh() {
    const b = buffer(0.9);
    [0, 0.13, 0.26].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.12,
        freq: (t) => 1250 - i * 90 + 320 * Math.sin(Math.min(1, t / 0.12) * Math.PI),
        gain: 0.4,
        attack: 0.01,
        release: 0.04,
        wave: "triangle",
        partials: [[1, 1], [2, 0.3], [3, 0.08]],
        // The wobble that makes it a neigh.
        tremolo: { rate: 26, depth: 0.55 },
      }),
    );
    [0.52, 0.66].forEach((at, i) =>
      tone(b, { at, dur: 0.09, freq: (t) => 360 + i * 120 + 1500 * t, gain: 0.32, attack: 0.004, decay: 0.035, partials: [[1, 1], [2, 0.15]] }),
    );
    echo(b, 0.09, 0.15);
    return normalize(b, 0.5);
  },

  /** A playful "eep-eep!", then a little splash: Otis the otter says hello. */
  eep() {
    const b = buffer(0.75);
    [0, 0.15].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.11,
        freq: (t) => 1700 + i * 200 + 900 * (t / 0.11),
        gain: 0.42,
        attack: 0.006,
        release: 0.03,
        partials: [[1, 1], [2, 0.18]],
        vibrato: { rate: 22, depth: 0.02 },
      }),
    );
    noise(b, { at: 0.34, dur: 0.3, gain: 0.26, attack: 0.004, decay: 0.08, lowpass: 4200, highpass: 700, seed: 269 });
    tone(b, { at: 0.34, dur: 0.12, freq: (t) => 340 - 900 * t, gain: 0.28, attack: 0.003, decay: 0.05, partials: [[1, 1], [2, 0.3]] });
    return normalize(b, 0.5);
  },

  /** A wobbly, squishy "bloop-bloop-bloop", each one lower, like a wobbling jelly: Opal the octopus says hello. */
  bloop() {
    const b = buffer(0.8);
    [0, 0.15, 0.3].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.16,
        freq: (t) => (540 - i * 80) * (1 + 0.7 * Math.exp(-t / 0.03)),
        gain: 0.46,
        attack: 0.006,
        release: 0.05,
        wave: "triangle",
        partials: [[1, 1], [2, 0.45], [3, 0.12]],
        vibrato: { rate: 11, depth: 0.04 },
      }),
    );
    tone(b, { at: 0.52, dur: 0.1, freq: (t) => 420 + 1700 * t, gain: 0.26, attack: 0.004, decay: 0.035, partials: [[1, 1], [2, 0.15]] });
    return normalize(b, 0.5);
  },

  /** A quick "eh-eh-eh-eh" of clicks, then a happy whistle that swoops up: Della the dolphin says hello. */
  whistle() {
    const b = buffer(0.95);
    for (let i = 0; i < 5; i++) {
      const at = i * 0.045;
      tone(b, { at, dur: 0.02, freq: 2400 - i * 60, gain: 0.26, attack: 0.001, decay: 0.006, partials: [[1, 1], [2, 0.3]] });
      noise(b, { at, dur: 0.012, gain: 0.12, attack: 0.001, decay: 0.004, lowpass: 7000, highpass: 2200, seed: 271 + i });
    }
    tone(b, {
      at: 0.3,
      dur: 0.5,
      freq: (t) => 1500 + 1600 * (t / 0.5) ** 1.5 + 140 * Math.sin(TAU * 6 * t),
      gain: 0.38,
      attack: 0.03,
      release: 0.12,
      partials: [[1, 1], [2, 0.08]],
    });
    echo(b, 0.1, 0.14);
    return normalize(b, 0.5);
  },

  /** She puffs up with a rising "fwoomp", lets it out with a soft "pfff", and giggles: Polly the pufferfish says hello. */
  puff() {
    const b = buffer(1.05);
    tone(b, {
      dur: 0.42,
      freq: (t) => 190 + 360 * (t / 0.42) ** 0.8,
      gain: 0.42,
      attack: 0.06,
      release: 0.06,
      wave: "triangle",
      // Low notes vanish on a phone speaker: the overtones carry the puff.
      partials: [[1, 1], [2, 0.6], [3, 0.3]],
    });
    noise(b, { dur: 0.42, gain: 0.08, attack: 0.1, decay: 0.4, lowpass: (t) => 600 + 2600 * t, highpass: 200, seed: 277 });
    noise(b, { at: 0.46, dur: 0.24, gain: 0.22, attack: 0.004, decay: 0.07, lowpass: 3200, highpass: 600, seed: 281 });
    [0.74, 0.83, 0.92].forEach((at, i) =>
      tone(b, { at, dur: 0.07, freq: 1250 + i * 180, gain: 0.3, attack: 0.005, decay: 0.03, partials: [[1, 1], [2, 0.2]] }),
    );
    return normalize(b, 0.5);
  },

  /** The sleepy clam stirs with a creak, opens with a bubbly "blub", and its pearl shines with a sparkle. */
  pearl() {
    const b = buffer(1.5);
    tone(b, {
      dur: 0.3,
      freq: (t) => 150 + 50 * (t / 0.3),
      gain: 0.3,
      attack: 0.03,
      release: 0.06,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.4], [4, 0.2]],
      // A creak is a buzz of tiny ticks.
      tremolo: { rate: 34, depth: 0.85 },
    });
    [0.34, 0.44].forEach((at, i) =>
      tone(b, { at, dur: 0.1, freq: (t) => 280 + i * 90 + 1400 * t, gain: 0.34, attack: 0.005, decay: 0.04, partials: [[1, 1], [2, 0.3]] }),
    );
    [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => bell(b, 0.6 + i * 0.09, f, 0.22, 0.26));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** A soft swish of water and two little bubbles: Milo paddles. */
  paddle() {
    const b = buffer(0.36);
    noise(b, { dur: 0.3, gain: 0.3, attack: 0.04, decay: 0.11, lowpass: (t) => 500 + 2400 * t, highpass: 180, seed: 283 });
    [0.1, 0.19].forEach((at, i) =>
      tone(b, { at, dur: 0.07, freq: (t) => 420 + i * 150 + 1500 * t, gain: 0.2, attack: 0.004, decay: 0.025, partials: [[1, 1], [2, 0.15]] }),
    );
    return normalize(b, 0.35);
  },

  // -------------------------------------------------------------------------
  // Breezy Peaks
  // -------------------------------------------------------------------------

  /** Skye the eagle's hello: a high, friendly "kee-yah", with a little rasp in it. */
  kee() {
    const b = buffer(0.95);
    tone(b, {
      dur: 0.3,
      freq: (t) => 1600 + 600 * Math.sin(Math.min(1, t / 0.3) * Math.PI),
      gain: 0.42,
      attack: 0.02,
      release: 0.08,
      partials: [[1, 1], [2, 0.25], [3, 0.06]],
      vibrato: { rate: 28, depth: 0.012 },
    });
    tone(b, {
      at: 0.28,
      dur: 0.42,
      freq: (t) => 2100 - 700 * (t / 0.42) ** 1.2,
      gain: 0.4,
      attack: 0.015,
      release: 0.16,
      partials: [[1, 1], [2, 0.22], [3, 0.05]],
      vibrato: { rate: 26, depth: 0.014 },
      tremolo: { rate: 30, depth: 0.25 },
    });
    noise(b, { at: 0.28, dur: 0.38, gain: 0.04, attack: 0.02, decay: 0.2, lowpass: 5000, highpass: 1800, seed: 401 });
    echo(b, 0.16, 0.22);
    return normalize(b, 0.5);
  },

  /** Ruby the red panda's hello: a quick, squeaky twitter of four little notes, and a huff. */
  twitter() {
    const b = buffer(0.7);
    [0, 0.1, 0.2, 0.32].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.075,
        freq: (t) => 2100 - i * 120 + 500 * Math.sin((t / 0.075) * Math.PI),
        gain: 0.4,
        attack: 0.006,
        release: 0.03,
        partials: [[1, 1], [2, 0.2]],
      }),
    );
    noise(b, { at: 0.44, dur: 0.16, gain: 0.08, attack: 0.02, decay: 0.07, lowpass: 2500, highpass: 400, seed: 403 });
    return normalize(b, 0.5);
  },

  /** Yuki the snow leopard's friendly hello: two soft puffs through the nose, "chuff-chuff". */
  chuff() {
    const b = buffer(0.72);
    [0, 0.25].forEach((at, i) => {
      noise(b, { at, dur: 0.23, gain: 0.5, attack: 0.01, decay: 0.1, lowpass: 1600 - i * 200, highpass: 160, seed: 405 + i });
      tone(b, {
        at,
        dur: 0.21,
        freq: (t) => 200 - 45 * (t / 0.21),
        gain: 0.34,
        attack: 0.012,
        decay: 0.09,
        wave: "triangle",
        // A low purr vanishes on a phone speaker: its overtones carry it.
        partials: [[1, 1], [2, 0.6], [3, 0.35], [4, 0.15]],
      });
    });
    return normalize(b, 0.62);
  },

  /** Gus the goat's hello: a "meh-eh-eh", lower and more nasal than a lamb's baa, with a slower wobble. */
  maa() {
    const b = buffer(0.95);
    tone(b, { dur: 0.05, freq: (t) => 180 + 2000 * t, gain: 0.25, attack: 0.002, decay: 0.02, partials: [[1, 1], [2, 0.3]] });
    tone(b, {
      at: 0.03,
      dur: 0.78,
      freq: (t) => 330 + 25 * Math.sin((t / 0.78) * Math.PI) - 30 * (t / 0.78),
      gain: 0.5,
      attack: 0.03,
      release: 0.22,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.55], [4, 0.35], [5, 0.18]],
      tremolo: { rate: 7.5, depth: 0.7 },
      vibrato: { rate: 7.5, depth: 0.03 },
    });
    return normalize(b, 0.5);
  },

  /** Lola the llama hums her hello: a soft "hmm-mm?" that rises at the end, like a friendly question. */
  hmm() {
    const b = buffer(1.1);
    const mm = (at, dur, from, to) =>
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur) ** 1.6,
        gain: 0.5,
        attack: 0.06,
        release: 0.16,
        partials: [[1, 1], [2, 0.45], [3, 0.12], [4, 0.05]],
        vibrato: { rate: 5.5, depth: 0.012 },
        tremolo: { rate: 5.5, depth: 0.15 },
      });
    mm(0, 0.34, 349, 330);
    mm(0.42, 0.6, 311, 440);
    return normalize(b, 0.55);
  },

  /** A kite catches the breeze: a flutter of cloth, a swoop up into the sky, and a little sparkle. */
  flutter() {
    const b = buffer(1.5);
    // The cloth snaps and flutters: quick little puffs of air, fading as the kite climbs.
    for (let i = 0; i < 9; i++) {
      noise(b, {
        at: i * 0.055,
        dur: 0.05,
        gain: 0.32 - i * 0.025,
        attack: 0.004,
        decay: 0.018,
        lowpass: 2600 + i * 180,
        highpass: 500,
        seed: 411 + i,
      });
    }
    tone(b, {
      at: 0.12,
      dur: 0.6,
      freq: (t) => 420 + 1200 * (t / 0.6) ** 1.5,
      gain: 0.26,
      attack: 0.05,
      release: 0.2,
      partials: [[1, 1], [2, 0.15]],
      vibrato: { rate: 7, depth: 0.012 },
    });
    [N.D6, N.G6, N.B6].forEach((f, i) => bell(b, 0.74 + i * 0.09, f, 0.2, 0.24));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** A sled swishes through the snow. */
  swish() {
    const b = buffer(0.6);
    noise(b, {
      dur: 0.52,
      gain: 0.55,
      attack: 0.07,
      decay: 0.2,
      lowpass: (t) => 700 + 3600 * Math.sin(Math.min(1, t / 0.46) * Math.PI),
      highpass: 300,
      seed: 421,
    });
    return normalize(b, 0.5);
  },

  /** A soft start-light beep: "Ready", "Steady", and an octave higher for "Go!". */
  boop() {
    const b = buffer(0.36);
    tone(b, { dur: 0.3, freq: N.E5, gain: 0.5, attack: 0.006, release: 0.08, decay: 0.16, partials: [[1, 1], [2, 0.12], [3, 0.04]] });
    return normalize(b, 0.45);
  },

  /** Two quick little bells: a friend in a mountain game is asking something. */
  callout() {
    const b = buffer(0.6);
    bell(b, 0, N.G5, 0.35, 0.1);
    bell(b, 0.085, N.D6, 0.35, 0.15);
    return normalize(b, 0.45);
  },

  /** Skye beats her big wings: three soft "whump"s of air. */
  flap() {
    const b = buffer(0.95);
    [0, 0.24, 0.48].forEach((at, i) =>
      noise(b, {
        at,
        dur: 0.22,
        gain: 0.55 - i * 0.12,
        attack: 0.03,
        decay: 0.08,
        lowpass: (t) => 500 + 1400 * Math.sin(Math.min(1, t / 0.2) * Math.PI),
        highpass: 90,
        seed: 431 + i,
      }),
    );
    return normalize(b, 0.62);
  },

  /** Milo grabs a hold: a chunky clack, and a little "hup!" as he pulls himself up. */
  clack() {
    const b = buffer(0.45);
    tone(b, { dur: 0.08, freq: 520, gain: 0.5, attack: 0.001, decay: 0.025, partials: MARIMBA });
    noise(b, { dur: 0.05, gain: 0.25, attack: 0.001, decay: 0.015, lowpass: 4000, highpass: 800, seed: 441 });
    tone(b, {
      at: 0.1,
      dur: 0.16,
      freq: (t) => 380 + 520 * (t / 0.16),
      gain: 0.28,
      attack: 0.01,
      release: 0.05,
      partials: [[1, 1], [2, 0.3]],
    });
    return normalize(b, 0.5);
  },

  /** A hold that is not the one wobbles in its place: a soft, rubbery "boi-oi-oing". */
  wobble() {
    const b = buffer(0.6);
    tone(b, {
      dur: 0.5,
      freq: (t) => 260 * (1 + 0.18 * Math.sin(TAU * 9 * t) * Math.exp(-t / 0.2)),
      gain: 0.5,
      attack: 0.005,
      release: 0.08,
      decay: 0.22,
      wave: "triangle",
      partials: [[1, 1], [2, 0.3]],
    });
    return normalize(b, 0.4);
  },

  /** The big bell at the top of the rock, rung twice: "ding-ding!" */
  ding() {
    const b = buffer(1.8);
    const BIG_BELL = [[1, 1], [2, 0.5], [2.4, 0.28], [3, 0.22], [4.2, 0.14], [5.4, 0.07]];
    [0, 0.32].forEach((at) =>
      tone(b, { at, dur: 1.4, freq: N.C5, gain: 0.5, attack: 0.002, release: 0.1, decay: 0.45, partials: BIG_BELL }),
    );
    echo(b, 0.21, 0.25);
    return normalize(b, 0.6);
  },

  /** Milo slides back down the rope: a slide whistle, "wheee". */
  slide() {
    const b = buffer(1.0);
    tone(b, {
      dur: 0.85,
      freq: (t) => 1300 - 750 * (t / 0.85) ** 0.8,
      gain: 0.45,
      attack: 0.03,
      release: 0.12,
      partials: [[1, 1], [2, 0.08]],
      vibrato: { rate: 6, depth: 0.015 },
    });
    noise(b, { dur: 0.8, gain: 0.05, attack: 0.1, decay: 0.5, lowpass: 3000, highpass: 1000, seed: 451 });
    // A pure whistle carries: it peaks lower than the rest to sound as loud.
    return normalize(b, 0.3);
  },

  /** A lamb trots into its pen: the little bell round its neck jingles. */
  jingle() {
    const b = buffer(0.9);
    const SMALL_BELL = [[1, 1], [2.76, 0.35], [5.4, 0.12]];
    [0, 0.07, 0.15, 0.26].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.45,
        freq: N.A5 * (i % 2 ? 1.06 : 1),
        gain: 0.4 - i * 0.06,
        attack: 0.002,
        decay: 0.12,
        partials: SMALL_BELL,
      }),
    );
    return normalize(b, 0.5);
  },

  /** The cable car: its doors clunk shut, or open, and its little bell rings. */
  clunk() {
    const b = buffer(1.1);
    [0, 0.12].forEach((at, i) => {
      tone(b, {
        at,
        dur: 0.14,
        freq: 130 - i * 20,
        gain: 0.5,
        attack: 0.002,
        decay: 0.05,
        wave: "triangle",
        partials: [[1, 1], [2.3, 0.5], [3.7, 0.3]],
      });
      noise(b, { at, dur: 0.08, gain: 0.25, attack: 0.001, decay: 0.03, lowpass: 2500, highpass: 200, seed: 461 + i });
    });
    bell(b, 0.36, N.E6, 0.25, 0.25);
    bell(b, 0.5, N.C6, 0.25, 0.3);
    return normalize(b, 0.55);
  },

  /** Juno the fennec fox's hello: a happy, squeaky "eh-eh-eh-eh" chatter that climbs, and a soft purr. */
  chatter() {
    const b = buffer(0.9);
    [0, 0.085, 0.17, 0.255, 0.34].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.065,
        freq: (t) => 1450 + i * 120 + 380 * Math.sin((t / 0.065) * Math.PI),
        gain: 0.42,
        attack: 0.006,
        release: 0.025,
        partials: [[1, 1], [2, 0.35], [3, 0.12]],
      }),
    );
    // The purr: a low hum fluttering 25 times a second, with overtones so a phone speaker carries it.
    tone(b, {
      at: 0.46,
      dur: 0.38,
      freq: 160,
      gain: 0.3,
      attack: 0.04,
      release: 0.15,
      wave: "triangle",
      partials: [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2]],
      tremolo: { rate: 25, depth: 0.8 },
    });
    return normalize(b, 0.5);
  },

  /** Zola the cheetah's hello: a big cat that chirps like a bird! Two bright "cheep"s that drop, and a deep, happy purr. */
  cheep() {
    const b = buffer(1.0);
    [0, 0.2].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.13,
        freq: (t) => 2300 - i * 150 - 900 * (t / 0.13),
        gain: 0.45,
        attack: 0.008,
        release: 0.04,
        partials: [[1, 1], [2, 0.25], [3, 0.08]],
      }),
    );
    tone(b, {
      at: 0.42,
      dur: 0.5,
      freq: 110,
      gain: 0.35,
      attack: 0.05,
      release: 0.18,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.5], [4, 0.3], [5, 0.15]],
      tremolo: { rate: 22, depth: 0.85 },
    });
    noise(b, { at: 0.42, dur: 0.5, gain: 0.06, attack: 0.05, decay: 0.3, lowpass: 900, highpass: 150, seed: 481 });
    return normalize(b, 0.55);
  },

  /** Ozzie the ostrich's hello: an ostrich booms! A hollow "boo, boo, boooom", like blowing across a bottle. */
  boom() {
    const b = buffer(1.25);
    const hoot = (at, dur, from, to) =>
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur),
        gain: 0.5,
        attack: 0.05,
        release: dur * 0.4,
        // A hollow "oo": strong low overtones, which a phone speaker still carries.
        partials: [[1, 1], [2, 0.55], [3, 0.2], [4, 0.06], ...SMALL],
        vibrato: { rate: 5, depth: 0.01 },
      });
    hoot(0, 0.2, 175, 170);
    hoot(0.28, 0.2, 175, 170);
    hoot(0.56, 0.6, 165, 150);
    noise(b, { dur: 1.1, gain: 0.04, attack: 0.1, decay: 0.6, lowpass: 600, highpass: 120, seed: 483 });
    return normalize(b, 0.6);
  },

  /** Roxy the kangaroo's hello: kangaroos cluck softly, "tk-tk-tk", and then, of course, a hop. */
  cluck() {
    const b = buffer(0.8);
    [0, 0.09, 0.18].forEach((at, i) => {
      tone(b, { at, dur: 0.04, freq: 1700 - i * 80, gain: 0.45, attack: 0.001, decay: 0.008, partials: [[1, 1], [1.5, 0.4]] });
      noise(b, { at, dur: 0.03, gain: 0.3, attack: 0.001, decay: 0.006, lowpass: 5000, highpass: 1200, seed: 485 + i });
    });
    // The hop: a springy "boing" that goes up.
    tone(b, {
      at: 0.32,
      dur: 0.42,
      freq: (t) => 220 + 500 * (1 - Math.exp(-t * 10)) + 40 * Math.sin(TAU * 14 * t) * Math.exp(-t * 7),
      gain: 0.45,
      attack: 0.004,
      decay: 0.15,
      partials: [[1, 1], [2, 0.3], [3, 0.1]],
    });
    return normalize(b, 0.55);
  },

  /** Humphrey the camel's hello: a slow, friendly grumble from deep in his throat, "hrrr-umph". */
  grumble() {
    const b = buffer(1.0);
    tone(b, {
      dur: 0.5,
      freq: (t) => 150 - 25 * (t / 0.5),
      gain: 0.5,
      attack: 0.05,
      release: 0.08,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.55], [4, 0.35], [5, 0.2], [6, 0.1]],
      // The gurgle.
      tremolo: { rate: 16, depth: 0.55 },
      vibrato: { rate: 16, depth: 0.02 },
    });
    tone(b, {
      at: 0.55,
      dur: 0.3,
      freq: (t) => 135 + 30 * Math.sin((t / 0.3) * Math.PI),
      gain: 0.5,
      attack: 0.02,
      release: 0.12,
      partials: [[1, 1], [2, 0.6], [3, 0.35], [4, 0.15]],
    });
    noise(b, { dur: 0.85, gain: 0.08, attack: 0.05, decay: 0.4, lowpass: 1200, highpass: 200, seed: 487 });
    return normalize(b, 0.6);
  },

  /** Daisy the donkey's hello: "hee-haw, hee-haw!", the "hee" breathed in high and the "haw" out low. */
  heehaw() {
    const b = buffer(1.3);
    const NASAL = [[1, 1], [2, 0.7], [3, 0.6], [4, 0.45], [5, 0.3], [6, 0.18]];
    [0, 0.6].forEach((at) => {
      tone(b, {
        at,
        dur: 0.22,
        freq: (t) => 760 + 120 * (t / 0.22),
        gain: 0.35,
        attack: 0.02,
        release: 0.05,
        wave: "triangle",
        partials: NASAL,
        vibrato: { rate: 30, depth: 0.02 },
      });
      tone(b, {
        at: at + 0.24,
        dur: 0.3,
        freq: (t) => 330 - 60 * (t / 0.3),
        gain: 0.45,
        attack: 0.02,
        release: 0.1,
        wave: "triangle",
        partials: NASAL,
        tremolo: { rate: 12, depth: 0.3 },
      });
    });
    return normalize(b, 0.5);
  },

  /** Arlo the armadillo's hello: two snuffly little grunts as he sniffs about, "hnk, hnk", and a squeak. */
  snort() {
    const b = buffer(0.7);
    [0, 0.17].forEach((at, i) => {
      noise(b, { at, dur: 0.1, gain: 0.4, attack: 0.008, decay: 0.04, lowpass: 1800, highpass: 300, seed: 489 + i });
      tone(b, {
        at,
        dur: 0.1,
        freq: (t) => 280 - 60 * (t / 0.1),
        gain: 0.35,
        attack: 0.006,
        decay: 0.05,
        wave: "triangle",
        partials: [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2]],
      });
    });
    tone(b, {
      at: 0.38,
      dur: 0.14,
      freq: (t) => 1100 + 600 * (t / 0.14),
      gain: 0.28,
      attack: 0.01,
      release: 0.05,
      partials: [[1, 1], [2, 0.2]],
    });
    return normalize(b, 0.5);
  },

  /** A race flag goes up its pole: the rope runs up through the pulley, "zip-zip-zip", the flag flaps out, and a sparkle. */
  hoist() {
    const b = buffer(1.7);
    // Each pull a little quicker and higher than the last.
    let at = 0;
    for (let i = 0; i < 6; i++) {
      noise(b, { at, dur: 0.07, gain: 0.3, attack: 0.01, decay: 0.03, lowpass: 3000 + i * 400, highpass: 900, seed: 491 + i });
      // The pulley squeaks.
      tone(b, { at, dur: 0.06, freq: 900 + i * 110, gain: 0.12, attack: 0.004, decay: 0.02, partials: [[1, 1], [2.4, 0.3]] });
      at += 0.11 - i * 0.008;
    }
    // The flag snaps open in the wind.
    for (let i = 0; i < 5; i++) {
      noise(b, { at: 0.62 + i * 0.06, dur: 0.05, gain: 0.3 - i * 0.04, attack: 0.004, decay: 0.02, lowpass: 2400, highpass: 400, seed: 501 + i });
    }
    [N.E6, N.G6, N.C7].forEach((f, i) => bell(b, 0.92 + i * 0.09, f, 0.2, 0.22));
    echo(b, 0.12, 0.15);
    return normalize(b, 0.55);
  },

  /** Milo hops into his kart and starts it: the starter turns twice, "rr-rr", then the engine catches, "vroom!", and settles. */
  rev() {
    const b = buffer(1.3);
    const ENGINE = [[1, 1], [2, 0.7], [3, 0.45], [4, 0.3], [5, 0.18], [6, 0.1]];
    [0, 0.16].forEach((at) =>
      tone(b, { at, dur: 0.12, freq: 70, gain: 0.3, attack: 0.01, release: 0.03, wave: "triangle", partials: ENGINE, tremolo: { rate: 30, depth: 0.7 } }),
    );
    // It catches: up in pitch, then down to an idle.
    const lift = (t) => (t < 0.22 ? t / 0.22 : Math.exp(-(t - 0.22) / 0.2));
    tone(b, {
      at: 0.34,
      dur: 0.9,
      freq: (t) => 84 * (1 + 0.8 * lift(t)),
      gain: 0.5,
      attack: 0.03,
      release: 0.25,
      wave: "triangle",
      partials: ENGINE,
      tremolo: { rate: 24, depth: 0.45 },
    });
    noise(b, { at: 0.34, dur: 0.6, gain: 0.08, attack: 0.03, decay: 0.25, lowpass: 1500, highpass: 150, seed: 511 });
    return normalize(b, 0.55);
  },

  /** Milo switches his kart off as he hops out: the engine putters slower and slower, "putt... putt... putt", and stops. */
  putter() {
    const b = buffer(1.0);
    let at = 0;
    let gap = 0.07;
    for (let i = 0; i < 7; i++) {
      tone(b, {
        at,
        dur: 0.06,
        freq: 90 - i * 4,
        gain: 0.45 - i * 0.04,
        attack: 0.004,
        decay: 0.03,
        wave: "triangle",
        partials: [[1, 1], [2, 0.7], [3, 0.5], [4, 0.3], [5, 0.15]],
      });
      noise(b, { at, dur: 0.05, gain: 0.12, attack: 0.003, decay: 0.02, lowpass: 1400, highpass: 150, seed: 521 + i });
      at += gap;
      gap *= 1.28;
    }
    return normalize(b, 0.55);
  },

  /** The kart bumps softly into a hay bale or a tyre stack: a soft, rubbery "bonk". */
  bonk() {
    const b = buffer(0.45);
    tone(b, {
      dur: 0.16,
      freq: (t) => 150 - 70 * (t / 0.16),
      gain: 0.55,
      attack: 0.002,
      decay: 0.05,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.25]],
    });
    // The rubber bumper gives, and springs back.
    tone(b, {
      at: 0.02,
      dur: 0.35,
      freq: (t) => 330 * (1 + 0.15 * Math.sin(TAU * 11 * t) * Math.exp(-t / 0.12)),
      gain: 0.25,
      attack: 0.004,
      decay: 0.12,
      partials: [[1, 1], [2, 0.2]],
    });
    noise(b, { dur: 0.12, gain: 0.2, attack: 0.002, decay: 0.03, lowpass: 2200, highpass: 250, seed: 531 });
    softTap(b, 0, 0.5, 532);
    return normalize(b, 0.62);
  },

  /** The kart flies off the ramp: a slide whistle swoops up, "wheee!", with a rush of air. */
  zoom() {
    const b = buffer(0.8);
    tone(b, {
      dur: 0.6,
      freq: (t) => 550 + 1000 * (t / 0.6) ** 0.8,
      gain: 0.45,
      attack: 0.03,
      release: 0.15,
      partials: [[1, 1], [2, 0.08]],
      vibrato: { rate: 6, depth: 0.012 },
    });
    noise(b, { dur: 0.7, gain: 0.12, attack: 0.12, decay: 0.35, lowpass: (t) => 1200 + 2500 * t, highpass: 400, seed: 541 });
    // A pure whistle carries: it peaks lower than the rest to sound as loud.
    return normalize(b, 0.32);
  },

  /** The kart comes down again: a soft thud, and its springs bounce, "ba-boing". */
  thump() {
    const b = buffer(0.55);
    tone(b, {
      dur: 0.14,
      freq: (t) => 120 - 50 * (t / 0.14),
      gain: 0.6,
      attack: 0.002,
      decay: 0.05,
      wave: "triangle",
      partials: [[1, 1], [2, 0.6], [3, 0.3]],
    });
    noise(b, { dur: 0.1, gain: 0.25, attack: 0.002, decay: 0.03, lowpass: 1600, highpass: 120, seed: 543 });
    tone(b, {
      at: 0.06,
      dur: 0.42,
      freq: (t) => 200 + 260 * (1 - Math.exp(-t * 12)) + 50 * Math.sin(TAU * 12 * t) * Math.exp(-t * 7),
      gain: 0.32,
      attack: 0.004,
      decay: 0.14,
      partials: [[1, 1], [2, 0.3]],
    });
    return normalize(b, 0.55);
  },

  /** Over the start line onto a new lap: the lap bell rings out, high and bright, "ding-ding!" */
  lap() {
    const b = buffer(0.9);
    bell(b, 0, N.E6, 0.35, 0.16);
    bell(b, 0.12, N.A6, 0.35, 0.22);
    return normalize(b, 0.5);
  },

  /** A kart zooms past: "nyeeoowm", higher as it comes and lower as it goes. */
  nyoom() {
    const b = buffer(0.75);
    tone(b, {
      dur: 0.65,
      freq: (t) => 200 * (1 + 0.14 * Math.tanh((0.3 - t) * 12)),
      gain: 0.5,
      attack: 0.25,
      release: 0.33,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.45], [4, 0.25], [5, 0.12]],
      tremolo: { rate: 32, depth: 0.35 },
    });
    noise(b, { dur: 0.65, gain: 0.1, attack: 0.25, decay: 0.3, lowpass: 2000, highpass: 300, seed: 547 });
    return normalize(b, 0.5);
  },

  /** Milo toots his kart's horn: a friendly "beep-beep!" */
  beep() {
    const b = buffer(0.6);
    [
      [0, 0.13],
      [0.19, 0.22],
    ].forEach(([at, dur]) => {
      for (const freq of [523, 659]) {
        tone(b, { at, dur, freq, gain: 0.3, attack: 0.008, release: 0.03, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.3], [4, 0.1]] });
      }
    });
    return normalize(b, 0.45);
  },

  /** A parcel comes to the right house: its doorbell rings, "ding-dong!" */
  dingdong() {
    const b = buffer(1.5);
    const CHIME = [[1, 1], [2, 0.25], [3, 0.12], [4.1, 0.05]];
    tone(b, { dur: 1.0, freq: N.E5, gain: 0.45, attack: 0.002, release: 0.1, decay: 0.38, partials: CHIME });
    tone(b, { at: 0.42, dur: 1.05, freq: N.C5, gain: 0.45, attack: 0.002, release: 0.1, decay: 0.42, partials: CHIME });
    return normalize(b, 0.5);
  },

  /** The kart is parked: the handbrake ratchets on, "krrk", with a little clunk. */
  park() {
    const b = buffer(0.45);
    for (let i = 0; i < 6; i++) {
      const at = i * 0.028;
      tone(b, { at, dur: 0.015, freq: 2200 + i * 120, gain: 0.22, attack: 0.001, decay: 0.004, partials: [[1, 1], [1.7, 0.5]] });
      noise(b, { at, dur: 0.012, gain: 0.18, attack: 0.001, decay: 0.003, lowpass: 6000, highpass: 2000, seed: 551 + i });
    }
    tone(b, {
      at: 0.2,
      dur: 0.12,
      freq: 160,
      gain: 0.45,
      attack: 0.002,
      decay: 0.04,
      wave: "triangle",
      partials: [[1, 1], [2.3, 0.5], [3.7, 0.3]],
    });
    return normalize(b, 0.5);
  },

  /** A wooden skittle topples: a hollow "clonk" as it is hit, and a little clatter as it falls. */
  skittle() {
    const b = buffer(0.55);
    tone(b, { dur: 0.12, freq: 620, gain: 0.5, attack: 0.001, decay: 0.035, partials: MARIMBA });
    noise(b, { dur: 0.04, gain: 0.25, attack: 0.001, decay: 0.01, lowpass: 5000, highpass: 900, seed: 561 });
    [0.16, 0.24, 0.29].forEach((at, i) =>
      tone(b, { at, dur: 0.06, freq: 880 + i * 90, gain: 0.25 - i * 0.05, attack: 0.001, decay: 0.015, partials: MARIMBA }),
    );
    return normalize(b, 0.5);
  },

  // -------------------------------------------------------------------------
  // Builder's Town
  // -------------------------------------------------------------------------

  /** Bea the beaver's hello: two flat pats of her tail, "pat-pat", and a pleased little chirrup. */
  tailslap() {
    const b = buffer(0.72);
    [0, 0.16].forEach((at, i) => {
      tone(b, {
        at,
        dur: 0.12,
        freq: (t) => 170 - 60 * (t / 0.12),
        gain: 0.5,
        attack: 0.002,
        decay: 0.04,
        wave: "triangle",
        partials: [[1, 1], [2, 0.5], [3, 0.2]],
      });
      noise(b, { at, dur: 0.08, gain: 0.32, attack: 0.002, decay: 0.028, lowpass: 2400, highpass: 250, seed: 701 + i });
    });
    tone(b, {
      at: 0.38,
      dur: 0.24,
      freq: (t) => 640 + 240 * Math.sin((t / 0.24) * Math.PI * 0.8),
      gain: 0.3,
      attack: 0.02,
      release: 0.08,
      partials: [[1, 1], [2, 0.3], [3, 0.08]],
      vibrato: { rate: 24, depth: 0.025 },
    });
    return normalize(b, 0.5);
  },

  /** Digby the badger's hello: two gruff, friendly huffs through his nose, "hff, hff", and a low, kind hum. */
  huff() {
    const b = buffer(0.85);
    [0, 0.2].forEach((at, i) => {
      noise(b, { at, dur: 0.14, gain: 0.4, attack: 0.02, decay: 0.06, lowpass: 1500, highpass: 350, seed: 705 + i });
      tone(b, {
        at,
        dur: 0.12,
        freq: (t) => 210 - 40 * (t / 0.12),
        gain: 0.2,
        attack: 0.015,
        decay: 0.06,
        wave: "triangle",
        partials: [[1, 1], [2, 0.5], [3, 0.3]],
      });
    });
    tone(b, {
      at: 0.44,
      dur: 0.34,
      freq: (t) => 190 + 35 * Math.sin((t / 0.34) * Math.PI),
      gain: 0.42,
      attack: 0.04,
      release: 0.14,
      partials: [[1, 1], [2, 0.55], [3, 0.3], [4, 0.12]],
      vibrato: { rate: 6, depth: 0.012 },
    });
    return normalize(b, 0.5);
  },

  /** Nell the pelican's hello: her big beak claps twice, hollow as a wooden box, "clop-clop", and a soft, throaty "gwah". */
  beakclap() {
    const b = buffer(0.8);
    [0, 0.14].forEach((at, i) => {
      tone(b, { at, dur: 0.12, freq: 300 - i * 30, gain: 0.5, attack: 0.001, decay: 0.03, partials: [[1, 1], [2.7, 0.35], [5.1, 0.1]] });
      noise(b, { at, dur: 0.025, gain: 0.2, attack: 0.001, decay: 0.008, lowpass: 2800, highpass: 500, seed: 709 + i });
    });
    tone(b, {
      at: 0.36,
      dur: 0.32,
      freq: (t) => 330 - 90 * (t / 0.32),
      gain: 0.36,
      attack: 0.03,
      release: 0.14,
      wave: "triangle",
      partials: [[1, 1], [2, 1], [3, 0.8], [4, 0.4]],
      tremolo: { rate: 26, depth: 0.35 },
    });
    return normalize(b, 0.5);
  },

  /** Hazel the woodpecker's hello: a quick roll of her beak on a tree trunk, "trrrrt", and a cheery two-note call. */
  rattat() {
    const b = buffer(0.8);
    for (let i = 0; i < 9; i++) {
      const at = i * 0.042;
      tone(b, { at, dur: 0.05, freq: 560 + (i % 2) * 25, gain: 0.5 - i * 0.03, attack: 0.001, decay: 0.012, partials: MARIMBA });
      noise(b, { at, dur: 0.012, gain: 0.14, attack: 0.001, decay: 0.004, lowpass: 3200, highpass: 800, seed: 713 + i });
    }
    [[0.48, 1250], [0.6, 1500]].forEach(([at, from]) =>
      tone(b, {
        at,
        dur: 0.1,
        freq: (t) => from + 260 * Math.sin((t / 0.1) * Math.PI),
        gain: 0.26,
        attack: 0.012,
        release: 0.04,
        partials: [[1, 1], [2, 0.2]],
      }),
    );
    return normalize(b, 0.5);
  },

  /** Mabel the pig's hello: two round, snuffly oinks, the second a little higher, "oink-oink!". */
  oink() {
    const b = buffer(0.7);
    [0, 0.26].forEach((at, i) => {
      tone(b, {
        at,
        dur: 0.2,
        freq: (t) => 250 + i * 30 + 110 * (t / 0.2) ** 2,
        gain: 0.45,
        attack: 0.02,
        release: 0.06,
        wave: "triangle",
        partials: [[1, 1], [2, 0.7], [3, 0.5], [4, 0.3], [5, 0.15]],
        // The snuffle in it.
        tremolo: { rate: 34, depth: 0.45 },
      });
      noise(b, { at, dur: 0.16, gain: 0.1, attack: 0.02, decay: 0.07, lowpass: 1600, highpass: 400, seed: 725 + i });
    });
    return normalize(b, 0.5);
  },

  /** Sprout the hamster's hello: a quick nibble-nibble-nibble, then a tiny, happy squeak. */
  nibble() {
    const b = buffer(0.62);
    for (let i = 0; i < 5; i++) {
      const at = i * 0.055;
      noise(b, { at, dur: 0.02, gain: 0.3, attack: 0.001, decay: 0.006, lowpass: 4200, highpass: 1400, seed: 729 + i });
      tone(b, { at, dur: 0.025, freq: 1500 + (i % 2) * 180, gain: 0.14, attack: 0.001, decay: 0.008 });
    }
    tone(b, {
      at: 0.36,
      dur: 0.16,
      freq: (t) => 1700 + 650 * Math.sin((t / 0.16) * Math.PI * 0.7),
      gain: 0.3,
      attack: 0.015,
      release: 0.06,
      partials: [[1, 1], [2, 0.18]],
    });
    return normalize(b, 0.45);
  },

  /** Wilf the mole's hello: three quick little sniffs at the air, each a touch higher, and a soft, sleepy "mm". */
  sniff() {
    const b = buffer(0.85);
    [0, 0.13, 0.26].forEach((at, i) =>
      noise(b, {
        at,
        dur: 0.09,
        gain: 0.42 - i * 0.04,
        attack: 0.025,
        decay: 0.035,
        lowpass: (t) => 1500 + i * 250 + 9000 * t,
        highpass: 600,
        seed: 735 + i,
      }),
    );
    tone(b, {
      at: 0.46,
      dur: 0.3,
      freq: (t) => 300 + 45 * Math.sin((t / 0.3) * Math.PI),
      gain: 0.34,
      attack: 0.05,
      release: 0.14,
      partials: [[1, 1], [2, 0.3], [3, 0.1]],
      vibrato: { rate: 5.5, depth: 0.01 },
    });
    return normalize(b, 0.45);
  },

  /** The digger's bucket bites into the sand: a soft crunch that slides as the bucket fills. */
  scoop() {
    const b = buffer(0.5);
    tone(b, { dur: 0.1, freq: (t) => 160 - 500 * t, gain: 0.14, attack: 0.003, decay: 0.03 });
    noise(b, { dur: 0.12, gain: 0.36, attack: 0.004, decay: 0.035, lowpass: 2600, highpass: 500, seed: 741 });
    // The sand slides up into the bucket.
    noise(b, { at: 0.06, dur: 0.42, gain: 0.46, attack: 0.05, decay: 0.17, lowpass: (t) => 1500 + 3500 * t, highpass: 600, seed: 743 });
    return normalize(b, 0.5);
  },

  /** A bucket of sand pours into the truck: a long, soft "shhhh" of grains, and a pat as the heap settles. */
  sandpour() {
    const b = buffer(0.95);
    noise(b, { dur: 0.75, gain: 0.4, attack: 0.07, decay: 0.3, lowpass: (t) => 5200 - 3200 * t, highpass: 1300, seed: 747 });
    noise(b, { at: 0.05, dur: 0.6, gain: 0.16, attack: 0.1, decay: 0.25, lowpass: 1400, highpass: 300, seed: 749 });
    // A few grains patter down after the rest.
    [0.52, 0.6, 0.66, 0.74].forEach((at, i) =>
      noise(b, { at, dur: 0.025, gain: 0.16 - i * 0.03, attack: 0.001, decay: 0.008, lowpass: 4500, highpass: 1500, seed: 751 + i }),
    );
    tone(b, { at: 0.72, dur: 0.1, freq: (t) => 170 - 500 * t, gain: 0.22, attack: 0.003, decay: 0.03 });
    return normalize(b, 0.45);
  },

  /** The crane's little motor turns: a soft, even whirr that winds up, runs and winds down. */
  winch() {
    const b = buffer(0.6);
    const run = (t) => 190 + 90 * Math.min(1, t / 0.14) - 70 * Math.max(0, (t - 0.38) / 0.2);
    tone(b, {
      dur: 0.58,
      freq: run,
      gain: 0.4,
      attack: 0.06,
      release: 0.18,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.35], [4, 0.15]],
      tremolo: { rate: 38, depth: 0.4 },
    });
    // The cog ticks round a little higher.
    tone(b, { dur: 0.58, freq: (t) => 3.02 * run(t), gain: 0.07, attack: 0.08, release: 0.2, tremolo: { rate: 19, depth: 0.7 } });
    noise(b, { dur: 0.55, gain: 0.07, attack: 0.08, decay: 0.3, lowpass: 1800, highpass: 500, seed: 757 });
    return normalize(b, 0.4);
  },

  /** A wooden block is set down on the pile: one round, hollow "clonk". */
  stack() {
    const b = buffer(0.3);
    tone(b, { dur: 0.2, freq: 340, gain: 0.55, attack: 0.001, decay: 0.045, partials: MARIMBA });
    tone(b, { dur: 0.14, freq: (t) => 170 - 200 * t, gain: 0.28, attack: 0.002, decay: 0.04, wave: "triangle", partials: [[1, 1], [2, 0.4]] });
    noise(b, { dur: 0.03, gain: 0.2, attack: 0.001, decay: 0.008, lowpass: 2600, highpass: 400, seed: 761 });
    return normalize(b, 0.5);
  },

  /** A plank is laid across the gap: a woody "clack", and a smaller one as its other end comes down. */
  plank() {
    const b = buffer(0.42);
    [[0, 430, 0.55], [0.11, 520, 0.3]].forEach(([at, freq, gain], i) => {
      tone(b, { at, dur: 0.14, freq, gain, attack: 0.001, decay: 0.03, partials: [[1, 1], [2.8, 0.3], [5.4, 0.08]] });
      noise(b, { at, dur: 0.03, gain: gain * 0.45, attack: 0.001, decay: 0.009, lowpass: 3600, highpass: 700, seed: 765 + i });
    });
    tone(b, { at: 0.11, dur: 0.16, freq: (t) => 150 - 250 * t, gain: 0.22, attack: 0.003, decay: 0.05, wave: "triangle" });
    return normalize(b, 0.5);
  },

  /** The beam of the scales swings over: a slow, woody creak, "eee-urr", like a see-saw. */
  creak() {
    const b = buffer(0.62);
    tone(b, {
      dur: 0.56,
      freq: (t) => 430 + 150 * Math.sin((t / 0.56) * Math.PI) - 90 * (t / 0.56),
      gain: 0.3,
      attack: 0.06,
      release: 0.2,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.3], [4.1, 0.12]],
      // The wood catches and lets go as it turns.
      tremolo: { rate: 23, depth: 0.6 },
      vibrato: { rate: 23, depth: 0.015 },
    });
    noise(b, { dur: 0.5, gain: 0.05, attack: 0.08, decay: 0.3, lowpass: 2200, highpass: 600, seed: 771 });
    tone(b, { at: 0.5, dur: 0.1, freq: (t) => 190 - 300 * t, gain: 0.2, attack: 0.003, decay: 0.035, wave: "triangle" });
    return normalize(b, 0.4);
  },

  /** A barrel rolls down the ramp: its staves knock round and round, quicker and quicker, over a low rumble. */
  rumble() {
    const b = buffer(1.15);
    let at = 0;
    for (let i = 0; i < 11; i++) {
      tone(b, { at, dur: 0.09, freq: 210 + (i % 3) * 18, gain: 0.3 + i * 0.012, attack: 0.002, decay: 0.028, partials: [[1, 1], [2.6, 0.3], [4.3, 0.1]] });
      noise(b, { at, dur: 0.05, gain: 0.12, attack: 0.002, decay: 0.018, lowpass: 1400, highpass: 250, seed: 775 + i });
      at += 0.13 - i * 0.006;
    }
    tone(b, {
      dur: 1.05,
      freq: (t) => 95 + 30 * (t / 1.05),
      gain: 0.3,
      attack: 0.12,
      release: 0.25,
      wave: "triangle",
      partials: [[1, 1], [2, 0.6], [3, 0.4]],
      tremolo: { rate: 11, depth: 0.5 },
    });
    noise(b, { dur: 1.05, gain: 0.1, attack: 0.15, decay: 0.6, lowpass: 700, highpass: 120, seed: 789 });
    return normalize(b, 0.45);
  },

  /** Water runs along the pipes: a bubbling gurgle that climbs as the pipes fill. */
  gurgle() {
    const b = buffer(0.85);
    noise(b, { dur: 0.8, gain: 0.14, attack: 0.1, decay: 0.45, lowpass: 2000, highpass: 400, seed: 791 });
    for (let i = 0; i < 8; i++) {
      tone(b, {
        at: i * 0.085 + (i % 2) * 0.012,
        dur: 0.09,
        freq: (t) => 260 + i * 38 + (i % 3) * 30 + 1300 * t,
        gain: 0.3,
        attack: 0.006,
        decay: 0.035,
        partials: [[1, 1], [2, 0.25]],
      });
    }
    return normalize(b, 0.45);
  },

  /** A piece of pipe turns a quarter of the way round: a soft "k-tick", and a tiny ring from the pipe. */
  twist() {
    const b = buffer(0.24);
    [0, 0.055].forEach((at, i) => {
      noise(b, { at, dur: 0.02, gain: 0.3 + i * 0.1, attack: 0.001, decay: 0.006, lowpass: 3800, highpass: 1100, seed: 795 + i });
      tone(b, { at, dur: 0.03, freq: 700 + i * 240, gain: 0.2, attack: 0.001, decay: 0.01, partials: MARIMBA });
    });
    tone(b, { at: 0.055, dur: 0.18, freq: 1180, gain: 0.24, attack: 0.002, decay: 0.06, partials: [[1, 1], [2.76, 0.3]] });
    return normalize(b, 0.5);
  },

  /** The fountain springs up: a rush of water rising, drops pattering back down, and a sparkle on top. */
  fountain() {
    const b = buffer(1.5);
    noise(b, { dur: 0.7, gain: 0.34, attack: 0.16, decay: 0.3, lowpass: (t) => 900 + 6000 * t, highpass: 500, seed: 801 });
    tone(b, { dur: 0.32, freq: (t) => 300 + 1500 * t, gain: 0.14, attack: 0.05, release: 0.1, partials: [[1, 1], [2, 0.2]] });
    // The drops come down again.
    [0.42, 0.5, 0.57, 0.66, 0.73, 0.82].forEach((at, i) =>
      tone(b, { at, dur: 0.07, freq: (t) => 900 + ((i * 5) % 4) * 170 + 2400 * t, gain: 0.16 - i * 0.012, attack: 0.004, decay: 0.028 }),
    );
    [N.G5, N.C6, N.E6, N.G6].forEach((f, i) => bell(b, 0.6 + i * 0.09, f, 0.2, 0.26));
    echo(b, 0.12, 0.16);
    return normalize(b, 0.55);
  },

  /** The counting box on the truck clicks over by one: a small, round "tock". */
  tock() {
    const b = buffer(0.18);
    tone(b, { dur: 0.14, freq: 560, gain: 0.5, attack: 0.001, decay: 0.04, partials: MARIMBA });
    noise(b, { dur: 0.015, gain: 0.16, attack: 0.001, decay: 0.005, lowpass: 3000, highpass: 700, seed: 811 });
    return normalize(b, 0.5);
  },

  /** Swish, swish goes the paintbrush, up and down the door, then a happy little run of bells. */
  brush() {
    const b = buffer(1.45);
    [[0, 1], [0.2, -1], [0.4, 1]].forEach(([at, way], i) =>
      noise(b, {
        at,
        dur: 0.17,
        gain: 0.42,
        attack: 0.03,
        decay: 0.07,
        lowpass: (t) => (way > 0 ? 1700 + 12000 * t : 3600 - 11000 * t),
        highpass: 700,
        seed: 815 + i,
      }),
    );
    [N.D6, N.G6, N.B6].forEach((f, i) => bell(b, 0.62 + i * 0.09, f, 0.22, 0.26));
    echo(b, 0.12, 0.18);
    return normalize(b, 0.55);
  },

  /** Daphne the deer's hello: a small, soft bleat, "meh-eh", like a fawn's but lower. */
  bleat() {
    const b = buffer(0.6);
    tone(b, {
      dur: 0.5,
      freq: (t) => 470 + 60 * Math.sin((t / 0.5) * Math.PI) - 50 * (t / 0.5),
      gain: 0.42,
      attack: 0.04,
      release: 0.14,
      wave: "triangle",
      partials: [[1, 1], [2, 0.45], [3, 0.2]],
      tremolo: { rate: 11, depth: 0.45 },
      vibrato: { rate: 11, depth: 0.012 },
    });
    return normalize(b, 0.5);
  },

  /** Freddie the ferret's hello: the chuckle of a happy ferret, "dook-dook-dook-dook". */
  dook() {
    const b = buffer(0.75);
    [0, 0.13, 0.25, 0.36].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.1,
        freq: (t) => 330 + i * 28 + 150 * Math.sin((t / 0.1) * Math.PI),
        gain: 0.45,
        attack: 0.01,
        release: 0.03,
        decay: 0.09,
        wave: "triangle",
        partials: [[1, 1], [2, 0.3], [3, 0.12]],
      }),
    );
    return normalize(b, 0.5);
  },

  /** Maggie the magpie's hello: a quick, woody rattle, "chacka-chacka-chack!" */
  rattle() {
    const b = buffer(0.7);
    for (let i = 0; i < 7; i++) {
      const at = i * 0.072;
      const strong = i % 2 === 0;
      tone(b, { at, dur: 0.05, freq: (t) => (strong ? 1020 : 880) - 2600 * t, gain: strong ? 0.34 : 0.24, attack: 0.005, decay: 0.022, wave: "triangle", partials: [[1, 1], [1.5, 0.4], [2, 0.3]] });
      noise(b, { at, dur: 0.04, gain: 0.12, attack: 0.004, decay: 0.016, lowpass: 3200, highpass: 900, seed: 701 + i });
    }
    return normalize(b, 0.45);
  },

  /** Clyde the horse's hello: a low, friendly flutter through his nose, "hrr-rr-rr". */
  nicker() {
    const b = buffer(0.95);
    tone(b, {
      dur: 0.8,
      freq: (t) => 175 + 75 * Math.exp(-t / 0.22),
      gain: 0.45,
      attack: 0.05,
      release: 0.25,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.4], [4, 0.25], [5, 0.12]],
      tremolo: { rate: 15, depth: 0.75 },
    });
    noise(b, { dur: 0.8, gain: 0.08, attack: 0.08, decay: 0.35, lowpass: 1200, highpass: 250, seed: 711 });
    return normalize(b, 0.5);
  },

  /** Pippa the porcupine's hello: a contented little mutter with her mouth shut, "mm-mm-hmm?" */
  mumble() {
    const b = buffer(0.8);
    const hums = [
      [0, 0.17, 300, 285],
      [0.19, 0.15, 265, 255],
      [0.38, 0.3, 270, 385],
    ];
    for (const [at, dur, from, to] of hums) {
      tone(b, { at, dur, freq: (t) => from + (to - from) * (t / dur), gain: 0.45, attack: 0.03, release: 0.06, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.14]] });
    }
    return normalize(b, 0.5);
  },

  /** Gilbert the rooster's hello: "cock-a-doodle-doo", but only as loud as a bird indoors. */
  crow() {
    const b = buffer(1.35);
    const calls = [
      [0, 0.11, 520, 560],
      [0.14, 0.09, 600, 620],
      [0.26, 0.26, 700, 790],
      [0.55, 0.62, 800, 560],
    ];
    for (const [at, dur, from, to] of calls) {
      tone(b, {
        at,
        dur,
        freq: (t) => from + (to - from) * (t / dur) ** 1.5,
        gain: 0.38,
        attack: 0.025,
        release: Math.min(0.22, dur * 0.4),
        wave: "triangle",
        partials: [[1, 1], [2, 0.4], [3, 0.2]],
        vibrato: { rate: 9, depth: 0.012 },
      });
    }
    return normalize(b, 0.45);
  },

  /** Angus the moose's hello: a long, low, sleepy call through his big nose, "mwoooh". */
  bellow() {
    const b = buffer(1.2);
    tone(b, {
      dur: 1.05,
      freq: (t) => 140 + 65 * Math.sin(Math.min(1, t / 0.9) * Math.PI) - 14 * t,
      gain: 0.5,
      attack: 0.12,
      release: 0.35,
      wave: "triangle",
      partials: [[1, 1], [2, 0.75], [3, 0.45], [4, 0.2]],
    });
    return normalize(b, 0.5);
  },

  /** A brass bell is polished: a cloth goes round and round, "squeaky-squeak", and then it rings, clear and warm. */
  polish() {
    const b = buffer(2.1);
    for (let i = 0; i < 5; i++) {
      const at = i * 0.13;
      noise(b, { at, dur: 0.11, gain: 0.2, attack: 0.03, decay: 0.05, lowpass: 3600, highpass: 1200, seed: 721 + i });
      tone(b, { at: at + 0.02, dur: 0.08, freq: (t) => 900 + (i % 2 ? -900 : 900) * t + i * 60, gain: 0.07, attack: 0.02, release: 0.03 });
    }
    // The bell: a deep brass voice, struck twice.
    const BRASS = [[1, 1], [2, 0.5], [2.4, 0.28], [3, 0.2], [4.5, 0.08]];
    tone(b, { at: 0.74, dur: 1.3, freq: N.G5, gain: 0.4, attack: 0.003, release: 0.2, decay: 0.4, partials: BRASS });
    tone(b, { at: 1.06, dur: 1.0, freq: N.G5, gain: 0.26, attack: 0.003, release: 0.2, decay: 0.36, partials: BRASS });
    return normalize(b, 0.55);
  },

  /** The engine's whistle: three soft notes together with a breath of steam, "peeeep", that swells and dies away. */
  railWhistle() {
    const b = buffer(0.95);
    for (const [freq, gain] of [[523, 0.3], [659, 0.26], [784, 0.2]]) {
      tone(b, { dur: 0.8, freq: (t) => freq * (1 - 0.05 * Math.exp(-t / 0.05)), gain, attack: 0.06, release: 0.28, partials: [[1, 1], [2, 0.18], [3, 0.06]], vibrato: { rate: 5.5, depth: 0.004 } });
    }
    noise(b, { dur: 0.8, gain: 0.07, attack: 0.05, decay: 0.4, lowpass: 3000, highpass: 700, seed: 731 });
    return normalize(b, 0.4);
  },

  /** Milo climbs into the cab: the steam comes up, "psshh", and the wheels turn over once, "chuff... chuff". */
  steamUp() {
    const b = buffer(1.35);
    noise(b, { dur: 0.6, gain: 0.3, attack: 0.12, decay: 0.2, lowpass: 1500, highpass: 300, seed: 741 });
    [0.58, 0.92].forEach((at, i) => {
      noise(b, { at, dur: 0.24, gain: 0.5, attack: 0.02, decay: 0.07, lowpass: 1300 + i * 200, highpass: 130, seed: 743 + i });
      tone(b, { at, dur: 0.14, freq: 95, gain: 0.25, attack: 0.012, decay: 0.05, partials: [[1, 1], [2, 0.5], [3, 0.3]] });
    });
    return normalize(b, 0.5);
  },

  /** Milo climbs down: one last slow chuff, and the steam sighs away. */
  steamDown() {
    const b = buffer(1.3);
    noise(b, { dur: 0.24, gain: 0.5, attack: 0.02, decay: 0.07, lowpass: 1200, highpass: 130, seed: 747 });
    noise(b, { at: 0.26, dur: 1.0, gain: 0.28, attack: 0.08, decay: 0.32, lowpass: (t) => 1200 - 700 * t, highpass: 200, seed: 749 });
    return normalize(b, 0.45);
  },

  /** The engine comes to a stand: a short, soft sigh of steam. */
  hiss() {
    const b = buffer(0.7);
    noise(b, { dur: 0.65, gain: 0.4, attack: 0.06, decay: 0.18, lowpass: (t) => 1300 - 1200 * t, highpass: 260, seed: 751 });
    return normalize(b, 0.38);
  },

  /** Wheels go over a set of points: "clickety-clack". */
  joints() {
    const b = buffer(0.5);
    [0, 0.075, 0.2, 0.275].forEach((at, i) => {
      tone(b, { at, dur: 0.07, freq: i % 2 ? 330 : 390, gain: 0.35, attack: 0.002, decay: 0.022, wave: "triangle", partials: [[1, 1], [2.7, 0.4], [4.3, 0.12]] });
      noise(b, { at, dur: 0.04, gain: 0.14, attack: 0.002, decay: 0.012, lowpass: 2600, highpass: 350, seed: 753 + i });
    });
    return normalize(b, 0.42);
  },

  /** The turntable goes round: a slow, wooden rumble with the pawl ticking over its teeth. */
  turntable() {
    const b = buffer(3.0);
    tone(b, { dur: 2.9, freq: 72, gain: 0.3, attack: 0.3, release: 0.5, wave: "triangle", partials: [[1, 1], [2, 0.7], [3, 0.4], [4, 0.2]], tremolo: { rate: 7, depth: 0.35 } });
    noise(b, { dur: 2.9, gain: 0.12, attack: 0.3, decay: 1.6, lowpass: 600, highpass: 90, seed: 761 });
    for (let i = 0; i < 9; i++) tone(b, { at: 0.2 + i * 0.29, dur: 0.05, freq: 520, gain: 0.13, attack: 0.002, decay: 0.014, partials: MARIMBA });
    return normalize(b, 0.4);
  },

  /** A coach or a truck is coupled on: two buffers meet, "clink-clunk", and a chain drops over its hook. */
  coupling() {
    const b = buffer(0.55);
    tone(b, { dur: 0.16, freq: 210, gain: 0.45, attack: 0.003, decay: 0.05, wave: "triangle", partials: [[1, 1], [2.3, 0.5], [3.9, 0.25]] });
    noise(b, { dur: 0.08, gain: 0.18, attack: 0.002, decay: 0.02, lowpass: 2000, highpass: 200, seed: 771 });
    [0.13, 0.19].forEach((at, i) => tone(b, { at, dur: 0.2, freq: 880 + i * 190, gain: 0.14, attack: 0.002, decay: 0.045, partials: [[1, 1], [2.76, 0.35], [5.4, 0.1]] }));
    return normalize(b, 0.48);
  },

  /** A truck rolls down out of its siding: a low rumble on the rails that comes nearer. */
  shunt() {
    const b = buffer(1.0);
    tone(b, { dur: 0.95, freq: (t) => 88 + 26 * t, gain: 0.3, attack: 0.25, release: 0.2, wave: "triangle", partials: [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2]], tremolo: { rate: 13, depth: 0.4 } });
    noise(b, { dur: 0.95, gain: 0.16, attack: 0.25, decay: 0.7, lowpass: 900, highpass: 120, seed: 781 });
    [0.3, 0.52, 0.7].forEach((at) => tone(b, { at, dur: 0.05, freq: 360, gain: 0.14, attack: 0.002, decay: 0.015, wave: "triangle", partials: [[1, 1], [2.7, 0.4]] }));
    return normalize(b, 0.42);
  },

  /** The station clock's hands are turned: a cog clicks round, "tick-tock". */
  tick() {
    const b = buffer(0.26);
    tone(b, { dur: 0.06, freq: 760, gain: 0.4, attack: 0.002, decay: 0.016, partials: MARIMBA });
    tone(b, { at: 0.12, dur: 0.08, freq: 570, gain: 0.35, attack: 0.002, decay: 0.02, partials: MARIMBA });
    return normalize(b, 0.4);
  },

  /** The station's bell is rung: one round, deep "bong". */
  bong() {
    const b = buffer(1.7);
    tone(b, { dur: 1.65, freq: N.C5 / 2, gain: 0.45, attack: 0.008, release: 0.3, decay: 0.5, partials: [[1, 1], [2, 0.6], [2.4, 0.3], [3, 0.25], [4.2, 0.1]] });
    return normalize(b, 0.5);
  },

  // --- Puffin Harbour ---

  /** A low, soft, rolling "arrr", like a creaky door a long way off: Marnie the puffin says hello. */
  arrr() {
    const b = buffer(0.95);
    tone(b, {
      dur: 0.8,
      freq: (t) => 205 + 60 * Math.sin(Math.min(1, t / 0.8) * Math.PI) - 25 * t,
      gain: 0.42,
      attack: 0.09,
      release: 0.25,
      wave: "triangle",
      partials: [[1, 1], [2, 0.7], [3, 0.4], [4, 0.22], [5, 0.1]],
      // The roll in it.
      tremolo: { rate: 19, depth: 0.5 },
    });
    return normalize(b, 0.5);
  },

  /** Two clear, rising notes, "a-hoy!", with a soft clap of the beak before them: Gulliver the albatross says hello. */
  ahoy() {
    const b = buffer(1);
    [0, 0.07].forEach((at) => tone(b, { at, dur: 0.05, freq: 520, gain: 0.22, attack: 0.001, decay: 0.014, partials: MARIMBA }));
    const CALL = [[1, 1], [2, 0.4], [3, 0.18], [4, 0.06]];
    tone(b, { at: 0.18, dur: 0.16, freq: 523, gain: 0.36, attack: 0.02, release: 0.05, wave: "triangle", partials: CALL });
    tone(b, { at: 0.35, dur: 0.5, freq: (t) => 784 - 70 * t, gain: 0.42, attack: 0.03, release: 0.3, wave: "triangle", partials: CALL, vibrato: { rate: 6, depth: 0.012 } });
    echo(b, 0.12, 0.15);
    return normalize(b, 0.5);
  },

  /** A gentle, throaty "craw, craw": Sylvie the heron says hello. */
  craw() {
    const b = buffer(0.8);
    [0, 0.33].forEach((at, i) => {
      tone(b, {
        at,
        dur: 0.24,
        freq: (t) => 330 - i * 30 - 180 * t,
        gain: 0.4,
        attack: 0.03,
        release: 0.1,
        wave: "triangle",
        partials: [[1, 1], [2, 0.6], [3, 0.35], [5, 0.12]],
        tremolo: { rate: 34, depth: 0.45 },
      });
      noise(b, { at, dur: 0.18, gain: 0.07, attack: 0.03, decay: 0.07, lowpass: 1800, highpass: 500, seed: 701 + i });
    });
    return normalize(b, 0.48);
  },

  /** "Snip-snip, snip!" go two claws, over a little bubble: Lottie the lobster says hello. */
  snip() {
    const b = buffer(0.75);
    [0, 0.13, 0.33].forEach((at, i) => {
      tone(b, { at, dur: 0.07, freq: 980 + i * 130, gain: 0.42, attack: 0.001, decay: 0.02, partials: MARIMBA });
      noise(b, { at: at + 0.02, dur: 0.05, gain: 0.12, attack: 0.002, decay: 0.012, lowpass: 5200, highpass: 1600, seed: 711 + i });
    });
    tone(b, { at: 0.48, dur: 0.12, freq: (t) => 480 + 2100 * t, gain: 0.26, attack: 0.004, decay: 0.045, partials: [[1, 1], [2, 0.15]] });
    return normalize(b, 0.48);
  },

  /** A long, warm "hoo-oom" from deep under a woolly scarf: Winnie the manatee says hello. */
  hoom() {
    const b = buffer(1.15);
    tone(b, {
      dur: 1,
      freq: (t) => 175 + 50 * Math.sin(Math.min(1, t / 0.55) * Math.PI) - 18 * t,
      gain: 0.45,
      attack: 0.14,
      release: 0.35,
      partials: [[1, 1], [2, 0.6], [3, 0.3], [4, 0.1]],
      vibrato: { rate: 4.5, depth: 0.012 },
    });
    return normalize(b, 0.44);
  },

  /** A cheerful, round "ork, ork, ork!": Hector the seal says hello. */
  ork() {
    const b = buffer(0.8);
    [0, 0.2, 0.4].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.15,
        freq: (t) => 310 + i * 28 + 130 * Math.sin(Math.min(1, t / 0.15) * Math.PI),
        gain: 0.42,
        attack: 0.015,
        release: 0.05,
        wave: "triangle",
        partials: [[1, 1], [2, 0.75], [3, 0.35], [4, 0.15]],
        tremolo: { rate: 40, depth: 0.25 },
      }),
    );
    return normalize(b, 0.5);
  },

  /** Quick, chatty little honks up and down, like someone reading out a list: Flora the flamingo says hello. */
  gabble() {
    const b = buffer(0.85);
    [0, 0.11, 0.22, 0.33, 0.47].forEach((at, i) =>
      tone(b, {
        at,
        dur: i === 4 ? 0.2 : 0.085,
        freq: (t) => [470, 540, 450, 560, 620][i] * (1 + 0.5 * t),
        gain: 0.36,
        attack: 0.008,
        release: 0.03,
        wave: "triangle",
        partials: [[1, 1], [2, 0.5], [3, 0.3], [4, 0.1]],
      }),
    );
    return normalize(b, 0.48);
  },

  /** Twine is drawn through the net in three soft pulls, then a little sparkle: a net is mended. */
  mend() {
    const b = buffer(1.5);
    [0, 0.24, 0.48].forEach((at, i) => {
      noise(b, { at, dur: 0.2, gain: 0.3, attack: 0.05, decay: 0.07, lowpass: (t) => 1500 + i * 300 + 5000 * t, highpass: 600, seed: 721 + i });
      tone(b, { at: at + 0.13, dur: 0.1, freq: [392, 440, 523][i], gain: 0.3, attack: 0.003, decay: 0.04, partials: MARIMBA });
    });
    [N.G5, N.C6, N.E6].forEach((f, i) => bell(b, 0.75 + i * 0.07, f, 0.26, 0.13));
    return normalize(b, 0.6);
  },

  /** A play coin on a wooden counter: a small, round clink. */
  coin() {
    const b = buffer(0.4);
    tone(b, { dur: 0.3, freq: 1180, gain: 0.34, attack: 0.002, decay: 0.06, partials: [[1, 1], [2.3, 0.25], [3.8, 0.06]] });
    tone(b, { at: 0.055, dur: 0.25, freq: 1330, gain: 0.2, attack: 0.002, decay: 0.05, partials: [[1, 1], [2.3, 0.2]] });
    tone(b, { dur: 0.06, freq: 330, gain: 0.26, attack: 0.001, decay: 0.02, partials: MARIMBA });
    return normalize(b, 0.42);
  },

  /** A crate set down on planks: a hollow double knock. */
  stow() {
    const b = buffer(0.35);
    tone(b, { dur: 0.13, freq: (t) => 235 - 300 * t, gain: 0.55, attack: 0.002, decay: 0.045, partials: [[1, 1], [2.4, 0.4], [4.1, 0.1]] });
    tone(b, { at: 0.075, dur: 0.1, freq: 290, gain: 0.26, attack: 0.002, decay: 0.03, partials: [[1, 1], [2.4, 0.35]] });
    noise(b, { dur: 0.05, gain: 0.12, attack: 0.002, decay: 0.014, lowpass: 2200, highpass: 300, seed: 731 });
    return normalize(b, 0.5);
  },

  /** One short, soft stroke of chalk on a board. */
  chalk() {
    const b = buffer(0.28);
    tone(b, { dur: 0.05, freq: 640, gain: 0.2, attack: 0.001, decay: 0.012, partials: MARIMBA });
    noise(b, { at: 0.01, dur: 0.18, gain: 0.32, attack: 0.02, decay: 0.07, lowpass: 3600, highpass: 1300, seed: 741 });
    return normalize(b, 0.38);
  },

  /** A bell on a bobbing buoy, "ding, dong", soft over the water. */
  buoy() {
    const b = buffer(1.2);
    bell(b, 0, N.G5, 0.36, 0.17);
    bell(b, 0.2, N.D5, 0.3, 0.2);
    noise(b, { at: 0.05, dur: 0.5, gain: 0.06, attack: 0.12, decay: 0.16, lowpass: 1300, highpass: 300, seed: 751 });
    return normalize(b, 0.5);
  },

  /** A small brass ship's bell, rung in two pairs: a harbour game is finished. */
  shipbell() {
    const b = buffer(1.9);
    [0, 0.2, 0.55, 0.75].forEach((at, i) => bell(b, at, i % 2 ? N.C6 : N.A5, 0.32, 0.2));
    echo(b, 0.14, 0.15);
    return normalize(b, 0.55);
  },

  /** Lacey the ladybird's hello: a tickly little trill that skips up and back. */
  tickle() {
    const b = buffer(0.75);
    [N.G5, N.B5, N.D6, N.B5, N.D6, N.G6].forEach((f, i) =>
      tone(b, { at: i * 0.075, dur: 0.11, freq: f, gain: 0.32, attack: 0.008, decay: 0.05, partials: [[1, 1], [2, 0.2]] }),
    );
    return normalize(b, 0.5);
  },

  /** Darcy the dragonfly's hello: four soft wings whirr up, hover, and settle. */
  whir() {
    const b = buffer(0.85);
    tone(b, {
      dur: 0.8,
      freq: (t) => 210 + 90 * Math.sin((Math.PI * t) / 0.8),
      gain: 0.4,
      attack: 0.12,
      release: 0.3,
      wave: "triangle",
      partials: [[1, 1], [2, 0.35], [3, 0.12]],
      tremolo: { rate: 24, depth: 0.6 },
    });
    return normalize(b, 0.5);
  },

  /** Anton the ant's hello: six neat feet marching up, "tic-tac-tic-tac", and a bright "yip". */
  tictac() {
    const b = buffer(0.85);
    [0, 1, 2, 3].forEach((i) => tone(b, { at: i * 0.1, dur: 0.07, freq: i % 2 ? 620 : 780, gain: 0.35, decay: 0.02, partials: MARIMBA }));
    tone(b, { at: 0.46, dur: 0.2, freq: (t) => 620 + 900 * t, gain: 0.4, attack: 0.012, release: 0.08, partials: [[1, 1], [2, 0.3]] });
    return normalize(b, 0.5);
  },

  /** Ember the firefly's hello: three glassy notes that come on and go out like her light. */
  twinkle() {
    const b = buffer(1.1);
    [N.E5, N.B5, N.G5].forEach((f, i) =>
      tone(b, { at: i * 0.22, dur: 0.5, freq: f, gain: 0.32, attack: 0.09, release: 0.25, partials: [[1, 1], [2, 0.22], [3, 0.06]], tremolo: { rate: 7, depth: 0.25 } }),
    );
    echo(b, 0.13, 0.2);
    return normalize(b, 0.5);
  },

  /** Bert the beetle's hello: a round, comfortable "brrrm-bm". */
  brrm() {
    const b = buffer(0.85);
    tone(b, { dur: 0.42, freq: (t) => 165 - 30 * t, gain: 0.5, attack: 0.03, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.22], ...SMALL], tremolo: { rate: 17, depth: 0.5 } });
    tone(b, { at: 0.5, dur: 0.24, freq: 196, gain: 0.5, attack: 0.015, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.2], ...SMALL] });
    return normalize(b, 0.55);
  },

  /** Barnaby the bee's hello: he hums as he works, round and warm, up a little and down again. Never a buzz by the ear. */
  bumble() {
    const b = buffer(1);
    tone(b, {
      dur: 0.95,
      freq: (t) => 220 * 2 ** ((t < 0.3 ? 0 : t < 0.6 ? 4 : 2) / 12),
      gain: 0.4,
      attack: 0.08,
      release: 0.25,
      partials: [[1, 1], [2, 0.45], [3, 0.2], [4, 0.07]],
      vibrato: { rate: 6, depth: 0.012 },
      tremolo: { rate: 13, depth: 0.25 },
    });
    return normalize(b, 0.5);
  },

  /** Griff the grasshopper's hello, and his string in the band: a quick double strum on something small and dry. */
  zither() {
    const b = buffer(0.55);
    [0, 0.13].forEach((at, i) =>
      [N.G4, N.D5, N.G5].forEach((f, k) => pluck(b, { at: at + k * 0.014, dur: 0.32, freq: f, gain: 0.4, damp: 0.985, bright: 0.5, seed: 701 + i * 3 + k })),
    );
    return normalize(b, 0.5);
  },

  /** Milo hops onto Shimmer: her wings start slowly, quicken, and lift. */
  liftwings() {
    const b = buffer(1.05);
    let at = 0;
    for (let i = 0; i < 14; i++) {
      noise(b, { at, dur: 0.07, gain: 0.26, attack: 0.02, decay: 0.03, lowpass: 900 + i * 90, highpass: 180, seed: 721 + i });
      at += 0.11 - i * 0.006;
    }
    [N.D5, N.G5, N.B5].forEach((f, i) => bell(b, 0.42 + i * 0.1, f, 0.16, 0.2));
    return normalize(b, 0.5);
  },

  /** And hops off: the wings slow and fold, with two notes down. */
  foldwings() {
    const b = buffer(0.95);
    let at = 0;
    for (let i = 0; i < 8; i++) {
      noise(b, { at, dur: 0.07, gain: 0.24 - i * 0.02, attack: 0.02, decay: 0.03, lowpass: 1700 - i * 110, highpass: 180, seed: 741 + i });
      at += 0.05 + i * 0.013;
    }
    [N.B5, N.G5].forEach((f, i) => bell(b, 0.2 + i * 0.13, f, 0.16, 0.2));
    return normalize(b, 0.45);
  },

  /** A row of seeds pressed into soft earth and counted: a pat, with a warm wooden note in it. */
  seed() {
    const b = buffer(0.36);
    noise(b, { dur: 0.09, gain: 0.3, decay: 0.025, lowpass: 800, highpass: 90, seed: 761 });
    tone(b, { dur: 0.3, freq: N.D5, gain: 0.42, decay: 0.08, partials: MARIMBA });
    return normalize(b, 0.5);
  },

  /** A dewdrop lands on a leaf, or rolls across to the other: a small round "plip". */
  drip() {
    const b = buffer(0.28);
    tone(b, { dur: 0.13, freq: (t) => 640 + 3400 * t, gain: 0.45, attack: 0.004, decay: 0.04 });
    tone(b, { at: 0.06, dur: 0.18, freq: N.D6, gain: 0.14, decay: 0.05 });
    return normalize(b, 0.5);
  },

  /** A dab of paint on a butterfly's wing: a wet little brush. */
  dab() {
    const b = buffer(0.22);
    noise(b, { dur: 0.12, gain: 0.35, attack: 0.012, decay: 0.035, lowpass: (t) => 2600 - 9000 * t, highpass: 250, seed: 771 });
    tone(b, { at: 0.01, dur: 0.14, freq: (t) => 420 + 700 * t, gain: 0.3, attack: 0.008, decay: 0.05 });
    return normalize(b, 0.45);
  },

  /** The cutter goes down through a soft cake: "fff-pup", on to the plate. */
  slice() {
    const b = buffer(0.5);
    noise(b, { dur: 0.26, gain: 0.3, attack: 0.05, decay: 0.12, lowpass: 1900, highpass: 350, seed: 781 });
    tone(b, { at: 0.24, dur: 0.2, freq: (t) => 300 - 260 * t, gain: 0.45, attack: 0.005, decay: 0.06, partials: [[1, 1], [2, 0.2]] });
    return normalize(b, 0.5);
  },

  /** A tap on Griff's drum, a leaf stretched over a nutshell: low, round and quick to stop, so that a rest is quiet. */
  drum() {
    const b = buffer(0.3);
    tone(b, { dur: 0.28, freq: (t) => 178 + 70 * Math.exp(-t / 0.02), gain: 0.7, attack: 0.002, decay: 0.07, partials: [[1, 1], [1.6, 0.28], [2.3, 0.1]] });
    noise(b, { dur: 0.05, gain: 0.14, decay: 0.012, lowpass: 1500, seed: 791 });
    return normalize(b, 0.6);
  },

  /** A seedling tied to a twig: string goes round and round, is pulled snug, and the seedling stands up with a sparkle. */
  twine() {
    const b = buffer(1.5);
    [0, 0.16, 0.32].forEach((at, i) =>
      noise(b, { at, dur: 0.14, gain: 0.26, attack: 0.04, decay: 0.05, lowpass: 2200 + i * 400, highpass: 600, seed: 801 + i }),
    );
    tone(b, { at: 0.52, dur: 0.12, freq: (t) => 330 + 900 * t, gain: 0.3, attack: 0.01, decay: 0.05, wave: "triangle" });
    [N.D5, N.G5, N.B5, N.D6].forEach((f, i) => bell(b, 0.7 + i * 0.09, f, 0.22, 0.22));
    echo(b, 0.12, 0.15);
    return normalize(b, 0.55);
  },

  /** Kora the koala's hello: a low, cuddly burr that rolls up into a "mm-hm?". */
  burr() {
    const b = buffer(0.95);
    tone(b, { dur: 0.5, freq: (t) => 150 + 40 * t, gain: 0.45, attack: 0.06, release: 0.15, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.2]], tremolo: { rate: 21, depth: 0.55 } });
    tone(b, { at: 0.5, dur: 0.34, freq: (t) => 220 + 150 * t, gain: 0.4, attack: 0.05, release: 0.15, partials: [[1, 1], [2, 0.4], [3, 0.12]] });
    return normalize(b, 0.5);
  },

  /** Jett the lynx's hello: a quick, trilled "prrr-ow!". */
  mrrow() {
    const b = buffer(0.7);
    tone(b, { dur: 0.23, freq: (t) => 260 + 300 * t, gain: 0.34, attack: 0.02, release: 0.05, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.2]], tremolo: { rate: 30, depth: 0.6 } });
    tone(b, {
      at: 0.21,
      dur: 0.38,
      freq: (t) => 380 + 240 * Math.sin(Math.min(1, t / 0.38) * Math.PI),
      gain: 0.42,
      attack: 0.03,
      release: 0.15,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.22], [4, 0.07]],
    });
    return normalize(b, 0.5);
  },

  /** Ada the crow's hello: two soft, hollow "caw, caw"s and a click of her beak. */
  caw() {
    const b = buffer(0.85);
    [0, 0.3].forEach((at, i) => {
      tone(b, {
        at,
        dur: 0.23,
        freq: (t) => 430 - i * 20 - 260 * t,
        gain: 0.36,
        attack: 0.03,
        release: 0.1,
        wave: "triangle",
        partials: [[1, 1], [2, 0.65], [3, 0.35], [4, 0.15]],
        tremolo: { rate: 44, depth: 0.3 },
      });
      noise(b, { at, dur: 0.16, gain: 0.05, attack: 0.03, decay: 0.06, lowpass: 2200, highpass: 700, seed: 811 + i });
    });
    tone(b, { at: 0.63, dur: 0.07, freq: 880, gain: 0.24, attack: 0.001, decay: 0.014, partials: MARIMBA });
    return normalize(b, 0.46);
  },

  /** Gordon the gorilla's hello: "ho, ho", as deep and round as a barrel, and two soft pats on his chest. */
  hoho() {
    const b = buffer(1);
    [0, 0.26].forEach((at, i) =>
      tone(b, { at, dur: 0.23, freq: (t) => 175 - i * 14 - 60 * t, gain: 0.5, attack: 0.03, release: 0.09, partials: [[1, 1], [2, 0.6], [3, 0.28], [4, 0.1], ...SMALL] }),
    );
    [0.58, 0.73].forEach((at) => tone(b, { at, dur: 0.15, freq: (t) => 150 - 150 * t, gain: 0.4, attack: 0.003, decay: 0.045, partials: [[1, 1], [1.6, 0.35], [2.4, 0.15]] }));
    return normalize(b, 0.55);
  },

  /** Greta the gecko's hello: a bright little "geck-oh!". */
  gekko() {
    const b = buffer(0.6);
    tone(b, { dur: 0.08, freq: (t) => 700 + 1400 * t, gain: 0.38, attack: 0.004, decay: 0.026, partials: [[1, 1], [2, 0.3]] });
    noise(b, { dur: 0.05, gain: 0.1, attack: 0.002, decay: 0.01, lowpass: 4000, highpass: 1200, seed: 821 });
    tone(b, { at: 0.13, dur: 0.32, freq: (t) => 590 + 210 * Math.sin(Math.min(1, t / 0.32) * Math.PI), gain: 0.4, attack: 0.02, release: 0.13, partials: [[1, 1], [2, 0.32], [3, 0.1]] });
    return normalize(b, 0.5);
  },

  /** Iris the lemur's hello: a singing "oo-ee-oo", up a step and half-way back. */
  lilt() {
    const b = buffer(1.1);
    tone(b, {
      dur: 1,
      freq: (t) => N.A4 * 2 ** ((t < 0.3 ? 0 : t < 0.62 ? 5 * Math.min(1, (t - 0.3) / 0.08) : 5 - 3 * Math.min(1, (t - 0.62) / 0.1)) / 12),
      gain: 0.42,
      attack: 0.09,
      release: 0.32,
      partials: [[1, 1], [2, 0.3], [3, 0.12]],
      vibrato: { rate: 5.5, depth: 0.011 },
    });
    return normalize(b, 0.46);
  },

  /** Pascal the platypus's hello: a damp, friendly "wuffle-uffle", and one bubble. */
  wuffle() {
    const b = buffer(0.9);
    [0, 0.13, 0.26, 0.39].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.14,
        freq: (t) => [240, 290, 250, 310][i] + 120 * t,
        gain: 0.36,
        attack: 0.03,
        release: 0.05,
        wave: "triangle",
        partials: [[1, 1], [2, 0.4], [3, 0.15]],
        tremolo: { rate: 26, depth: 0.4 },
      }),
    );
    tone(b, { at: 0.62, dur: 0.13, freq: (t) => 420 + 1900 * t, gain: 0.28, attack: 0.004, decay: 0.045, partials: [[1, 1], [2, 0.12]] });
    return normalize(b, 0.5);
  },

  /** Milo hops into the hover racer: a soft whirr winds up, and off its feet it lifts. */
  hoverUp() {
    const b = buffer(1.15);
    tone(b, { dur: 1.05, freq: (t) => 118 * 2 ** (1.5 * Math.min(1, t / 0.8)), gain: 0.34, attack: 0.15, release: 0.35, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.15]], tremolo: { rate: 13, depth: 0.2 } });
    noise(b, { at: 0.1, dur: 0.95, gain: 0.14, attack: 0.4, decay: 0.4, lowpass: (t) => 500 + 1500 * t, highpass: 150, seed: 831 });
    bell(b, 0.6, N.E5, 0.13, 0.16);
    bell(b, 0.71, N.A5, 0.13, 0.17);
    return normalize(b, 0.5);
  },

  /** And out of it again: it sinks, and settles with a sigh. */
  hoverDown() {
    const b = buffer(1);
    bell(b, 0, N.A5, 0.12, 0.15);
    bell(b, 0.11, N.E5, 0.12, 0.16);
    tone(b, { dur: 0.85, freq: (t) => 330 * 2 ** (-1.4 * Math.min(1, t / 0.75)), gain: 0.34, attack: 0.05, release: 0.35, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.15]], tremolo: { rate: 11, depth: 0.2 } });
    noise(b, { at: 0.35, dur: 0.6, gain: 0.16, attack: 0.12, decay: 0.2, lowpass: (t) => 1700 - 2000 * t, highpass: 120, seed: 841 });
    return normalize(b, 0.46);
  },

  /** The racer hops: a puff of air pushes it up. */
  hop() {
    const b = buffer(0.36);
    noise(b, { dur: 0.32, gain: 0.28, attack: 0.025, decay: 0.09, lowpass: (t) => 900 + 4800 * t, highpass: 200, seed: 851 });
    tone(b, { dur: 0.27, freq: (t) => 215 + 600 * (t / 0.27) ** 0.8, gain: 0.42, attack: 0.01, decay: 0.12, partials: [[1, 1], [2, 0.2]] });
    return normalize(b, 0.5);
  },

  /** And comes down on its cushion of air: a soft "fuff". */
  cushion() {
    const b = buffer(0.4);
    noise(b, { dur: 0.36, gain: 0.4, attack: 0.03, decay: 0.09, lowpass: (t) => 1500 - 2600 * t, highpass: 90, seed: 861 });
    tone(b, { dur: 0.24, freq: (t) => 160 - 170 * t, gain: 0.34, attack: 0.014, decay: 0.07, partials: [[1, 1], [2, 0.3]] });
    return normalize(b, 0.45);
  },

  /** A boost strip gives the racer a push: a rising "fwoosh", with three bright notes in it. */
  boost() {
    const b = buffer(0.95);
    noise(b, { dur: 0.9, gain: 0.32, attack: 0.13, decay: 0.28, lowpass: (t) => 700 + 3600 * Math.min(1, t / 0.4), highpass: 250, seed: 871 });
    [N.D5, N.G5, N.B5].forEach((f, i) => bell(b, 0.05 + i * 0.07, f, 0.2, 0.16));
    return normalize(b, 0.5);
  },

  /** The letter tube draws Milo in: "shhh-toop!". */
  tubeIn() {
    const b = buffer(0.95);
    noise(b, { dur: 0.62, gain: 0.3, attack: 0.03, decay: 0.32, lowpass: (t) => 1400 + 3400 * t, highpass: 300, seed: 881 });
    tone(b, { at: 0.4, dur: 0.26, freq: (t) => 260 + 1400 * t, gain: 0.42, attack: 0.01, decay: 0.085, partials: [[1, 1], [2, 0.25]] });
    return normalize(b, 0.5);
  },

  /** And pops him out at the other end, with a breath of air. */
  tubeOut() {
    const b = buffer(0.75);
    tone(b, { dur: 0.17, freq: (t) => 300 + 2200 * t, gain: 0.46, attack: 0.005, decay: 0.055, partials: [[1, 1], [2, 0.2]] });
    noise(b, { at: 0.06, dur: 0.55, gain: 0.2, attack: 0.04, decay: 0.15, lowpass: (t) => 3600 - 5000 * t, highpass: 250, seed: 891 });
    bell(b, 0.17, N.G5, 0.12, 0.13);
    return normalize(b, 0.5);
  },

  /** A clockwork toy is wound up: three turns of the key, "trrk, trrk, trrk", and it sets off, ticking, with a sparkle. */
  windup() {
    const b = buffer(1.8);
    [0, 0.27, 0.54].forEach((at, turn) => {
      for (let i = 0; i < 5; i++) tone(b, { at: at + i * 0.036, dur: 0.06, freq: 620 + turn * 90 + i * 18, gain: 0.28, attack: 0.001, decay: 0.012, partials: MARIMBA });
    });
    [0.88, 1.03, 1.18, 1.33].forEach((at, i) => tone(b, { at, dur: 0.07, freq: i % 2 ? 740 : 900, gain: 0.2, attack: 0.001, decay: 0.016, partials: MARIMBA }));
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(b, 0.9 + i * 0.09, f, 0.2, 0.15));
    return normalize(b, 0.55);
  },

  /** A card is laid on the table: a soft slap. */
  card() {
    const b = buffer(0.2);
    noise(b, { dur: 0.13, gain: 0.38, attack: 0.004, decay: 0.028, lowpass: 2600, highpass: 300, seed: 901 });
    tone(b, { dur: 0.12, freq: (t) => 330 - 700 * t, gain: 0.35, attack: 0.002, decay: 0.03, partials: MARIMBA });
    return normalize(b, 0.45);
  },

  /** A robot does one card: a small, round "bip". */
  bip() {
    const b = buffer(0.2);
    tone(b, { dur: 0.15, freq: 392, gain: 0.5, attack: 0.012, release: 0.06, partials: [[1, 1], [2, 0.25], [3, 0.12]] });
    return normalize(b, 0.45);
  },

  /** A robot is home: "bee-boop-beep!", the happiest thing it can say. */
  beepboop() {
    const b = buffer(0.75);
    [[0, 0.13, 523], [0.16, 0.13, 392], [0.33, 0.27, 659]].forEach(([at, dur, f], i) =>
      tone(b, { at, dur, freq: (t) => f * (1 + (i === 2 ? 0.22 * t : 0)), gain: 0.42, attack: 0.014, release: 0.06, partials: [[1, 1], [2, 0.26], [3, 0.12]] }),
    );
    return normalize(b, 0.5);
  },

  /** A brass gear goes on its peg: a clink, with a small wooden knock under it. */
  gear() {
    const b = buffer(0.42);
    tone(b, { dur: 0.34, freq: 700, gain: 0.32, attack: 0.002, decay: 0.06, partials: [[1, 1], [2.4, 0.28], [3.9, 0.07]] });
    tone(b, { at: 0.012, dur: 0.12, freq: 235, gain: 0.36, attack: 0.002, decay: 0.03, partials: MARIMBA });
    return normalize(b, 0.46);
  },

  /** Gordon's handle goes round: a ratchet, "tk-tk-tk-tk", over a low wooden hum. */
  crank() {
    const b = buffer(0.85);
    for (let i = 0; i < 8; i++) tone(b, { at: i * 0.078, dur: 0.06, freq: 500 + (i % 2) * 70, gain: 0.3, attack: 0.001, decay: 0.013, partials: MARIMBA });
    tone(b, { dur: 0.75, freq: (t) => 150 + 30 * t, gain: 0.17, attack: 0.1, release: 0.25, wave: "triangle", partials: [[1, 1], [2, 0.4]] });
    return normalize(b, 0.46);
  },

  /** The bell at the end of the train of gears: one clear ring, made to be counted. */
  cogbell() {
    const b = buffer(0.95);
    bell(b, 0, N.E6, 0.38, 0.16);
    bell(b, 0, N.E5, 0.18, 0.15);
    return normalize(b, 0.6);
  },

  /** The cuckoo of the Gear Works comes out: "cuc-koo, cuc-koo!". */
  cuckoo() {
    const b = buffer(1.2);
    [0, 0.53].forEach((start) =>
      [[0, 0.17, N.E5], [0.21, 0.26, N.C5]].forEach(([at, dur, freq]) =>
        tone(b, { at: start + at, dur, freq, gain: 0.4, attack: 0.022, release: 0.07, partials: [[1, 1], [2, 0.14], [3, 0.06]] }),
      ),
    );
    return normalize(b, 0.46);
  },

  /** A copper link clips into a gap: a springy little "clk". */
  clip() {
    const b = buffer(0.24);
    tone(b, { dur: 0.08, freq: 980, gain: 0.32, attack: 0.001, decay: 0.018, partials: [[1, 1], [2.6, 0.25]] });
    tone(b, { at: 0.035, dur: 0.16, freq: (t) => 460 + 260 * t, gain: 0.36, attack: 0.002, decay: 0.035, partials: MARIMBA });
    return normalize(b, 0.45);
  },

  /** A small switch: "tik". */
  flick() {
    const b = buffer(0.14);
    tone(b, { dur: 0.09, freq: 620, gain: 0.45, attack: 0.001, decay: 0.018, partials: MARIMBA });
    noise(b, { dur: 0.03, gain: 0.1, attack: 0.002, decay: 0.008, lowpass: 3400, highpass: 700, seed: 911 });
    return normalize(b, 0.44);
  },

  /** A big switch, or the lever of a machine: a soft "ka-chunk". */
  lever() {
    const b = buffer(0.42);
    tone(b, { dur: 0.08, freq: 380, gain: 0.28, attack: 0.002, decay: 0.02, partials: MARIMBA });
    tone(b, { at: 0.1, dur: 0.26, freq: (t) => 205 - 200 * t, gain: 0.5, attack: 0.003, decay: 0.055, partials: [[1, 1], [2.3, 0.35], [3.8, 0.1]] });
    noise(b, { at: 0.1, dur: 0.08, gain: 0.14, attack: 0.002, decay: 0.02, lowpass: 1700, highpass: 200, seed: 921 });
    return normalize(b, 0.5);
  },

  /** A spark comes through a place on its way round: a tiny, bright "tsing". */
  spark() {
    const b = buffer(0.3);
    tone(b, { dur: 0.24, freq: N.D5, gain: 0.36, attack: 0.003, decay: 0.05, partials: [[1, 1], [2, 0.4], [3, 0.14]] });
    noise(b, { dur: 0.05, gain: 0.05, attack: 0.004, decay: 0.012, lowpass: 5200, highpass: 2200, seed: 931 });
    return normalize(b, 0.42);
  },

  /** And goes out at one: "fwip", down and gone. */
  fizzle() {
    const b = buffer(0.4);
    tone(b, { dur: 0.32, freq: (t) => 640 * 2 ** (-3.4 * t), gain: 0.36, attack: 0.01, release: 0.12, decay: 0.16, partials: [[1, 1], [2, 0.2]] });
    noise(b, { dur: 0.26, gain: 0.09, attack: 0.02, decay: 0.07, lowpass: 2600, highpass: 700, seed: 941 });
    return normalize(b, 0.42);
  },

  /** Light comes to a mirror: a ring as clear as glass. */
  glint() {
    const b = buffer(0.6);
    tone(b, { dur: 0.55, freq: N.G5, gain: 0.34, attack: 0.012, decay: 0.12, partials: [[1, 1], [2.76, 0.16], [5.4, 0.03]] });
    tone(b, { at: 0.03, dur: 0.5, freq: N.D6, gain: 0.12, attack: 0.02, decay: 0.12 });
    return normalize(b, 0.44);
  },

  /** A flower of glass wakes and opens: a little harp, five strings up. */
  bloom() {
    const b = buffer(1.4);
    [N.C5, N.E5, N.G5, N.B5, N.D6].forEach((f, i) => bell(b, i * 0.085, f, 0.26, 0.19));
    echo(b, 0.14, 0.2);
    return normalize(b, 0.55);
  },

  /** Something rolls off along the belt: "trr-rr-rr", soft and wooden. */
  belt() {
    const b = buffer(0.55);
    for (let i = 0; i < 6; i++) tone(b, { at: i * 0.07, dur: 0.07, freq: 270 + (i % 2) * 40, gain: 0.3 - i * 0.03, attack: 0.004, decay: 0.022, partials: MARIMBA });
    noise(b, { dur: 0.45, gain: 0.12, attack: 0.05, decay: 0.16, lowpass: 900, highpass: 160, seed: 951 });
    return normalize(b, 0.42);
  },

  /** And drops into its box: "plop". */
  plop() {
    const b = buffer(0.32);
    tone(b, { dur: 0.13, freq: (t) => 330 + 900 * t, gain: 0.42, attack: 0.005, decay: 0.045, partials: [[1, 1], [2, 0.18]] });
    tone(b, { at: 0.07, dur: 0.16, freq: 220, gain: 0.3, attack: 0.002, decay: 0.035, partials: MARIMBA });
    return normalize(b, 0.46);
  },

  /** The great clock strikes for a round that is done: four small bells, and a big warm one after them. */
  cityclock() {
    const b = buffer(2.3);
    [N.G5, N.A5, N.E5, N.C6].forEach((f, i) => bell(b, i * 0.17, f, 0.26, 0.17));
    [[N.C4, 0.3], [N.C5, 0.26], [N.G5, 0.08]].forEach(([f, gain]) => tone(b, { at: 0.76, dur: 1.5, freq: f, gain, attack: 0.012, release: 0.4, decay: 0.42, partials: [[1, 1], [2, 0.3], [3, 0.1]] }));
    echo(b, 0.16, 0.14);
    return normalize(b, 0.56);
  },

  /** Esme the dragon's hello: a warm little hum, and three soap bubbles after it, each smaller than the last. */
  burble() {
    const b = buffer(1.05);
    tone(b, {
      dur: 0.44,
      freq: (t) => 148 + 38 * Math.sin((Math.PI * t) / 0.44),
      gain: 0.42,
      attack: 0.06,
      release: 0.16,
      wave: "triangle",
      partials: [[1, 1], [2, 0.55], [3, 0.25], ...SMALL],
      tremolo: { rate: 20, depth: 0.35 },
    });
    [0.47, 0.63, 0.77].forEach((at, i) =>
      tone(b, { at, dur: 0.17, freq: (t) => 400 + i * 150 + 1700 * t, gain: 0.34 - i * 0.05, attack: 0.008, decay: 0.055, partials: [[1, 1], [2, 0.12]] }),
    );
    return normalize(b, 0.5);
  },

  /** Leo the lion's hello: a big, sleepy "aah-room", like a yawn in the sun. */
  aroom() {
    const b = buffer(1.25);
    const fall = (t) => 128 + 78 * Math.sin(Math.min(1, t / 0.55) * Math.PI) - 12 * t;
    // An open "aah" that closes to an "oom".
    tone(b, { dur: 0.64, freq: fall, gain: 0.36, attack: 0.1, release: 0.34, wave: "triangle", partials: [[1, 1], [2, 0.75], [3, 0.5], [4, 0.22], [5, 0.1]], tremolo: { rate: 22, depth: 0.3 } });
    tone(b, { at: 0.4, dur: 0.78, freq: (t) => fall(t + 0.4), gain: 0.4, attack: 0.2, release: 0.4, partials: [[1, 1], [2, 0.4], [3, 0.1]], tremolo: { rate: 22, depth: 0.2 } });
    return normalize(b, 0.55);
  },

  /** Tabitha the tiger's hello: a rolled "prrr-ow!", bright and to the point. */
  prrow() {
    const b = buffer(0.8);
    tone(b, { dur: 0.36, freq: (t) => 215 + 240 * t, gain: 0.36, attack: 0.04, release: 0.06, wave: "triangle", partials: [[1, 1], [2, 0.6], [3, 0.3]], tremolo: { rate: 27, depth: 0.75 } });
    tone(b, {
      at: 0.32,
      dur: 0.4,
      freq: (t) => 330 + 190 * Math.sin(Math.min(1, t / 0.36) * Math.PI * 0.85),
      gain: 0.42,
      attack: 0.03,
      release: 0.2,
      wave: "triangle",
      partials: [[1, 1], [2, 0.5], [3, 0.24], [4, 0.08]],
    });
    return normalize(b, 0.5);
  },

  /** Cordelia the swan's hello: two soft notes on a long neck, "hoo-oop". */
  whoop() {
    const b = buffer(1);
    tone(b, { dur: 0.3, freq: (t) => 392 + 20 * t, gain: 0.36, attack: 0.05, release: 0.1, partials: [[1, 1], [2, 0.3], [3, 0.12]] });
    tone(b, { at: 0.28, dur: 0.56, freq: (t) => 523 + 60 * Math.sin(Math.min(1, t / 0.4) * Math.PI), gain: 0.4, attack: 0.05, release: 0.28, partials: [[1, 1], [2, 0.34], [3, 0.14]], vibrato: { rate: 5, depth: 0.008 } });
    noise(b, { dur: 0.7, gain: 0.03, attack: 0.1, decay: 0.4, lowpass: 1600, highpass: 400, seed: 831 });
    return normalize(b, 0.48);
  },

  /** Percy the peacock's hello: his grand "pee-ow!", made small and round, and his feathers shaken out after it. */
  peeow() {
    const b = buffer(1.05);
    tone(b, {
      dur: 0.5,
      freq: (t) => (t < 0.16 ? 600 + 1500 * t : 840 - 900 * (t - 0.16)),
      gain: 0.36,
      attack: 0.04,
      release: 0.16,
      wave: "triangle",
      partials: [[1, 1], [2, 0.35], [3, 0.14]],
      vibrato: { rate: 7, depth: 0.012 },
    });
    for (let i = 0; i < 7; i++) noise(b, { at: 0.54 + i * 0.05, dur: 0.05, gain: 0.1 - i * 0.008, attack: 0.012, decay: 0.018, lowpass: 3200, highpass: 900, seed: 841 + i });
    return normalize(b, 0.46);
  },

  /** Walter the wolf's hello: the gentlest little "a-woooo" there is. */
  awoo() {
    const b = buffer(1.4);
    tone(b, {
      dur: 1.25,
      freq: (t) => 262 + 130 * Math.min(1, t / 0.35) ** 1.4 - 45 * Math.max(0, t - 0.75),
      gain: 0.42,
      attack: 0.09,
      release: 0.5,
      partials: [[1, 1], [2, 0.22], [3, 0.08]],
      vibrato: { rate: 4.6, depth: 0.01 },
    });
    return normalize(b, 0.46);
  },

  /** Pandora the panda's hello: two whispered bleats, and a hum as she finds her place in the book again. */
  mip() {
    const b = buffer(0.95);
    [0, 0.17].forEach((at, i) =>
      tone(b, { at, dur: 0.12, freq: (t) => 500 + i * 60 - 260 * t, gain: 0.36, attack: 0.018, release: 0.05, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.16]], tremolo: { rate: 30, depth: 0.35 } }),
    );
    tone(b, { at: 0.42, dur: 0.44, freq: (t) => 247 + 30 * Math.sin((Math.PI * t) / 0.44), gain: 0.32, attack: 0.07, release: 0.2, partials: [[1, 1], [2, 0.4], [3, 0.1]] });
    return normalize(b, 0.46);
  },

  /** A sleepy window wakes: two shutters swing open on their wooden hinges, touch the wall, and in comes the light. */
  shutters() {
    const b = buffer(1.75);
    [0, 0.18].forEach((at, i) =>
      tone(b, {
        at,
        dur: 0.4,
        freq: (t) => 250 + i * 40 + 130 * Math.sin((t / 0.4) * Math.PI * 0.8),
        gain: 0.17,
        attack: 0.08,
        release: 0.14,
        wave: "triangle",
        partials: [[1, 1], [2, 0.5], [3, 0.25]],
        tremolo: { rate: 19 + i * 4, depth: 0.55 },
      }),
    );
    [0.5, 0.63].forEach((at, i) => {
      tone(b, { at, dur: 0.12, freq: (t) => 240 - i * 25 - 200 * t, gain: 0.34, attack: 0.004, decay: 0.035, partials: MARIMBA });
      noise(b, { at, dur: 0.05, gain: 0.08, attack: 0.004, decay: 0.012, lowpass: 1500, seed: 851 + i });
    });
    [N.G5, N.C6, N.E6, N.G6].forEach((f, i) => bell(b, 0.82 + i * 0.09, f, 0.22, 0.2));
    echo(b, 0.12, 0.14);
    return normalize(b, 0.55);
  },

  /** Domino greets Milo as he gets up: a low, fluttering breath through her nose. Lower, softer and slower than a whinny. */
  whicker() {
    const b = buffer(1.05);
    let at = 0;
    for (let i = 0; i < 7; i++) {
      const loud = [0.6, 0.85, 1, 0.95, 0.8, 0.6, 0.38][i];
      tone(b, { at, dur: 0.12, freq: (t) => 196 - i * 7 - 90 * t, gain: 0.4 * loud, attack: 0.02, release: 0.05, wave: "triangle", partials: [[1, 1], [2, 0.6], [3, 0.3], [4, 0.12]] });
      noise(b, { at: at + 0.02, dur: 0.09, gain: 0.1 * loud, attack: 0.02, decay: 0.04, lowpass: 900, highpass: 160, seed: 861 + i });
      at += 0.088 + i * 0.009;
    }
    return normalize(b, 0.48);
  },

  /** Two pats on a warm neck. */
  patpat() {
    const b = buffer(0.5);
    [0, 0.2].forEach((at, i) => {
      noise(b, { at, dur: 0.1, gain: 0.34, attack: 0.006, decay: 0.026, lowpass: 720, highpass: 80, seed: 871 + i });
      tone(b, { at, dur: 0.1, freq: (t) => 176 - 420 * t, gain: 0.34, attack: 0.005, decay: 0.03 });
    });
    return normalize(b, 0.42);
  },

  /** A bite of an apple: a small, wet crunch. */
  apple() {
    const b = buffer(0.36);
    [0, 0.035, 0.085, 0.15].forEach((at, i) =>
      noise(b, { at, dur: 0.07, gain: [0.5, 0.36, 0.26, 0.16][i], attack: 0.005, decay: 0.016, lowpass: 3000 - i * 300, highpass: 500, seed: 881 + i }),
    );
    tone(b, { at: 0.02, dur: 0.12, freq: (t) => 240 - 500 * t, gain: 0.18, attack: 0.008, decay: 0.03 });
    return normalize(b, 0.42);
  },

  /** One of Domino's hooves on soft ground: a small, hollow "clop". Her walk is four of them to a stride, her trot two and two together. */
  hoof() {
    const b = buffer(0.16);
    clop(b, 0, 330, 0.5, 891);
    return normalize(b, 0.4);
  },

  /** A whole stride of her canter, "da-da-dum": one foot, two together, one; and then for a moment none. */
  hoofcanter() {
    const b = buffer(0.36);
    clop(b, 0, 300, 0.34, 901);
    clop(b, 0.083, 345, 0.36, 903);
    clop(b, 0.166, 262, 0.52, 905);
    return normalize(b, 0.42);
  },

  /** A whole stride of her gallop, "da-dum, da-dum": four quick feet, and all of them off the ground. */
  hoofgallop() {
    const b = buffer(0.34);
    clop(b, 0, 292, 0.36, 911);
    clop(b, 0.042, 250, 0.46, 913);
    clop(b, 0.113, 312, 0.38, 915);
    clop(b, 0.155, 238, 0.52, 917);
    return normalize(b, 0.44);
  },

  /** She comes down from a leap: two soft thuds, her front feet and then her hind. */
  hoofland() {
    const b = buffer(0.42);
    [0, 0.11].forEach((at, i) => {
      tone(b, { at, dur: 0.18, freq: (t) => 165 - i * 22 - 330 * t, gain: 0.55, attack: 0.005, decay: 0.05, partials: [[1, 1], [2.1, 0.22]] });
      noise(b, { at, dur: 0.1, gain: 0.26, attack: 0.005, decay: 0.028, lowpass: 900, highpass: 70, seed: 921 + i });
    });
    return normalize(b, 0.5);
  },

  /** Esme's bubble closes round Milo and lifts: a round, wobbling "wooo-oop", with a glint on top. */
  bubbleon() {
    const b = buffer(1.2);
    tone(b, { dur: 0.75, freq: (t) => 240 + 330 * (t / 0.75) ** 1.6, gain: 0.42, attack: 0.09, release: 0.2, partials: [[1, 1], [2, 0.25], [3, 0.06]], vibrato: { rate: 8, depth: 0.05 } });
    [N.D6, N.G6, N.B6].forEach((f, i) => bell(b, 0.6 + i * 0.07, f, 0.12, 0.16));
    return normalize(b, 0.48);
  },

  /** The bubble pops as softly as a bubble can, and its drops fall round about. */
  bubbleoff() {
    const b = buffer(0.8);
    tone(b, { dur: 0.09, freq: (t) => 760 - 5200 * t, gain: 0.45, attack: 0.005, decay: 0.03 });
    noise(b, { dur: 0.08, gain: 0.14, attack: 0.005, decay: 0.02, lowpass: 2600, highpass: 400, seed: 931 });
    [0.12, 0.21, 0.32, 0.46].forEach((at, i) =>
      tone(b, { at, dur: 0.1, freq: (t) => [980, 780, 1130, 880][i] + 2300 * t, gain: 0.16 - i * 0.025, attack: 0.005, decay: 0.03 }),
    );
    return normalize(b, 0.48);
  },

  /** One of the castle's games is finished: two small horns from the gate tower, soft and a little proud. */
  herald() {
    const b = buffer(1.35);
    const horn = (at, dur, freq, gain) =>
      tone(b, { at, dur, freq, gain, attack: 0.03, release: 0.09, wave: "triangle", partials: [[1, 1], [2, 0.55], [3, 0.32], [4, 0.14], [5, 0.06]], vibrato: dur > 0.3 ? { rate: 5, depth: 0.006 } : null });
    [[0, 0.13, N.G4], [0.16, 0.13, N.B4], [0.32, 0.2, N.D5], [0.56, 0.6, N.G5]].forEach(([at, dur, f], i) => {
      horn(at, dur, f, 0.32);
      horn(at, dur, [N.D4, N.G4, N.B4, N.D5][i], 0.2);
    });
    echo(b, 0.15, 0.16);
    return normalize(b, 0.5);
  },

  /** A hop on to a stepping stone: a round "tock", still a little wet. The game plays it higher for each letter of the word. */
  stone() {
    const b = buffer(0.4);
    tone(b, { dur: 0.3, freq: N.D5, gain: 0.44, attack: 0.004, decay: 0.07, partials: MARIMBA });
    tone(b, { dur: 0.1, freq: (t) => 196 - 300 * t, gain: 0.3, attack: 0.004, decay: 0.03 });
    tone(b, { at: 0.07, dur: 0.1, freq: (t) => 900 + 2600 * t, gain: 0.09, attack: 0.006, decay: 0.03 });
    return normalize(b, 0.48);
  },

  /** A banner runs up its rope and opens in the wind: the rope through its ring, and a soft flap. */
  unroll() {
    const b = buffer(0.7);
    [0, 0.08, 0.16].forEach((at, i) => noise(b, { at, dur: 0.08, gain: 0.16, attack: 0.02, decay: 0.03, lowpass: 1500 + i * 350, highpass: 500, seed: 941 + i }));
    noise(b, { at: 0.26, dur: 0.34, gain: 0.5, attack: 0.03, decay: 0.08, lowpass: (t) => 1500 - 2200 * t, highpass: 110, seed: 951 });
    noise(b, { at: 0.4, dur: 0.2, gain: 0.26, attack: 0.02, decay: 0.05, lowpass: 900, highpass: 90, seed: 953 });
    return normalize(b, 0.45);
  },

  /** Fingers drawn up over a small harp: a verse, a story or a shelf is whole. */
  harp() {
    const b = buffer(1.5);
    [N.G4, N.B4, N.D5, N.G5, N.B5, N.D6].forEach((f, i) => pluck(b, { at: i * 0.06, dur: 1.1, freq: f, gain: 0.4, damp: 0.9965, bright: 0.45, seed: 961 + i }));
    echo(b, 0.13, 0.14);
    return normalize(b, 0.5);
  },

  /** A page is turned: it lifts, sweeps over, and lies down. */
  page() {
    const b = buffer(0.5);
    noise(b, { dur: 0.34, gain: 0.4, attack: 0.1, decay: 0.13, lowpass: (t) => 1100 + 1300 * Math.sin(Math.min(1, t / 0.3) * Math.PI), highpass: 450, seed: 971 });
    noise(b, { at: 0.3, dur: 0.1, gain: 0.26, attack: 0.008, decay: 0.026, lowpass: 900, highpass: 120, seed: 973 });
    return normalize(b, 0.4);
  },

  /** A book slides home on the shelf, and stands. */
  shelve() {
    const b = buffer(0.45);
    noise(b, { dur: 0.16, gain: 0.3, attack: 0.006, decay: 0.05, lowpass: 1400, highpass: 250, seed: 981 });
    tone(b, { at: 0.06, dur: 0.18, freq: (t) => 208 - 160 * t, gain: 0.5, attack: 0.004, decay: 0.045, partials: [[1, 1], [2.3, 0.3], [4.1, 0.08]] });
    noise(b, { at: 0.06, dur: 0.06, gain: 0.14, attack: 0.004, decay: 0.016, lowpass: 1300, seed: 983 });
    return normalize(b, 0.48);
  },

  // --- Lantern Fair ---

  /** Vera the bat's hello: two soft little chirrups, then her wings flutter shut like an umbrella, and a warm "mm". */
  flit() {
    const b = buffer(1);
    [0, 0.15].forEach((at, i) =>
      tone(b, { at, dur: 0.11, freq: (t) => 1120 + i * 140 - 2100 * t, gain: 0.32, attack: 0.014, release: 0.045, partials: [[1, 1], [2, 0.15]] }),
    );
    for (let i = 0; i < 5; i++) {
      noise(b, { at: 0.34 + i * 0.075, dur: 0.075, gain: 1.1 - i * 0.12, attack: 0.02, decay: 0.03, lowpass: 1500 - i * 130, highpass: 220, seed: 811 + i });
    }
    tone(b, { at: 0.73, dur: 0.24, freq: 311, gain: 0.26, attack: 0.05, release: 0.12, partials: [[1, 1], [2, 0.4], [3, 0.12]] });
    return normalize(b, 0.48);
  },

  /** Paco the pangolin's hello: his scales settle one after the other like a shaken pine cone, then a snuffly "hm!". */
  skitter() {
    const b = buffer(0.85);
    [0, 0.05, 0.09, 0.15, 0.2, 0.27, 0.34].forEach((at, i) =>
      tone(b, { at, dur: 0.06, freq: [880, 1040, 790, 930, 700, 820, 620][i], gain: 0.32 - i * 0.02, attack: 0.002, decay: 0.014, partials: MARIMBA }),
    );
    tone(b, { at: 0.48, dur: 0.28, freq: (t) => 290 + 260 * t, gain: 0.42, attack: 0.03, release: 0.11, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.2]] });
    return normalize(b, 0.48);
  },

  /** Posy the possum's hello: three soft clicks of the tongue, "tut-tut-tut", and a purring little trill that goes up. */
  tutut() {
    const b = buffer(0.85);
    [0, 0.13, 0.26].forEach((at, i) => {
      tone(b, { at, dur: 0.06, freq: 900 + i * 70, gain: 0.36, attack: 0.002, decay: 0.015, partials: MARIMBA });
      noise(b, { at, dur: 0.03, gain: 0.08, attack: 0.003, decay: 0.008, lowpass: 3000, highpass: 600, seed: 821 + i });
    });
    tone(b, { at: 0.42, dur: 0.36, freq: (t) => 440 + 420 * t, gain: 0.38, attack: 0.04, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.35], [3, 0.12]], tremolo: { rate: 26, depth: 0.5 } });
    return normalize(b, 0.48);
  },

  /** Kiri the kiwi's hello: she whistles her own name, "kee-wee, kee-wee", each one rising. */
  keewee() {
    const b = buffer(1.2);
    [0, 0.46].forEach((at, i) => {
      tone(b, { at, dur: 0.11, freq: 820 + i * 60, gain: 0.3, attack: 0.02, release: 0.045, partials: [[1, 1], [2, 0.14]] });
      tone(b, { at: at + 0.13, dur: 0.26, freq: (t) => 940 + i * 60 + 1300 * t, gain: 0.34, attack: 0.03, release: 0.12, partials: [[1, 1], [2, 0.12]] });
    });
    echo(b, 0.1, 0.12);
    return normalize(b, 0.46);
  },

  /** Tulip the tapir's hello: one long, soft whistle through her long nose, up and over and down, "wheee-oo". */
  wheeoo() {
    const b = buffer(0.95);
    tone(b, {
      dur: 0.82,
      freq: (t) => 560 + 420 * Math.sin(Math.min(1, t / 0.82) * Math.PI) ** 1.3 - 60 * t,
      gain: 0.4,
      attack: 0.08,
      release: 0.25,
      partials: [[1, 1], [2, 0.16], [3, 0.05]],
      vibrato: { rate: 5.5, depth: 0.012 },
    });
    noise(b, { dur: 0.7, gain: 0.035, attack: 0.1, decay: 0.3, lowpass: 2200, highpass: 700, seed: 827 });
    return normalize(b, 0.46);
  },

  /** Wallace the wombat's hello: a low "hrm", and a cosy chuckle after it, "huh-huh-huh". */
  chortle() {
    const b = buffer(1.05);
    const DEEP = [[1, 1], [2, 0.65], [3, 0.35], [4, 0.14]];
    tone(b, { dur: 0.3, freq: (t) => 178 - 40 * t, gain: 0.46, attack: 0.04, release: 0.12, wave: "triangle", partials: DEEP, tremolo: { rate: 21, depth: 0.4 } });
    [0.42, 0.57, 0.72].forEach((at, i) =>
      tone(b, { at, dur: 0.12, freq: (t) => 236 - i * 18 - 180 * t, gain: 0.44 - i * 0.05, attack: 0.018, release: 0.05, wave: "triangle", partials: DEEP }),
    );
    return normalize(b, 0.52);
  },

  /** Nina the nightingale's hello, a scrap of her song: a whistle that swells, "tioo, tioo", a bubbling run, and a flourish up. */
  warble() {
    const b = buffer(1.6);
    const PIPE = [[1, 1], [2, 0.1]];
    [0, 0.24].forEach((at) => tone(b, { at, dur: 0.2, freq: (t) => 1240 - 700 * t, gain: 0.3, attack: 0.07, release: 0.06, partials: PIPE }));
    for (let i = 0; i < 6; i++) {
      tone(b, { at: 0.5 + i * 0.062, dur: 0.055, freq: (t) => (i % 2 ? 1040 : 900) + 1900 * t, gain: 0.26, attack: 0.008, release: 0.018, partials: PIPE });
    }
    [N.G5, N.B5, N.D6].forEach((f, i) => tone(b, { at: 0.9 + i * 0.075, dur: i === 2 ? 0.2 : 0.075, freq: f, gain: 0.3, attack: 0.012, release: i === 2 ? 0.12 : 0.02, partials: PIPE, vibrato: { rate: 7, depth: 0.01 } }));
    echo(b, 0.11, 0.14);
    return normalize(b, 0.46);
  },

  /** Puff, puff, puff goes the pump; the soft animal plumps up, wobbles on its feet, and is ready to be bounced on. */
  inflate() {
    const b = buffer(1.9);
    [0, 0.3, 0.6].forEach((at, i) => {
      noise(b, { at, dur: 0.25, gain: 0.85, attack: 0.08, decay: 0.1, lowpass: 1000 + i * 350, highpass: 200, seed: 831 + i });
      tone(b, { at: at + 0.02, dur: 0.25, freq: (t) => 190 + i * 55 + 240 * t, gain: 0.34, attack: 0.06, release: 0.09, partials: [[1, 1], [2, 0.3], [3, 0.1]] });
    });
    tone(b, { at: 0.93, dur: 0.5, freq: (t) => 350 * (1 + 0.16 * Math.sin(TAU * 8.5 * t) * Math.exp(-t / 0.18)), gain: 0.42, attack: 0.012, decay: 0.17, partials: [[1, 1], [2, 0.25]] });
    [N.G5, N.B5, N.D6].forEach((f, i) => bell(b, 1.1 + i * 0.08, f, 0.24, 0.13));
    return normalize(b, 0.55);
  },

  /** Milo steps into his big airy ball: its round door flaps to, and the ball gives two springy wobbles. */
  ballin() {
    const b = buffer(0.8);
    noise(b, { dur: 0.17, gain: 0.9, attack: 0.05, decay: 0.06, lowpass: (t) => 800 + 7000 * t, highpass: 260, seed: 841 });
    [[0.18, 165, 0.6], [0.43, 205, 0.38]].forEach(([at, freq, gain]) =>
      tone(b, { at, dur: 0.32, freq: (t) => freq + 130 * Math.exp(-t / 0.05), gain, attack: 0.01, decay: 0.09, partials: [[1, 1], [2, 0.5], [3, 0.24], [4, 0.1]] }),
    );
    return normalize(b, 0.5);
  },

  /** And out again: the ball springs up behind him, once, and its door flaps to. */
  ballout() {
    const b = buffer(0.7);
    tone(b, { dur: 0.34, freq: (t) => 195 + 130 * Math.exp(-t / 0.05), gain: 0.55, attack: 0.01, decay: 0.1, partials: [[1, 1], [2, 0.5], [3, 0.24], [4, 0.1]] });
    noise(b, { at: 0.3, dur: 0.2, gain: 0.8, attack: 0.04, decay: 0.06, lowpass: (t) => 2100 - 6000 * t, highpass: 260, seed: 843 });
    return normalize(b, 0.46);
  },

  /** The fair's little barrel organ plays a flourish, "ta-ra-ra, ta-raaa!": a game is finished, or the carousel sets off. */
  organ() {
    const b = buffer(2);
    const pipe = (at, dur, freq, gain) =>
      tone(b, { at, dur, freq, gain, attack: 0.022, release: 0.08, partials: [[1, 1], [2, 0.42], [3, 0.16], [4, 0.1]], tremolo: { rate: 6.5, depth: 0.14 } });
    [[0, 0.15, N.D5], [0.17, 0.15, N.G5], [0.34, 0.17, N.B5], [0.6, 0.15, N.A5], [0.77, 0.95, N.G5]].forEach(([at, dur, freq]) => pipe(at, dur, freq, 0.3));
    // The chord under it, and the small bells of the organ's front on top.
    [N.G4, N.B4, N.D5].forEach((freq) => pipe(0, 0.4, freq, 0.085));
    [N.G4, N.B4, N.D5].forEach((freq) => pipe(0.77, 0.95, freq, 0.1));
    [N.G5, N.B5, N.D6].forEach((freq, i) => bell(b, 0.79 + i * 0.09, freq, 0.13, 0.2));
    return normalize(b, 0.5);
  },

  /** A little chain winds something up or down, "tk-tk-tk-tk": the coaster's start, and the basket in the tower. */
  ratchet() {
    const b = buffer(0.5);
    for (let i = 0; i < 5; i++) {
      tone(b, { at: i * 0.08, dur: 0.07, freq: 500 + i * 30, gain: 0.4, attack: 0.002, decay: 0.017, partials: MARIMBA });
      noise(b, { at: i * 0.08, dur: 0.04, gain: 0.09, attack: 0.003, decay: 0.01, lowpass: 2400, highpass: 400, seed: 851 + i });
    }
    return normalize(b, 0.42);
  },

  /** The little car rolls off along its wooden track: its wheels knock over the boards, quicker and quicker, and away. */
  trundle() {
    const b = buffer(1.8);
    let at = 0;
    for (let i = 0; at < 1.6; i++) {
      const fade = Math.min(1, (1.75 - at) / 0.8);
      tone(b, { at, dur: 0.08, freq: i % 2 ? 252 : 214, gain: 0.34 * fade, attack: 0.004, decay: 0.024, partials: [[1, 1], [2.4, 0.55], [4.1, 0.22]] });
      at += Math.max(0.075, 0.18 - i * 0.012);
    }
    noise(b, { dur: 1.7, gain: 0.4, attack: 0.35, decay: 0.7, lowpass: 420, highpass: 90, seed: 861 });
    return normalize(b, 0.5);
  },

  /** A soft push, "tup", and a ball rolls away over the felt. */
  putt() {
    const b = buffer(0.75);
    tone(b, { dur: 0.1, freq: (t) => 400 - 900 * t, gain: 0.5, attack: 0.003, decay: 0.028, partials: MARIMBA });
    noise(b, { at: 0.05, dur: 0.65, gain: 1.1, attack: 0.09, decay: 0.24, lowpass: 620, highpass: 130, seed: 871 });
    return normalize(b, 0.45);
  },

  /** The ball drops into its hole and rattles round the cup, "clop, lop-op-op". */
  holed() {
    const b = buffer(0.6);
    [0, 0.14, 0.235, 0.3, 0.345].forEach((at, i) =>
      tone(b, { at, dur: 0.13, freq: (t) => 320 + 26 * i - 220 * t, gain: 0.5 * 0.68 ** i, attack: 0.003, decay: 0.036, partials: [[1, 1], [2.1, 0.5], [3.4, 0.2]] }),
    );
    return normalize(b, 0.5);
  },

  /** A wooden hoop drops over a peg and spins down it: knocks that come quicker and quicker, and softer and softer. */
  hoopla() {
    const b = buffer(0.8);
    let at = 0;
    let gap = 0.12;
    for (let i = 0; i < 10; i++) {
      tone(b, { at, dur: 0.09, freq: i % 2 ? 640 : 570, gain: 0.46 * 0.8 ** i, attack: 0.002, decay: 0.022, partials: [[1, 1], [2.7, 0.24], [5.1, 0.04]] });
      at += gap;
      gap *= 0.84;
    }
    return normalize(b, 0.46);
  },

  /** The big wheel has gone a quarter of the way: a soft wooden "clonk" with a bell's note in it. */
  quarter() {
    const b = buffer(0.8);
    tone(b, { dur: 0.13, freq: (t) => 235 - 280 * t, gain: 0.38, attack: 0.004, decay: 0.036, partials: [[1, 1], [2.4, 0.3]] });
    bell(b, 0.015, N.G4, 0.34, 0.15);
    return normalize(b, 0.5);
  },

  // --- Skylark Airfield ---

  /** Suki the sugar glider's hello: a long "whee", down as she glides, and a quick, rolled little "chirr-up!". */
  chirrup() {
    const b = buffer(0.95);
    tone(b, { dur: 0.36, freq: (t) => 1330 - 560 * (t / 0.36) ** 0.8, gain: 0.32, attack: 0.045, release: 0.1, partials: [[1, 1], [2, 0.13]], vibrato: { rate: 6, depth: 0.012 } });
    tone(b, { at: 0.43, dur: 0.17, freq: 1080, gain: 0.34, attack: 0.012, release: 0.04, partials: [[1, 1], [2, 0.18]], tremolo: { rate: 31, depth: 0.75 } });
    tone(b, { at: 0.61, dur: 0.13, freq: (t) => 1180 + 4200 * t, gain: 0.34, attack: 0.012, release: 0.05, partials: [[1, 1], [2, 0.12]] });
    echo(b, 0.09, 0.12);
    return normalize(b, 0.46);
  },

  /** Amelia the goose's hello: "a-honk, a-honk!", through her nose, and very pleased to see you. */
  ahonk() {
    const b = buffer(1.05);
    const NOSE = [[1, 0.8], [2, 1], [3, 0.6], [4, 0.22], [5, 0.1]];
    [0, 0.46].forEach((at, i) => {
      const up = 1 + i * 0.07;
      tone(b, { at, dur: 0.1, freq: 262 * up, gain: 0.24, attack: 0.02, release: 0.035, wave: "triangle", partials: NOSE });
      // The honk breaks upwards, as a goose's voice does, and comes down again at its end.
      tone(b, { at: at + 0.11, dur: 0.24, freq: (t) => up * (392 + 60 * Math.sin(Math.min(1, t / 0.24) * Math.PI) - 90 * (t / 0.24) ** 3), gain: 0.36, attack: 0.018, release: 0.08, wave: "triangle", partials: NOSE, tremolo: { rate: 34, depth: 0.18 } });
    });
    return normalize(b, 0.46);
  },

  /** Marco the macaw's hello: "ara, ara!", with an r that rolls, the second one higher. */
  ara() {
    const b = buffer(1);
    const BEAK = [[1, 1], [2, 0.6], [3, 0.34], [4, 0.14]];
    [0, 0.45].forEach((at, i) => {
      const up = 1 + i * 0.14;
      tone(b, { at, dur: 0.13, freq: (t) => up * (560 - 300 * t), gain: 0.36, attack: 0.018, release: 0.03, wave: "triangle", partials: BEAK });
      tone(b, { at: at + 0.12, dur: 0.1, freq: up * 500, gain: 0.32, attack: 0.012, release: 0.02, wave: "triangle", partials: BEAK, tremolo: { rate: 38, depth: 0.85 } });
      tone(b, { at: at + 0.21, dur: 0.2, freq: (t) => up * (690 - 700 * t), gain: 0.38, attack: 0.018, release: 0.08, wave: "triangle", partials: BEAK });
      noise(b, { at: at + 0.12, dur: 0.26, gain: 0.06, attack: 0.03, decay: 0.12, lowpass: 2600, highpass: 700, seed: 901 + i });
    });
    return normalize(b, 0.46);
  },

  /** Stefan the stork's hello: he throws back his head and clatters with his long beak, quicker and quicker, and once more. */
  clatter() {
    const b = buffer(1.15);
    const run = (from, count, seed) => {
      let at = from;
      for (let i = 0; i < count; i++) {
        const along = i / (count - 1);
        const loud = 0.45 + 0.55 * Math.sin(along * Math.PI);
        tone(b, { at, dur: 0.07, freq: 760 + 130 * Math.sin(along * Math.PI) + (i % 2) * 36, gain: 0.42 * loud, attack: 0.0025, decay: 0.017, partials: [[1, 1], [2.6, 0.3], [4.3, 0.06]] });
        noise(b, { at, dur: 0.025, gain: 0.12 * loud, attack: 0.002, decay: 0.007, lowpass: 3000, highpass: 700, seed: seed + i });
        at += 0.076 - 0.034 * Math.sin(along * Math.PI);
      }
    };
    run(0, 9, 911);
    run(0.56, 9, 921);
    return normalize(b, 0.46);
  },

  /** Quinn the quokka's hello: "skippity-hop!", three small steps and a hop up. */
  skippity() {
    const b = buffer(0.75);
    [[0, 760], [0.1, 880], [0.2, 800]].forEach(([at, freq]) =>
      tone(b, { at, dur: 0.08, freq: (t) => freq + 900 * t, gain: 0.34, attack: 0.012, release: 0.03, wave: "triangle", partials: [[1, 1], [2, 0.35], [3, 0.1]] }),
    );
    tone(b, { at: 0.37, dur: 0.22, freq: (t) => 720 + 680 * (t / 0.22) ** 0.7, gain: 0.4, attack: 0.018, release: 0.09, wave: "triangle", partials: [[1, 1], [2, 0.3], [3, 0.1]] });
    return normalize(b, 0.46);
  },

  /** Yasmin the yak's hello: two deep, woolly hums, "hrumm, hrumm", with a purr in them. */
  hrumm() {
    const b = buffer(1.25);
    const WOOL = [[1, 0.8], [2, 1], [3, 0.6], [4, 0.3], [5, 0.5], [7, 0.4], [9, 0.2]];
    [[0, 0.44, 122], [0.56, 0.54, 134]].forEach(([at, dur, freq], i) => {
      noise(b, { at, dur: 0.12, gain: 0.16, attack: 0.04, decay: 0.05, lowpass: 900, highpass: 160, seed: 931 + i });
      tone(b, { at: at + 0.04, dur, freq: (t) => freq * (1 + 0.1 * Math.sin((t / dur) * Math.PI)), gain: 0.4, attack: 0.07, release: 0.18, wave: "triangle", partials: WOOL, tremolo: { rate: 19, depth: 0.42 } });
    });
    return normalize(b, 0.52);
  },

  /** Rufus the rhino's hello: two soft, windy snorts through his big nose, "snff, snff", and a contented "mm". */
  snorfle() {
    const b = buffer(1.15);
    [0, 0.27].forEach((at, i) => {
      noise(b, { at, dur: 0.22, gain: 0.95, attack: 0.03, decay: 0.07, lowpass: (t) => 1500 - 3600 * t, highpass: 150, seed: 941 + i });
      tone(b, { at, dur: 0.19, freq: (t) => 142 - 170 * t, gain: 0.36, attack: 0.025, release: 0.08, wave: "triangle", partials: [[1, 1], [2, 0.8], [3, 0.45], [4, 0.4], [6, 0.7], [8, 0.4]], tremolo: { rate: 33, depth: 0.5 } });
    });
    tone(b, { at: 0.63, dur: 0.42, freq: (t) => 165 + 30 * Math.sin((t / 0.42) * Math.PI), gain: 0.34, attack: 0.08, release: 0.18, wave: "triangle", partials: [[1, 0.9], [2, 0.9], [3, 0.4], [4, 0.35], [6, 0.4]] });
    return normalize(b, 0.52);
  },

  /** A breath on a pinwheel: its petals tick round, quicker and quicker, till they whirr, and it glitters in the sun. */
  pinwheel() {
    const b = buffer(1.7);
    noise(b, { dur: 0.42, gain: 0.8, attack: 0.12, decay: 0.16, lowpass: 1500, highpass: 350, seed: 951 });
    let at = 0.16;
    for (let i = 0; at < 1.25; i++) {
      const loud = Math.min(1, i / 4) * Math.min(1, (1.35 - at) / 0.5);
      tone(b, { at, dur: 0.05, freq: 620 + (i % 4) * 45, gain: 0.26 * loud, attack: 0.004, decay: 0.014, partials: [[1, 1], [2.5, 0.25]] });
      noise(b, { at, dur: 0.05, gain: 0.34 * loud, attack: 0.012, decay: 0.018, lowpass: 2200, highpass: 500, seed: 953 + i });
      at += Math.max(0.05, 0.15 - i * 0.012);
    }
    [N.G5, N.C6, N.E6].forEach((f, i) => bell(b, 0.86 + i * 0.09, f, 0.26, 0.18));
    echo(b, 0.12, 0.14);
    return normalize(b, 0.52);
  },

  /** Milo starts Buttercup up: her propeller swings round, "whup, whup", quicker and quicker, and she begins to purr. */
  propUp() {
    const b = buffer(1.6);
    let at = 0;
    for (let i = 0; at < 1.1; i++) {
      noise(b, { at, dur: 0.12, gain: 0.75 - 0.3 * Math.min(1, at), attack: 0.03, decay: 0.035, lowpass: 800 + 500 * at, highpass: 140, seed: 961 + i });
      at += Math.max(0.07, 0.22 - i * 0.024);
    }
    tone(b, {
      at: 0.3,
      dur: 1.25,
      freq: (t) => 72 + 33 * (1 - Math.exp(-t / 0.4)),
      gain: 0.36,
      attack: 0.4,
      release: 0.4,
      wave: "triangle",
      partials: [[1, 1], [2, 0.8], [3, 0.5], [4, 0.3], [5, 0.12]],
      tremolo: { rate: 14, depth: 0.4 },
    });
    return normalize(b, 0.5);
  },

  /** And off again as he climbs out: the purr runs down, and the propeller swings slower and slower, and stands. */
  propDown() {
    const b = buffer(1.5);
    tone(b, { dur: 0.75, freq: (t) => 105 - 58 * (t / 0.75), gain: 0.36, attack: 0.03, release: 0.4, wave: "triangle", partials: [[1, 1], [2, 0.8], [3, 0.5], [4, 0.3], [5, 0.12]], tremolo: { rate: 13, depth: 0.4 } });
    let at = 0.12;
    for (let i = 0; i < 7; i++) {
      noise(b, { at, dur: 0.14, gain: 0.7 - i * 0.075, attack: 0.035, decay: 0.04, lowpass: 1200 - i * 110, highpass: 140, seed: 975 + i });
      at += 0.09 + i * 0.034;
    }
    return normalize(b, 0.46);
  },

  /** Her wheels leave the grass: the air takes her, with a rush that rises. */
  takeoff() {
    const b = buffer(1.5);
    noise(b, { dur: 1.4, gain: 1.1, attack: 0.5, decay: 0.55, lowpass: (t) => 300 + 900 * Math.min(1, t / 0.9), highpass: 150, seed: 981 });
    tone(b, { at: 0.1, dur: 1.1, freq: (t) => 196 * 2 ** (1.17 * Math.min(1, t / 0.9)), gain: 0.15, attack: 0.3, release: 0.45, partials: [[1, 1], [2, 0.5], [3, 0.16]] });
    return normalize(b, 0.46);
  },

  /** And touch it again: two soft little "pup"s, one wheel after the other, and she rolls on over the grass. */
  touchdown() {
    const b = buffer(0.95);
    [0, 0.085].forEach((at, i) => {
      tone(b, { at, dur: 0.12, freq: (t) => 215 - i * 18 - 420 * t, gain: 0.5 - i * 0.1, attack: 0.005, decay: 0.036, partials: [[1, 1], [2.2, 0.32]] });
      noise(b, { at, dur: 0.06, gain: 0.22, attack: 0.008, decay: 0.018, lowpass: 900, highpass: 200, seed: 985 + i });
    });
    noise(b, { at: 0.1, dur: 0.8, gain: 1, attack: 0.07, decay: 0.22, lowpass: (t) => 420 - 260 * t, highpass: 90, seed: 987 });
    return normalize(b, 0.5);
  },

  /** Up, over and round goes Buttercup, and a slide whistle with her: highest at the top, and home where it began. */
  looping() {
    const b = buffer(1.95);
    // As high as she is in the loop, which she sets out on gently and comes gently out of.
    const high = (t) => {
      const way = Math.min(1, t / 1.8);
      return (1 - Math.cos(TAU * way * way * (3 - 2 * way))) / 2;
    };
    tone(b, { dur: 1.85, freq: (t) => 466 * 2 ** (1.25 * high(t)), gain: 0.36, attack: 0.09, release: 0.22, partials: [[1, 1], [2, 0.12], [3, 0.04]], vibrato: { rate: 5.5, depth: 0.012 } });
    noise(b, { dur: 1.8, gain: 0.2, attack: 0.5, decay: 1.1, lowpass: (t) => 700 + 1300 * high(t), highpass: 250, seed: 991 });
    // One long whistle carries further than anything short of the same height.
    return normalize(b, 0.32);
  },

  /** A soft gust of wind, "hoooo": the one that turns her round at the edge of the sky, and the big fan's. */
  gust() {
    const b = buffer(1.5);
    const swell = (t) => Math.sin(Math.min(1, t / 1.4) * Math.PI);
    noise(b, { dur: 1.45, gain: 1.5, attack: 0.45, decay: 0.6, lowpass: (t) => 260 + 420 * swell(t), highpass: 130, seed: 993 });
    // The wind hums along a little, as it does round a corner.
    tone(b, { at: 0.08, dur: 1.25, freq: (t) => 300 + 150 * swell(t), gain: 0.1, attack: 0.45, release: 0.55, partials: [[1, 1], [2, 0.3]], vibrato: { rate: 3.5, depth: 0.03 } });
    return normalize(b, 0.46);
  },

  /** Milo's parachute opens, "fwup-pup!", and the air rushes softly past it as he floats. */
  chute() {
    const b = buffer(2.4);
    [[0, 0.95, 0.055], [0.1, 0.5, 0.035]].forEach(([at, gain, decay], i) => {
      noise(b, { at, dur: 0.26, gain: gain * 1.4, attack: 0.022, decay, lowpass: 560 - i * 120, highpass: 100, seed: 995 + i });
      tone(b, { at: at + 0.01, dur: 0.16, freq: (t) => 190 - i * 20 - 340 * t, gain: 0.34 - i * 0.14, attack: 0.012, decay: 0.045, partials: [[1, 1], [2, 0.3]] });
    });
    noise(b, { at: 0.12, dur: 2.2, gain: 1, attack: 0.3, decay: 0.75, lowpass: (t) => 520 - 110 * t, highpass: 200, seed: 997 });
    return normalize(b, 0.5);
  },

  /** She flies through a gold ring: it rings all round, light and bright, and a breath of wind pushes her on. */
  skyring() {
    const b = buffer(1.05);
    const Eb5 = note(6);
    tone(b, { dur: 0.95, freq: Eb5, gain: 0.34, attack: 0.004, decay: 0.24, release: 0.1, partials: [[1, 1], [2, 0.34], [3.01, 0.16], [5.02, 0.05]] });
    // A second hoop a hair off the first, so that it shimmers.
    tone(b, { at: 0.012, dur: 0.9, freq: Eb5 * 1.006, gain: 0.16, attack: 0.006, decay: 0.3, release: 0.1, partials: [[1, 1], [2, 0.3]] });
    noise(b, { dur: 0.5, gain: 0.24, attack: 0.07, decay: 0.13, lowpass: 2300, highpass: 500, seed: 1001 });
    return normalize(b, 0.46);
  },

  /** She flies through a puff of cloud: "poff", and it sings its note, round and soft. */
  skypuff() {
    const b = buffer(0.8);
    noise(b, { dur: 0.2, gain: 0.55, attack: 0.02, decay: 0.05, lowpass: 1100, highpass: 160, seed: 1003 });
    tone(b, { at: 0.02, dur: 0.62, freq: N.B5, gain: 0.34, attack: 0.022, decay: 0.24, release: 0.14, partials: [[1, 1], [2, 0.2], [3, 0.05]], vibrato: { rate: 5.5, depth: 0.006 } });
    echo(b, 0.11, 0.14);
    return normalize(b, 0.42);
  },

  /** A parcel comes down on a lawn: a soft, round "pomp", and its paper rustles. */
  pomp() {
    const b = buffer(0.45);
    tone(b, { dur: 0.24, freq: (t) => 128 + 90 * Math.exp(-t / 0.03), gain: 0.55, attack: 0.007, decay: 0.06, partials: [[1, 1], [2, 0.5], [3, 0.2]] });
    [0.02, 0.09, 0.14].forEach((at, i) => noise(b, { at, dur: 0.07, gain: 0.16 - i * 0.04, attack: 0.008, decay: 0.018, lowpass: 3000, highpass: 900, seed: 1005 + i }));
    return normalize(b, 0.5);
  },

  /** Quinn's old camera: "cli-clack", and the little wheel that winds on the film. */
  camera() {
    const b = buffer(0.62);
    [[0, 1250, 0.4], [0.075, 860, 0.46]].forEach(([at, freq, gain], i) => {
      tone(b, { at, dur: 0.05, freq, gain, attack: 0.002, decay: 0.009, partials: [[1, 1], [2.7, 0.35]] });
      noise(b, { at, dur: 0.03, gain: gain * 0.6, attack: 0.002, decay: 0.009, lowpass: 3600, highpass: 700, seed: 1011 + i });
    });
    for (let i = 0; i < 8; i++) {
      tone(b, { at: 0.2 + i * 0.042, dur: 0.035, freq: 520 + i * 24, gain: 0.13 - i * 0.009, attack: 0.003, decay: 0.008, partials: [[1, 1], [3.1, 0.25]] });
    }
    return normalize(b, 0.42);
  },

  /** Yasmin calls a plane by the tower's radio: a small "kssh", "bi-dip!", and the kssh lets go again. */
  radio() {
    const b = buffer(0.42);
    noise(b, { dur: 0.09, gain: 0.3, attack: 0.012, decay: 0.05, lowpass: 2400, highpass: 800, seed: 1015 });
    [[0.075, N.A5], [0.155, N.D6]].forEach(([at, freq]) => tone(b, { at, dur: 0.075, freq, gain: 0.34, attack: 0.008, release: 0.022, partials: [[1, 1], [2, 0.2]] }));
    noise(b, { at: 0.24, dur: 0.12, gain: 0.26, attack: 0.012, decay: 0.035, lowpass: 2400, highpass: 800, seed: 1017 });
    return normalize(b, 0.42);
  },

  /** A skylark goes up, trilling, over a small horn's "ta-ra, ta-raaa!": a game at the airfield is finished. */
  skylark() {
    const b = buffer(2.3);
    const horn = (at, dur, semitones, gain) =>
      tone(b, { at, dur, freq: note(semitones), gain, attack: 0.035, release: 0.1, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.26], [4, 0.1]], vibrato: { rate: 5, depth: 0.004 } });
    // E flat major: up its chord, and home at the top.
    [[0, 0.17, -6], [0.19, 0.17, -2], [0.38, 0.32, 1], [0.76, 0.17, 3], [0.95, 1.05, 6]].forEach(([at, dur, n]) => horn(at, dur, n, 0.3));
    [-6, -2, 1].forEach((n) => horn(0.95, 1.05, n, 0.09));
    // The lark: two notes turn about, very quick, and climb as she does.
    for (let i = 0; i < 22; i++) {
      const at = 0.42 + i * 0.062;
      const up = 1 + 0.012 * i;
      const loud = Math.min(1, i / 5) * Math.min(1, (22 - i) / 6);
      tone(b, { at, dur: 0.056, freq: (t) => up * (i % 2 ? note(20) : note(18)) * (1 + 0.8 * t), gain: 0.085 * loud, attack: 0.009, release: 0.018, partials: [[1, 1], [2, 0.08]] });
    }
    echo(b, 0.13, 0.13);
    return normalize(b, 0.5);
  },

  // --- The last chapter ---

  /** A cloud breathes in as it sleeps: a deep, soft "hrrrrr" that rolls like a purr and swells as the cloud does. */
  snoreIn() {
    const b = buffer(1.7);
    const swells = (t) => Math.sin(Math.min(1, t / 1.55) * Math.PI) ** 0.8;
    // The roll of the R: quick at first, and slower as the breath is full.
    const rolls = (t) => 0.5 + 0.5 * Math.sin(TAU * (25 * t - 3.2 * t * t));
    for (const [semitones, gain] of [[-17, 0.34], [-16.9, 0.2], [-5, 0.12]]) {
      const freq = note(semitones);
      const loud = buffer(1.7);
      tone(loud, { dur: 1.6, freq: (t) => freq * (1 + 0.09 * t), gain, attack: 0.3, release: 0.3, wave: "triangle", partials: [[1, 1], [2, 0.7], [3, 0.42], [4, 0.24], [5, 0.12], [6, 0.06]] });
      for (let i = 0; i < loud.length; i++) b[i] += loud[i] * swells(i / SR) * (0.4 + 0.6 * rolls(i / SR));
    }
    const air = buffer(1.7);
    noise(air, { dur: 1.6, gain: 0.5, attack: 0.5, decay: 1.6, lowpass: 900, highpass: 220, seed: 1401 });
    for (let i = 0; i < air.length; i++) b[i] += air[i] * swells(i / SR) * (0.25 + 0.75 * rolls(i / SR));
    return normalize(b, 0.44);
  },

  /** And out again: "pheeew", mostly air, with a small round whistle in it that sinks as the cloud does. */
  snoreOut() {
    const b = buffer(1.6);
    noise(b, { dur: 1.45, gain: 0.34, attack: 0.16, decay: 0.55, lowpass: (t) => 1500 - 620 * t, highpass: 260, seed: 1403 });
    tone(b, {
      at: 0.05,
      dur: 1.25,
      freq: (t) => note(3) * (1 + 0.32 * Math.exp(-t / 0.24)) * (1 - 0.13 * t),
      gain: 0.2,
      attack: 0.12,
      release: 0.5,
      decay: 0.8,
      partials: [[1, 1], [2, 0.16], [3, 0.05]],
      vibrato: { rate: 5.2, depth: 0.012 },
    });
    return normalize(b, 0.36);
  },

  /** A cloud wakes up: a big, warm yawn, "aaa-ooohm", as wide as it stretches, and a small contented squeak at its end. */
  cloudyawn() {
    const b = buffer(1.5);
    const sings = (t) => 196 + 108 * Math.sin(Math.min(1, t / 0.42) * Math.PI * 0.5) - 150 * Math.max(0, (t - 0.42) / 0.8) ** 1.3;
    // Wide open to begin with, and round at the end: two voices of one throat, the one as the other fades.
    tone(b, { dur: 0.85, freq: sings, gain: 0.34, attack: 0.16, release: 0.5, wave: "triangle", partials: [[1, 0.7], [2, 0.6], [3, 0.62], [4, 0.4], [5, 0.18]], vibrato: { rate: 4.2, depth: 0.012 } });
    tone(b, { at: 0.35, dur: 0.88, freq: (t) => sings(t + 0.35), gain: 0.42, attack: 0.3, release: 0.3, wave: "triangle", partials: [[1, 1], [2, 0.42], [3, 0.08]], vibrato: { rate: 4.2, depth: 0.014 } });
    noise(b, { dur: 1.1, gain: 0.12, attack: 0.2, decay: 0.5, lowpass: 1300, highpass: 300, seed: 1407 });
    tone(b, { at: 1.22, dur: 0.12, freq: (t) => 460 + 1500 * t, gain: 0.16, attack: 0.02, release: 0.05, partials: [[1, 1], [2, 0.2]] });
    return normalize(b, 0.48);
  },

  /** It lets go of its island and floats up: a long soft "fwooom", and its colours come out with three far bells. */
  cloudup() {
    const b = buffer(1.7);
    noise(b, { dur: 1.25, gain: 0.5, attack: 0.42, decay: 0.42, lowpass: (t) => 420 + 1150 * Math.min(1, t / 0.9), highpass: 130, seed: 1411 });
    tone(b, { dur: 1.2, freq: (t) => 131 + 131 * Math.min(1, t / 1.05) ** 1.4, gain: 0.3, attack: 0.3, release: 0.4, partials: [[1, 1], [2, 0.45], [3, 0.14]] });
    [N.G5, N.C6, N.E6].forEach((f, i) => bell(b, 0.62 + i * 0.11, f, 0.1, 0.2));
    echo(b, 0.14, 0.14);
    return normalize(b, 0.46);
  },

  /** A hop on to a cloud, as on to a great cushion: a round "bomp" that sings a C. The game plays it higher with every friend. */
  cloudhop() {
    const b = buffer(0.42);
    tone(b, { dur: 0.36, freq: (t) => N.C5 * (1 - 0.38 * Math.exp(-t / 0.028)), gain: 0.46, attack: 0.012, release: 0.08, decay: 0.11, partials: [[1, 1], [2, 0.24], [3, 0.07]] });
    noise(b, { dur: 0.16, gain: 0.3, attack: 0.012, decay: 0.04, lowpass: 900, highpass: 140, seed: 1415 });
    return normalize(b, 0.46);
  },

  /** Everybody together: "hoo-ray!", a crowd of small voices far and near, from a G up home to a C. */
  hooray() {
    const b = buffer(1.8);
    const OO = [[1, 1], [2, 0.3], [3, 0.06]];
    const AY = [[1, 1], [2, 0.62], [3, 0.44], [4, 0.24], [5, 0.1]];
    const rand = makeNoise(1419);
    // Where each of them begins, and where they jump to.
    const PARTS = [[-14, -9], [-7, -5], [-2, 3], [-2, 3], [2, 7], [2, 3], [5, 10], [5, 7], [10, 15]];
    PARTS.forEach(([hoo, ray], i) => {
      const [early, off, soft] = [0.03 + 0.03 * rand(), 1 + 0.006 * rand(), 1 + 0.25 * rand()];
      const gain = 0.12 * soft * (i === PARTS.length - 1 ? 0.5 : 1);
      const vibrato = { rate: 5 + rand() * 0.8, depth: 0.011 };
      tone(b, { at: early, dur: 0.3, freq: (t) => note(hoo) * off * (1 - 0.05 * Math.exp(-t / 0.05)), gain, attack: 0.055, release: 0.09, wave: "triangle", partials: OO, vibrato });
      const from = note(hoo) * off;
      const to = note(ray) * off;
      tone(b, { at: early + 0.29, dur: 0.92 + 0.12 * rand(), freq: (t) => (to + (from - to) * Math.exp(-t / 0.035)) * (1 - 0.05 * Math.max(0, t - 0.45)), gain: gain * 1.2, attack: 0.05, release: 0.42, wave: "triangle", partials: AY, vibrato });
    });
    noise(b, { at: 0.02, dur: 0.28, gain: 0.07, attack: 0.05, decay: 0.12, lowpass: 1600, highpass: 400, seed: 1421 });
    noise(b, { at: 0.32, dur: 0.95, gain: 0.12, attack: 0.07, decay: 0.32, lowpass: 2400, highpass: 600, seed: 1423 });
    echo(b, 0.12, 0.2);
    return normalize(b, 0.68);
  },

  /** Two hundred friends come down from a hop together: many small feet, those near him first. */
  manyfeet() {
    const b = buffer(0.62);
    const rand = makeNoise(1427);
    for (let i = 0; i < 22; i++) {
      const late = i / 21;
      const at = 0.02 + late * 0.4 + 0.022 * (rand() + 1);
      const gain = 0.3 * (1 - 0.62 * late) * (0.8 + 0.25 * rand());
      const low = 230 + 75 * (rand() + 1);
      tone(b, { at, dur: 0.075, freq: (t) => low - 800 * t, gain, attack: 0.006, decay: 0.022, partials: [[1, 1], [2.3, 0.25]] });
      noise(b, { at, dur: 0.06, gain: gain * 0.8, attack: 0.006, decay: 0.016, lowpass: 1000 + 300 * rand(), highpass: 150, seed: 1431 + i });
    }
    return normalize(b, 0.5);
  },

  /** A light opens in the evening sky like a flower: a breath of air, and two far bells that swell and fade. No bang. */
  softlight() {
    const b = buffer(1.9);
    noise(b, { dur: 0.95, gain: 0.26, attack: 0.34, decay: 0.3, lowpass: (t) => 700 + 1700 * Math.min(1, t / 0.6), highpass: 320, seed: 1461 });
    [[0.16, N.C6, 0.2], [0.3, N.G6, 0.13], [0.44, N.C7, 0.05]].forEach(([at, freq, gain]) =>
      tone(b, { at, dur: 1.3, freq, gain, attack: 0.13, release: 0.4, decay: 0.42, partials: [[1, 1], [2, 0.14], [3.01, 0.05]], vibrato: { rate: 4.6, depth: 0.003 } }),
    );
    echo(b, 0.17, 0.2);
    return normalize(b, 0.36);
  },

  /** The End: how the very first island's tune begins, on a harp, and everybody holds the last chord. */
  theend() {
    const b = buffer(4);
    [[0, N.G5], [0.3, N.E5], [0.6, N.C5], [0.76, N.D5], [0.92, N.E5]].forEach(([at, f], i) => {
      pluck(b, { at, dur: 1.4, freq: f, gain: 0.42, damp: 0.9968, bright: 0.42, seed: 1471 + i });
      bell(b, at, f, 0.09, 0.22);
    });
    // Up the harp, and home.
    [N.C4, N.G4, N.C5, N.E5, N.G5, N.C6].forEach((f, i) => pluck(b, { at: 1.32 + i * 0.055, dur: 2.4, freq: f, gain: 0.36, damp: 0.9978, bright: 0.4, seed: 1481 + i }));
    [[N.C4, 0.12], [N.G4, 0.1], [N.E5, 0.09], [N.C5, 0.08]].forEach(([freq, gain]) =>
      tone(b, { at: 1.58, dur: 2.1, freq, gain, attack: 0.16, release: 1.1, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.18], [4, 0.06]], vibrato: { rate: 4.8, depth: 0.004 } }),
    );
    bell(b, 1.72, N.E6, 0.08, 0.34);
    bell(b, 1.9, N.G6, 0.06, 0.34);
    echo(b, 0.17, 0.16);
    return normalize(b, 0.53);
  },

  // --- Friendship Field ---

  /** Milo calls everybody on his wooden whistle: two notes up, G and home to a C, with a little breath in them. */
  followcall() {
    const b = buffer(0.95);
    const WOOD = [[1, 1], [2, 0.17], [3, 0.09]];
    tone(b, { at: 0.01, dur: 0.17, freq: (t) => N.G5 * (1 - 0.1 * Math.exp(-t / 0.018)), gain: 0.4, attack: 0.018, release: 0.05, partials: WOOD });
    // From the first note up to the second in one breath, which trembles a little as it is held.
    tone(b, { at: 0.19, dur: 0.46, freq: (t) => (N.C6 + (N.G5 - N.C6) * Math.exp(-t / 0.02)) * (1 + 0.008 * Math.min(1, t / 0.2) * Math.sin(TAU * 5.6 * t)), gain: 0.42, attack: 0.02, release: 0.16, partials: WOOD });
    noise(b, { at: 0.005, dur: 0.12, gain: 0.09, attack: 0.012, decay: 0.045, lowpass: 4600, highpass: 1700, seed: 1801 });
    noise(b, { at: 0.185, dur: 0.4, gain: 0.07, attack: 0.02, decay: 0.16, lowpass: 4800, highpass: 1900, seed: 1803 });
    echo(b, 0.13, 0.2);
    return normalize(b, 0.36);
  },

  /** Everybody comes close for a hug: "awww", a crowd of small voices that lean down into a warm chord of C and stay there. */
  aww() {
    const b = buffer(2.5);
    /** A round open mouth: strong low down, and hardly anything high up. */
    const AW = [[1, 1], [2, 0.66], [3, 0.26], [4, 0.09]];
    const rand = makeNoise(1811);
    // Where each of them begins, and where they come to rest: all of them a fourth lower, from a chord of F home to one of C.
    const PARTS = [[-16, -21], [-9, -14], [-4, -9], [0, -5], [0, -5], [3, -2], [3, -2], [8, 3], [12, 7]];
    PARTS.forEach(([high, rest], i) => {
      const [late, off, soft] = [0.05 + 0.05 * rand(), 1 + 0.005 * rand(), 1 + 0.2 * rand()];
      const gain = 0.12 * soft * (i === PARTS.length - 1 ? 0.55 : 1);
      const [from, to] = [note(high) * off, note(rest) * off];
      const bends = 0.42 + 0.04 * rand();
      const freq = (t) => {
        // Up a little as they draw breath, and then slowly down.
        const down = 1 / (1 + Math.exp(-(t - bends) / 0.085));
        return (from + (to - from) * down) * (1 - 0.04 * Math.exp(-t / 0.07));
      };
      tone(b, { at: late, dur: 1.75 + 0.15 * rand(), freq, gain, attack: 0.16, release: 0.85, wave: "triangle", partials: AW, vibrato: { rate: 4.7 + 0.5 * rand(), depth: 0.008 } });
    });
    noise(b, { at: 0.04, dur: 1.5, gain: 0.05, attack: 0.18, decay: 0.6, lowpass: 1300, highpass: 350, seed: 1813 });
    echo(b, 0.15, 0.16);
    return normalize(b, 0.56);
  },

  /** A flower opens where he runs: one small soft bell, like a drop of water in it. A C, and played higher for the other notes. */
  bluebell() {
    const b = buffer(0.62);
    tone(b, { dur: 0.6, freq: N.C5, gain: 0.5, attack: 0.004, release: 0.06, decay: 0.15, partials: [[1, 1], [2, 0.2], [3.01, 0.1], [4.98, 0.03]] });
    // The petals part, a moment before.
    noise(b, { dur: 0.07, gain: 0.05, attack: 0.012, decay: 0.022, lowpass: 3000, highpass: 900, seed: 1821 });
    return normalize(b, 0.42);
  },
};

// ---------------------------------------------------------------------------
// Music for Rainbow Forest: a calm music-box loop
// ---------------------------------------------------------------------------

const BPM = 96;
const BEAT = 60 / BPM;
const BARS = 8;
/** The tune, and then an answer to it over the same chords. */
export const MUSIC_LOOP_SECONDS = 2 * BARS * 4 * BEAT;
/** Extra audio before and after the loop so MP3 padding can never cause a gap. */
const MUSIC_PAD_SECONDS = 1;

function music() {
  const loop = buffer(MUSIC_LOOP_SECONDS);
  // [beats, note] per bar: a gentle pentatonic-flavoured tune over C - Am - F - G.
  const melody = [
    [[1, N.G5], [1, N.E5], [0.5, N.C5], [0.5, N.D5], [1, N.E5]],
    [[1, N.A5], [1, N.G5], [2, N.E5]],
    [[1, N.F5], [1, N.A5], [1, N.C6], [1, N.A5]],
    [[1.5, N.G5], [0.5, N.A5], [1, N.G5], [1, N.D5]],
    [[1, N.E5], [1, N.G5], [1, N.C6], [1, N.G5]],
    [[0.5, N.A5], [0.5, N.C6], [1, N.A5], [2, N.E5]],
    [[1, N.F5], [1, N.E5], [1, N.D5], [1, N.F5]],
    [[1, N.G5], [1, N.D5], [2, N.C5]],
  ];
  // The second time round: half as many notes, a rest before each few, and nothing at all in the last two bars.
  const answer = [
    [[1, null], [1, N.E5], [2, N.G5]],
    [[1, null], [1, N.C5], [2, N.E5]],
    [[1, null], [0.5, N.A4], [0.5, N.C5], [2, N.F5]],
    [[2, N.D5], [2, null]],
    [[1, null], [1, N.G5], [1, N.E5], [1, N.C5]],
    [[1, null], [1, N.A4], [2, N.C5]],
    [[4, null]],
    [[4, null]],
  ];
  const tune = [...melody, ...answer];
  const chords = [
    { bass: N.C3, arp: [N.C4, N.G4, N.E4, N.G4] },
    { bass: N.A2, arp: [N.A4 / 2, N.E4, N.C4, N.E4] },
    { bass: N.F2, arp: [N.F4 / 2, N.C4, N.A4 / 2, N.C4] },
    { bass: N.G2, arp: [N.G4 / 2, N.D4, N.B4 / 2, N.D4] },
  ];

  for (let bar = 0; bar < tune.length; bar++) {
    const barStart = bar * 4 * BEAT;
    const chord = chords[bar % 4];
    const quiet = bar >= tune.length - 2;

    let beat = 0;
    for (const [length, freq] of tune[bar]) {
      if (freq) bell(loop, barStart + beat * BEAT, freq, bar < BARS ? 0.26 : 0.2, 0.2 + length * 0.16, true);
      beat += length;
    }

    // Soft broken chord underneath, two notes per beat, or one where it is quiet.
    for (let i = 0; i < 8; i += quiet ? 2 : 1) {
      tone(loop, {
        at: barStart + i * 0.5 * BEAT,
        dur: 0.5,
        freq: chord.arp[i % 4],
        gain: 0.085,
        decay: 0.16,
        partials: MARIMBA,
        wrap: true,
      });
    }

    // One warm bass note per bar.
    tone(loop, {
      at: barStart,
      dur: 4 * BEAT,
      freq: chord.bass,
      gain: 0.11,
      attack: 0.06,
      release: 0.5,
      decay: 1.6,
      partials: [[1, 1], [2, 0.25]],
      wrap: true,
    });
  }
  echo(loop, BEAT * 0.75, 0.22, true);
  normalize(loop, 0.56);
  return padLoop(loop);
}

/**
 * Pads a loop with its own end in front and its own start behind: any window
 * of exactly the loop's length inside the file then repeats seamlessly.
 */
function padLoop(loop, seconds = MUSIC_PAD_SECONDS) {
  const pad = Math.floor(seconds * SR);
  const out = new Float32Array(loop.length + pad * 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = loop[(((i - pad) % loop.length) + loop.length) % loop.length];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Music for Snowflake Hills: slower, with a celesta and far-away sleigh bells
// ---------------------------------------------------------------------------

const SNOW_BPM = 80;
const SNOW_BEAT = 60 / SNOW_BPM;
export const SNOW_LOOP_SECONDS = BARS * 4 * SNOW_BEAT;

/** A celesta: rounder than the music box, with a soft octave on top. */
const CELESTA = [[1, 1], [2, 0.5], [3, 0.08], [5.4, 0.03]];

function snowMusic() {
  const loop = buffer(SNOW_LOOP_SECONDS);
  // [beats, note] per bar: a lullaby over Am - F - C - G.
  const melody = [
    [[2, N.E5], [1, N.A5], [1, N.C6]],
    [[1.5, N.A5], [0.5, N.G5], [2, N.F5]],
    [[1, N.E5], [1, N.G5], [2, N.C6]],
    [[1.5, N.B5], [0.5, N.A5], [2, N.G5]],
    [[1, N.A5], [1, N.C6], [2, N.E6]],
    [[1, N.D6], [1, N.C6], [2, N.A5]],
    [[1, N.G5], [1, N.E5], [1, N.G5], [1, N.C6]],
    [[1, N.B5], [1, N.G5], [2, N.A5]],
  ];
  const chords = [
    { bass: N.A2, arp: [N.A4 / 2, N.C4, N.E4, N.C4], pad: [N.A4 / 2, N.C4, N.E4] },
    { bass: N.F2, arp: [N.F4 / 2, N.A4 / 2, N.C4, N.A4 / 2], pad: [N.F4 / 2, N.A4 / 2, N.C4] },
    { bass: N.C3, arp: [N.C4, N.E4, N.G4, N.E4], pad: [N.C4, N.E4, N.G4] },
    { bass: N.G2, arp: [N.G4 / 2, N.B4 / 2, N.D4, N.B4 / 2], pad: [N.G4 / 2, N.B4 / 2, N.D4] },
  ];
  // Snowflakes: a few very quiet high bells, off the beat.
  const flakes = [
    [1.5, N.E7], [3.5, N.C7], [6.5, N.A6], [9.5, N.G6], [11.5, N.E7], [14.5, N.B6],
    [17.5, N.C7], [19.5, N.E7], [22.5, N.A6], [25.5, N.G6], [27.5, N.C7], [30.5, N.B6],
  ];

  for (let bar = 0; bar < BARS; bar++) {
    const barStart = bar * 4 * SNOW_BEAT;
    const chord = chords[bar % 4];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      tone(loop, {
        at: barStart + beat * SNOW_BEAT,
        dur: (0.3 + length * 0.22) * 5,
        freq,
        gain: 0.25,
        decay: 0.3 + length * 0.22,
        partials: CELESTA,
        attack: 0.003,
        release: 0.05,
        wrap: true,
      });
      beat += length;
    }

    // One soft note per beat underneath.
    for (let i = 0; i < 4; i++) {
      tone(loop, {
        at: barStart + i * SNOW_BEAT,
        dur: 0.7,
        freq: chord.arp[i],
        gain: 0.08,
        decay: 0.26,
        partials: MARIMBA,
        wrap: true,
      });
    }

    // A warm pad that swells and fades with each bar, like breath in cold air.
    for (const freq of chord.pad) {
      tone(loop, {
        at: barStart,
        dur: 4 * SNOW_BEAT,
        freq,
        gain: 0.028,
        attack: 1.1,
        release: 1.3,
        partials: [[1, 1], [2, 0.2]],
        vibrato: { rate: 4.5, depth: 0.004 },
        wrap: true,
      });
    }

    tone(loop, {
      at: barStart,
      dur: 4 * SNOW_BEAT,
      freq: chord.bass,
      gain: 0.1,
      attack: 0.08,
      release: 0.6,
      decay: 2,
      partials: [[1, 1], [2, 0.25]],
      wrap: true,
    });

    // Far-away sleigh bells on the second and fourth beat.
    for (const [index, at] of [1, 3].entries()) {
      const start = barStart + at * SNOW_BEAT;
      for (const [offset, freq] of [[0, 5200], [0.012, 6900], [0.02, 8300]]) {
        tone(loop, { at: start + offset, dur: 0.12, freq, gain: index === 0 ? 0.012 : 0.008, decay: 0.035, wrap: true });
      }
    }
  }
  for (const [beat, freq] of flakes) bell(loop, beat * SNOW_BEAT, freq, 0.045, 0.3, true);

  echo(loop, SNOW_BEAT * 0.75, 0.26, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Seashell Bay: a sunny tune on a steel drum, with a little strum and a shaker
// ---------------------------------------------------------------------------

const BEACH_BPM = 100;
const BEACH_BEAT = 60 / BEACH_BPM;
/** As in the forest, the tune and then an answer to it. */
export const BEACH_LOOP_SECONDS = 2 * BARS * 4 * BEACH_BEAT;

/** A steel drum: round, with a ringing octave. */
const STEEL = [[1, 1], [2, 0.55], [3, 0.16], [4, 0.1]];
/** A small plucked string, for the strum. */
const PLUCK = [[1, 1], [2, 0.4], [3, 0.14]];

function beachMusic() {
  const loop = buffer(BEACH_LOOP_SECONDS);
  // [beats, note] per bar: a skipping tune over C - F - C - G, C - F - G - C.
  const melody = [
    [[1, N.E5], [0.5, N.G5], [1, N.C6], [0.5, N.G5], [1, N.E5]],
    [[1, N.F5], [0.5, N.A5], [1, N.C6], [0.5, N.A5], [1, N.F5]],
    [[0.5, N.E5], [0.5, N.G5], [1, N.C6], [0.5, N.B5], [0.5, N.A5], [1, N.G5]],
    [[1.5, N.D5], [0.5, N.G5], [1, N.B5], [1, N.G5]],
    [[1, N.E5], [0.5, N.G5], [1, N.C6], [0.5, N.D6], [1, N.E6]],
    [[1, N.C6], [0.5, N.A5], [1, N.F5], [0.5, N.A5], [1, N.C6]],
    [[0.5, N.D6], [0.5, N.B5], [1, N.G5], [0.5, N.A5], [0.5, N.B5], [1, N.D6]],
    [[1, N.C6], [0.5, N.G5], [0.5, N.E5], [2, N.C5]],
  ];
  // The second time round: half as many notes, a rest before each few, and nothing at all in the last two bars.
  const answer = [
    [[1.5, null], [0.5, N.G5], [2, N.E5]],
    [[1.5, null], [0.5, N.A5], [2, N.F5]],
    [[1.5, null], [0.5, N.G5], [1, N.C6], [1, N.G5]],
    [[2, N.D5], [2, null]],
    [[1.5, null], [0.5, N.E5], [2, N.G5]],
    [[1.5, null], [0.5, N.C6], [1, N.A5], [1, N.F5]],
    [[4, null]],
    [[4, null]],
  ];
  const tune = [...melody, ...answer];
  const C = { bass: N.C3, fifth: N.G2, strum: [N.E4, N.G4, N.C5] };
  const F = { bass: N.F2, fifth: N.C3, strum: [N.F4, N.A4, N.C5] };
  const G = { bass: N.G2, fifth: N.D4 / 2, strum: [N.D4, N.G4, N.B4] };
  const chords = [C, F, C, G, C, F, G, C];

  for (let bar = 0; bar < tune.length; bar++) {
    const barStart = bar * 4 * BEACH_BEAT;
    const chord = chords[bar % BARS];
    const quiet = bar >= tune.length - 2;

    let beat = 0;
    for (const [length, freq] of tune[bar]) {
      if (freq) tone(loop, {
        at: barStart + beat * BEACH_BEAT,
        dur: (0.16 + length * 0.14) * 5,
        freq,
        gain: bar < BARS ? 0.24 : 0.19,
        decay: 0.16 + length * 0.14,
        partials: STEEL,
        attack: 0.004,
        release: 0.05,
        wrap: true,
      });
      beat += length;
    }

    // A light strum between the beats: the three strings a hair apart.
    for (let i = 0; i < 4; i += quiet ? 2 : 1) {
      chord.strum.forEach((freq, string) => {
        tone(loop, {
          at: barStart + (i + 0.5) * BEACH_BEAT + string * 0.012,
          dur: 0.4,
          freq,
          gain: 0.042,
          decay: 0.1,
          partials: PLUCK,
          attack: 0.002,
          wrap: true,
        });
      });
    }

    // A bouncing bass: the root, a hop to the fifth, and back.
    for (const [at, freq, length] of [[0, chord.bass, 1.5], [1.5, chord.fifth, 1], [2.5, chord.bass, 1.5]]) {
      tone(loop, {
        at: barStart + at * BEACH_BEAT,
        dur: length * BEACH_BEAT,
        freq,
        gain: 0.1,
        attack: 0.02,
        release: 0.12,
        decay: 0.5,
        partials: [[1, 1], [2, 0.3]],
        wrap: true,
      });
    }

    // A soft shaker on every half beat, a little louder off the beat.
    for (let i = 0; i < 8 && !quiet; i++) {
      noise(loop, {
        at: barStart + i * 0.5 * BEACH_BEAT,
        dur: 0.05,
        gain: i % 2 === 1 ? 0.03 : 0.016,
        attack: 0.004,
        decay: 0.014,
        lowpass: 9000,
        highpass: 4200,
        seed: 53 + i,
      });
    }
  }
  echo(loop, BEACH_BEAT * 0.75, 0.16, true);
  normalize(loop, 0.6);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Maple Meadow: a slow harvest waltz on a wooden flute
// ---------------------------------------------------------------------------

const MEADOW_BPM = 120;
const MEADOW_BEAT = 60 / MEADOW_BPM;
const MEADOW_BARS = 16;
/** Three beats to the bar: the only tune on the island that sways. */
export const MEADOW_LOOP_SECONDS = MEADOW_BARS * 3 * MEADOW_BEAT;

/** A wooden flute: almost a pure tone, with a little breath in it. */
const FLUTE = [[1, 1], [2, 0.16], [3, 0.05]];

function meadowMusic() {
  const loop = buffer(MEADOW_LOOP_SECONDS);
  const B3 = N.B4 / 2;
  const A3 = N.A4 / 2;
  const D3 = N.D4 / 2;
  const E3 = N.E4 / 2;
  const FS4 = note(-3);
  const FS5 = note(9);
  // [beats, note] per bar: a folk waltz in G, twice round with a different ending.
  const melody = [
    [[2, N.D5], [1, N.B4]],
    [[1, N.G4], [1, N.A4], [1, N.B4]],
    [[2, N.C5], [1, N.E5]],
    [[3, N.D5]],
    [[2, N.E5], [1, N.D5]],
    [[1, N.C5], [1, N.B4], [1, N.A4]],
    [[2, N.A4], [1, N.B4]],
    [[2, N.A4], [1, N.D5]],
    [[2, N.D5], [1, N.B4]],
    [[1, N.G4], [1, N.B4], [1, N.D5]],
    [[2, N.E5], [1, N.G5]],
    [[3, N.D5]],
    [[1, N.E5], [1, N.G5], [1, N.E5]],
    [[2, N.C5], [1, N.E5]],
    [[1, N.D5], [1, N.C5], [1, N.A4]],
    [[3, N.G4]],
  ];
  const G = { bass: N.G2, pah: [B3, N.D4, N.G4] };
  const C = { bass: N.C3, pah: [N.C4, N.E4, N.G4] };
  const Em = { bass: E3, pah: [B3, N.E4, N.G4] };
  const D = { bass: D3, pah: [A3, N.D4, FS4] };
  const chords = [G, G, C, G, Em, C, D, D, G, G, C, G, Em, C, D, G];
  // Falling leaves: three quiet bells drifting down while the flute holds a long note.
  const leaves = { 3: [N.D6, N.B5, N.G5], 7: [N.D6, N.A5, FS5], 11: [N.G6, N.D6, N.B5], 15: [N.D6, N.B5, N.G5] };

  for (let bar = 0; bar < MEADOW_BARS; bar++) {
    const barStart = bar * 3 * MEADOW_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      tone(loop, {
        at: barStart + beat * MEADOW_BEAT,
        dur: length * MEADOW_BEAT * 0.94,
        freq,
        gain: 0.2,
        attack: 0.04,
        release: 0.1,
        partials: FLUTE,
        vibrato: { rate: 5, depth: 0.005 },
        wrap: true,
      });
      beat += length;
    }

    // Oom: one warm bass note on the first beat.
    tone(loop, {
      at: barStart,
      dur: 2.6 * MEADOW_BEAT,
      freq: chord.bass,
      gain: 0.12,
      attack: 0.03,
      release: 0.3,
      decay: 0.9,
      partials: [[1, 1], [2, 0.25]],
      wrap: true,
    });

    // Pah-pah: the chord plucked softly on the second and third beat.
    for (const at of [1, 2]) {
      chord.pah.forEach((freq, string) => {
        tone(loop, {
          at: barStart + at * MEADOW_BEAT + string * 0.01,
          dur: 0.45,
          freq,
          gain: at === 1 ? 0.05 : 0.04,
          decay: 0.11,
          partials: PLUCK,
          attack: 0.002,
          wrap: true,
        });
      });
    }

    for (const [index, freq] of (leaves[bar] ?? []).entries()) {
      bell(loop, barStart + (1 + index * 0.5) * MEADOW_BEAT, freq, 0.05, 0.22, true);
    }
  }
  echo(loop, MEADOW_BEAT * 0.75, 0.18, true);
  // A held flute carries more than a plucked bell at the same peak, so this tune is mixed a little lower.
  normalize(loop, 0.35);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Dino Valley: a marimba tune over big, soft, stomping footsteps
// ---------------------------------------------------------------------------

const VALLEY_BPM = 100;
const VALLEY_BEAT = 60 / VALLEY_BPM;
const VALLEY_BARS = 12;
export const VALLEY_LOOP_SECONDS = VALLEY_BARS * 4 * VALLEY_BEAT;

/** A clay whistle: round and hollow, like a tune blown across the top of a bottle. */
const OCARINA = [[1, 1], [2, 0.08], [3, 0.03]];

function valleyMusic() {
  const loop = buffer(VALLEY_LOOP_SECONDS);
  // [beats, note] per bar: a skipping tune that climbs and comes home.
  const melody = [
    [[1, N.E5], [0.5, N.G5], [0.5, N.E5], [1, N.C5], [1, N.G4]],
    [[0.5, N.C5], [0.5, N.D5], [1, N.E5], [2, N.G5]],
    [[1, N.A5], [0.5, N.F5], [0.5, N.A5], [1, N.C6], [1, N.A5]],
    [[0.5, N.G5], [0.5, N.E5], [1, N.C5], [2, N.E5]],
    [[1, N.A4], [0.5, N.C5], [0.5, N.E5], [1, N.A5], [1, N.E5]],
    [[0.5, N.F5], [0.5, N.A5], [1, N.C6], [2, N.A5]],
    [[1, N.B5], [0.5, N.G5], [0.5, N.B5], [1, N.D6], [1, N.B5]],
    [[0.5, N.D6], [0.5, N.B5], [1, N.G5], [2, N.D5]],
    [[1, N.E5], [0.5, N.G5], [0.5, N.E5], [1, N.C5], [1, N.G4]],
    [[0.5, N.A4], [0.5, N.C5], [1, N.E5], [2, N.C5]],
    [[1, N.F5], [0.5, N.A5], [0.5, N.F5], [1, N.C5], [1, N.A4]],
    [[0.5, N.B4], [0.5, N.D5], [1, N.G5], [2, N.D5]],
  ];
  const C = { bass: N.C3, fifth: N.G2 * 2 };
  const F = { bass: N.F2, fifth: N.C3 };
  const Am = { bass: N.A2, fifth: N.E4 / 2 };
  const G = { bass: N.G2, fifth: N.D4 / 2 };
  const chords = [C, C, F, C, Am, F, G, G, C, Am, F, G];
  // Long whistle notes float over the second half of each phrase.
  const whistle = { 4: N.E5, 5: N.F5, 6: N.D5, 7: N.B4, 10: N.A4, 11: N.B4 };

  for (let bar = 0; bar < VALLEY_BARS; bar++) {
    const barStart = bar * 4 * VALLEY_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      tone(loop, {
        at: barStart + beat * VALLEY_BEAT,
        dur: 0.6,
        freq,
        gain: length >= 2 ? 0.24 : 0.2,
        decay: 0.16,
        attack: 0.002,
        partials: MARIMBA,
        wrap: true,
      });
      beat += length;
    }

    // Stomp ... stomp: a big friendly foot on the first and third beat, with a low note under it.
    for (const [at, freq] of [[0, chord.bass], [2, chord.fifth]]) {
      const start = (barStart + at * VALLEY_BEAT) % VALLEY_LOOP_SECONDS;
      tone(loop, { at: start, dur: 0.9, freq, gain: 0.15, attack: 0.012, decay: 0.3, partials: [[1, 1], [2, 0.3]], wrap: true });
      tone(loop, { at: start, dur: 0.16, freq: (t) => 95 - 180 * t, gain: 0.16, attack: 0.002, decay: 0.05, wrap: true });
    }

    // A wooden tick on the beats in between.
    for (const at of [1, 3]) {
      tone(loop, {
        at: barStart + at * VALLEY_BEAT,
        dur: 0.05,
        freq: (t) => 1250 * (1 - 2.5 * t),
        gain: 0.035,
        attack: 0.001,
        decay: 0.012,
        partials: [[1, 1], [2, 0.4]],
        wrap: true,
      });
    }

    if (whistle[bar]) {
      tone(loop, {
        at: barStart,
        dur: 4 * VALLEY_BEAT * 0.96,
        freq: whistle[bar],
        gain: 0.07,
        attack: 0.12,
        release: 0.3,
        partials: OCARINA,
        vibrato: { rate: 5, depth: 0.006 },
        wrap: true,
      });
    }
  }
  echo(loop, VALLEY_BEAT * 0.75, 0.16, true);
  normalize(loop, 0.7);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Sunny Savanna: a swaying thumb-piano tune in twelve-eight over soft hand drums
// ---------------------------------------------------------------------------

const SAVANNA_BPM = 80;
const SAVANNA_BEAT = 60 / SAVANNA_BPM;
/** Every beat sways in three: the tune moves in these steps, twelve to a bar. */
const SAVANNA_STEP = SAVANNA_BEAT / 3;
const SAVANNA_BARS = 8;
export const SAVANNA_LOOP_SECONDS = SAVANNA_BARS * 4 * SAVANNA_BEAT;

/** A thumb piano: a round, ringing note with a bright little "plink" at its start. */
function kalimba(buf, at, freq, gain, wrap = false) {
  tone(buf, { at, dur: 1.4, freq, gain, decay: 0.32, attack: 0.002, release: 0.1, partials: [[1, 1], [2, 0.05]], wrap });
  tone(buf, { at, dur: 0.12, freq: freq * 6.2, gain: gain * 0.16, decay: 0.022, attack: 0.001, wrap });
}

function savannaMusic() {
  const loop = buffer(SAVANNA_LOOP_SECONDS);
  // [steps, note] per bar, on the five notes of F major's pentatonic scale: a tune that wanders up and comes home.
  const melody = [
    [[2, N.C5], [1, N.F5], [2, N.A5], [1, N.G5], [3, N.F5], [3, N.C5]],
    [[2, N.D5], [1, N.F5], [2, N.G5], [1, N.F5], [3, N.D5], [3, N.F5]],
    [[2, N.A5], [1, N.G5], [2, N.F5], [1, N.C5], [3, N.F5], [3, N.A5]],
    [[2, N.G5], [1, N.A5], [2, N.G5], [1, N.C5], [6, N.G5]],
    [[2, N.A5], [1, N.C6], [2, N.A5], [1, N.F5], [3, N.D5], [3, N.F5]],
    [[2, N.G5], [1, N.F5], [2, N.D5], [1, N.F5], [3, N.G5], [3, N.F5]],
    [[2, N.C5], [1, N.D5], [2, N.F5], [1, N.G5], [3, N.A5], [3, N.G5]],
    [[3, N.F5], [3, N.C5], [6, N.F5]],
  ];
  const [F3, Bb2, Bb3, D3] = [note(-16), note(-23), note(-11), note(-19)];
  // The other thumb rolls through each chord: root, fifth, third.
  const F = { bass: N.F2, fifth: N.C3, roll: [F3, N.C4, N.A4 / 2] };
  const Bb = { bass: Bb2, fifth: N.F2, roll: [Bb3, N.F4, N.D4] };
  const C = { bass: N.C3, fifth: N.G2, roll: [N.C4, N.G4, N.E4] };
  const Dm = { bass: D3, fifth: N.A2, roll: [N.D4, N.A4, N.F4] };
  const chords = [F, Bb, F, C, Dm, Bb, C, F];
  // A far-away hum, like warm air over the grass, under the second phrase.
  const hum = { 3: N.E4, 4: N.F4, 5: N.D4, 6: N.G4 };
  // The shaker leans on the swaying twelve-eight pattern.
  const accents = new Set([0, 2, 4, 5, 7, 9, 11]);

  for (let bar = 0; bar < SAVANNA_BARS; bar++) {
    const barStart = bar * 4 * SAVANNA_BEAT;
    const chord = chords[bar];

    let step = 0;
    for (const [length, freq] of melody[bar]) {
      kalimba(loop, barStart + step * SAVANNA_STEP, freq, length >= 3 ? 0.24 : 0.2, true);
      step += length;
    }

    for (let i = 0; i < 12; i++) {
      kalimba(loop, barStart + i * SAVANNA_STEP, chord.roll[i % 3], i % 3 === 0 ? 0.06 : 0.04, true);
    }

    // A warm, round bass on the first and third beat.
    for (const [at, freq] of [[0, chord.bass], [2, chord.fifth]]) {
      tone(loop, {
        at: barStart + at * SAVANNA_BEAT,
        dur: 1.6 * SAVANNA_BEAT,
        freq,
        gain: 0.12,
        attack: 0.02,
        release: 0.15,
        decay: 0.6,
        partials: [[1, 1], [2, 0.35], [3, 0.1]],
        wrap: true,
      });
    }

    // Soft hand drums: a deep "doum" on the first and third beat, a light "tek" inside the second and fourth.
    for (const at of [0, 6]) {
      tone(loop, {
        at: barStart + at * SAVANNA_STEP,
        dur: 0.3,
        freq: (t) => 95 + 70 * Math.exp(-t / 0.025),
        gain: 0.2,
        attack: 0.002,
        decay: 0.09,
        partials: [[1, 1], [1.59, 0.25]],
        wrap: true,
      });
    }
    for (const at of [4, 10]) {
      tone(loop, {
        at: barStart + at * SAVANNA_STEP,
        dur: 0.08,
        freq: 410,
        gain: 0.05,
        attack: 0.001,
        decay: 0.022,
        partials: [[1, 1], [1.59, 0.5], [2.14, 0.3]],
        wrap: true,
      });
      noise(loop, { at: barStart + at * SAVANNA_STEP, dur: 0.04, gain: 0.04, attack: 0.001, decay: 0.01, lowpass: 5000, highpass: 1500, seed: 191 + at });
    }

    for (let i = 0; i < 12; i++) {
      noise(loop, {
        at: barStart + i * SAVANNA_STEP,
        dur: 0.05,
        gain: accents.has(i) ? 0.022 : 0.01,
        attack: 0.004,
        decay: 0.014,
        lowpass: 9000,
        highpass: 4500,
        seed: 211 + i,
      });
    }

    if (hum[bar]) {
      tone(loop, {
        at: barStart,
        dur: 4 * SAVANNA_BEAT * 0.96,
        freq: hum[bar],
        gain: 0.05,
        attack: 0.4,
        release: 0.5,
        partials: [[1, 1], [2, 0.3], [3, 0.12]],
        vibrato: { rate: 4.5, depth: 0.005 },
        wrap: true,
      });
    }
  }
  echo(loop, SAVANNA_STEP * 2, 0.16, true);
  // The plucked notes peak sharply: a higher peak brings the tune up to the loudness of the others.
  normalize(loop, 0.7);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Jungle Falls: a bouncy log-xylophone tune over log drums and a rain stick,
// with a bamboo flute and a few far-away birds
// ---------------------------------------------------------------------------

const JUNGLE_BPM = 120;
const JUNGLE_BEAT = 60 / JUNGLE_BPM;
const JUNGLE_BARS = 12;
export const JUNGLE_LOOP_SECONDS = JUNGLE_BARS * 4 * JUNGLE_BEAT;

function jungleMusic() {
  const loop = buffer(JUNGLE_LOOP_SECONDS);
  const [B3, D3, E3, Fs4] = [note(-10), note(-19), note(-17), note(-3)];
  // [beats, note] per bar, on the five notes of G major's pentatonic scale: three phrases that skip about and come home.
  const melody = [
    [[0.5, N.D5], [0.5, N.G5], [1, N.B5], [0.5, N.A5], [0.5, N.G5], [1, N.E5]],
    [[1, N.E5], [0.5, N.G5], [0.5, N.E5], [2, N.D5]],
    [[0.5, N.D5], [0.5, N.G5], [1, N.B5], [0.5, N.D6], [0.5, N.B5], [1, N.A5]],
    [[1, N.A5], [0.5, N.G5], [0.5, N.E5], [2, N.D5]],
    [[1, N.E5], [0.5, N.G5], [0.5, N.B5], [1, N.E6], [1, N.B5]],
    [[0.5, N.A5], [0.5, N.G5], [1, N.E5], [2, N.G5]],
    [[1, N.D6], [0.5, N.B5], [0.5, N.G5], [1, N.B5], [1, N.D6]],
    [[0.5, N.E6], [0.5, N.D6], [1, N.B5], [2, N.A5]],
    [[0.5, N.E5], [0.5, N.G5], [1, N.A5], [2, N.G5]],
    [[0.5, N.D5], [0.5, N.G5], [1, N.B5], [2, N.G5]],
    [[1, N.A5], [0.5, N.B5], [0.5, N.A5], [1, N.E5], [1, N.D5]],
    [[1, N.B5], [1, N.A5], [2, N.G5]],
  ];
  const G = { bass: N.G2, stab: [B3, N.D4, N.G4] };
  const C = { bass: N.C3, stab: [N.C4, N.E4, N.G4] };
  const D = { bass: D3, stab: [N.D4, Fs4, N.A4] };
  const Em = { bass: E3, stab: [N.E4, N.G4, N.B4] };
  const chords = [G, C, G, D, Em, C, G, D, C, G, D, G];
  // A bamboo flute holds long notes over the middle phrase.
  const flute = { 4: N.B4, 5: N.G4, 6: N.D5, 7: N.A4 };
  // Far away in the trees, a bird calls now and then.
  const birds = new Set([2, 6, 10]);

  for (let bar = 0; bar < JUNGLE_BARS; bar++) {
    const barStart = bar * 4 * JUNGLE_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      tone(loop, {
        at: barStart + beat * JUNGLE_BEAT,
        dur: 0.7,
        freq,
        gain: length >= 2 ? 0.24 : 0.2,
        decay: length >= 2 ? 0.24 : 0.15,
        attack: 0.002,
        partials: MARIMBA,
        wrap: true,
      });
      beat += length;
    }

    // A warm, round bass on the first and third beat.
    for (const [at, gain] of [[0, 0.13], [2, 0.09]]) {
      tone(loop, {
        at: barStart + at * JUNGLE_BEAT,
        dur: 1.8 * JUNGLE_BEAT,
        freq: chord.bass,
        gain,
        attack: 0.015,
        release: 0.12,
        decay: 0.5,
        partials: [[1, 1], [2, 0.4], [3, 0.12]],
        wrap: true,
      });
    }

    // Short plucked chords on the off-beats keep the tune bouncing.
    for (const at of [1.5, 3.5]) {
      for (const freq of chord.stab) {
        tone(loop, { at: barStart + at * JUNGLE_BEAT, dur: 0.2, freq, gain: 0.04, attack: 0.002, decay: 0.07, partials: PLUCK, wrap: true });
      }
    }

    // Hollow log drums in a three-three-two: "doum . . doum . . doum ." with a light "tok" between.
    for (const [step, freq] of [[0, 150], [3, 150], [6, 175]]) {
      tone(loop, {
        at: barStart + step * 0.5 * JUNGLE_BEAT,
        dur: 0.3,
        freq: (t) => freq + 40 * Math.exp(-t / 0.02),
        gain: 0.16,
        attack: 0.002,
        decay: 0.08,
        partials: [[1, 1], [2.4, 0.3], [3.9, 0.1]],
        wrap: true,
      });
    }
    for (const step of [4, 7]) {
      tone(loop, {
        at: barStart + step * 0.5 * JUNGLE_BEAT,
        dur: 0.1,
        freq: 330,
        gain: 0.06,
        attack: 0.001,
        decay: 0.03,
        partials: [[1, 1], [2.4, 0.4], [3.9, 0.15]],
        wrap: true,
      });
    }

    // A rain stick shakes softly on every sixteenth, a little louder off the beat.
    for (let i = 0; i < 16; i++) {
      noise(loop, {
        at: barStart + i * 0.25 * JUNGLE_BEAT,
        dur: 0.05,
        gain: i % 4 === 2 ? 0.018 : 0.008,
        attack: 0.004,
        decay: 0.016,
        lowpass: 9500,
        highpass: 5000,
        seed: 233 + i,
      });
    }

    if (flute[bar]) {
      tone(loop, {
        at: barStart,
        dur: 4 * JUNGLE_BEAT * 0.96,
        freq: flute[bar],
        gain: 0.06,
        attack: 0.15,
        release: 0.3,
        partials: FLUTE,
        vibrato: { rate: 5, depth: 0.007 },
        wrap: true,
      });
    }

    if (birds.has(bar)) {
      for (const [at, from] of [[3, 2600], [3.2, 2900]]) {
        tone(loop, {
          at: barStart + at * JUNGLE_BEAT,
          dur: 0.07,
          freq: (t) => from + 900 * (t / 0.07),
          gain: 0.03,
          attack: 0.004,
          release: 0.02,
          wrap: true,
        });
      }
    }
  }
  echo(loop, JUNGLE_BEAT * 0.75, 0.15, true);
  // Peaks of the same height as the forest's tune leave this one about as loud as the savanna's.
  normalize(loop, 0.7);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Stardust Moon: a slow, floating waltz on a music box, over a soft glow
// of sound, with a far-away singing voice and twinkles like stars
// ---------------------------------------------------------------------------

const MOON_BPM = 90;
const MOON_BEAT = 60 / MOON_BPM;
const MOON_BARS = 12;
/** Three beats to a bar: a waltz floats. */
export const MOON_LOOP_SECONDS = MOON_BARS * 3 * MOON_BEAT;

function moonMusic() {
  const loop = buffer(MOON_LOOP_SECONDS);
  const F6 = note(20);
  // [beats, note] per bar: a lullaby that drifts up and settles, over F - G - Am - Em, F - G - C - Am, F - G - C - C.
  const melody = [
    [[2, N.A5], [1, N.C6]],
    [[2, N.B5], [1, N.D6]],
    [[1, N.E6], [1, N.C6], [1, N.A5]],
    [[3, N.B5]],
    [[1, N.A5], [1, N.C6], [1, N.E6]],
    [[2, N.D6], [1, N.B5]],
    [[1, N.C6], [1, N.G5], [1, N.E5]],
    [[3, N.A5]],
    [[2, N.C6], [1, F6]],
    [[1, N.D6], [1, N.B5], [1, N.G5]],
    [[2, N.E6], [1, N.D6]],
    [[3, N.C6]],
  ];
  const F = { bass: N.F2 * 2, arp: [N.A4, N.C5], pad: [N.F4, N.A4, N.C5] };
  const G = { bass: N.G2 * 2, arp: [N.B4, N.D5], pad: [N.G4, N.B4, N.D5] };
  const Am = { bass: N.A2 * 2, arp: [N.C5, N.E5], pad: [N.A4, N.C5, N.E5] };
  const Em = { bass: N.E4 / 2, arp: [N.G4, N.B4], pad: [N.E4, N.G4, N.B4] };
  const C = { bass: N.C3 * 2, arp: [N.E4, N.G4], pad: [N.C4, N.E4, N.G4] };
  const chords = [F, G, Am, Em, F, G, C, Am, F, G, C, C];
  // A far-away voice that slides up to one long note where the music box rests.
  const voice = { 3: N.E5, 7: N.C5, 11: N.G5 };
  // Stars: a few very quiet high bells, off the beat.
  const twinkles = [
    [1.5, N.E7], [5.5, N.C7], [8.5, N.B6], [10.5, N.E7], [14.5, N.A6], [17.5, N.C7],
    [20.5, N.G6], [22.5, N.E7], [25.5, N.C7], [29.5, N.B6], [32.5, N.E7], [34.5, N.G6],
  ];

  for (let bar = 0; bar < MOON_BARS; bar++) {
    const barStart = bar * 3 * MOON_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      bell(loop, barStart + beat * MOON_BEAT, freq, 0.24, 0.3 + length * 0.2, true);
      beat += length;
    }

    // Oom-pah-pah, very softly: a low note, then two higher ones.
    tone(loop, {
      at: barStart,
      dur: 3 * MOON_BEAT,
      freq: chord.bass,
      gain: 0.1,
      attack: 0.06,
      release: 0.5,
      decay: 1.4,
      // Low notes vanish on a phone speaker: the octave above carries them.
      partials: [[1, 1], [2, 0.4]],
      wrap: true,
    });
    for (const [i, freq] of chord.arp.entries()) {
      tone(loop, {
        at: barStart + (i + 1) * MOON_BEAT,
        dur: 0.9,
        freq,
        gain: 0.07,
        decay: 0.3,
        partials: CELESTA,
        attack: 0.003,
        wrap: true,
      });
    }

    // A glow of sound that swells and fades with every bar.
    for (const freq of chord.pad) {
      tone(loop, {
        at: barStart,
        dur: 3 * MOON_BEAT,
        freq,
        gain: 0.024,
        attack: 0.8,
        release: 1,
        partials: [[1, 1], [2, 0.15]],
        vibrato: { rate: 4, depth: 0.004 },
        tremolo: { rate: 0.5, depth: 0.3 },
        wrap: true,
      });
    }

    if (voice[bar]) {
      tone(loop, {
        at: barStart + MOON_BEAT * 0.5,
        dur: 2.4 * MOON_BEAT,
        // It glides up from below, the way a singing saw does.
        freq: (t) => voice[bar] * 2 ** ((-5 / 12) * Math.exp(-t / 0.22)),
        gain: 0.05,
        attack: 0.25,
        release: 0.6,
        partials: [[1, 1], [2, 0.06]],
        vibrato: { rate: 5.2, depth: 0.011 },
        wrap: true,
      });
    }
  }
  for (const [beat, freq] of twinkles) bell(loop, beat * MOON_BEAT, freq, 0.04, 0.3, true);

  // A long, soft echo: sound carries a long way out here.
  echo(loop, MOON_BEAT * 1.5, 0.24, true);
  // Peaks of the same height as the forest's tune leave this one about as loud as the snow's.
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Sparkle Reef: a dreamy, swaying tune on a vibraphone that shimmers
// like light on water, over slow waves of sound, with bubbles rising
// ---------------------------------------------------------------------------

const REEF_BPM = 80;
const REEF_BEAT = 60 / REEF_BPM;
const REEF_BARS = 8;
export const REEF_LOOP_SECONDS = REEF_BARS * 4 * REEF_BEAT;

/** A soft vibraphone: a round note with a faint bright ring above it. */
const VIBES = [[1, 1], [4, 0.1], [10, 0.015]];

function reefMusic() {
  const loop = buffer(REEF_LOOP_SECONDS);
  // [beats, note] per bar, over C - Am - F - G, C - Am - Dm G - C: a tune that rises and floats back down.
  const melody = [
    [[1, N.E5], [1, N.G5], [2, N.C6]],
    [[1, N.B5], [1, N.A5], [2, N.E5]],
    [[1, N.F5], [1, N.A5], [1, N.C6], [1, N.A5]],
    [[3, N.G5], [1, N.D5]],
    [[1, N.E5], [1, N.G5], [2, N.E6]],
    [[1, N.D6], [1, N.C6], [2, N.A5]],
    [[1, N.F5], [1, N.A5], [1, N.B5], [1, N.D6]],
    [[4, N.C6]],
  ];
  // The bass sits between E3 and D4, as in the moon's waltz: lower notes vanish on a phone speaker.
  const C = { bass: [N.C4, N.G2 * 2], pad: [N.C4, N.E4, N.G4] };
  const Am = { bass: [N.A2 * 2, N.E4 / 2], pad: [N.A4 / 2, N.C4, N.E4] };
  const F = { bass: [N.F2 * 2, N.C4], pad: [N.F4 / 2, N.A4 / 2, N.C4] };
  const G = { bass: [N.G2 * 2, N.D4], pad: [N.G4 / 2, N.B4 / 2, N.D4] };
  const DmG = { bass: [N.D4, N.G2 * 2], pad: [N.D4, N.F4, N.A4] };
  const chords = [C, Am, F, G, C, Am, DmG, C];
  // Bubbles: little rising blips here and there, off the beat.
  const bubbles = [1.75, 3.5, 6.25, 9.5, 11.75, 14.5, 17.25, 19.5, 22.75, 25.5, 27.25, 30.5];

  for (let bar = 0; bar < REEF_BARS; bar++) {
    const barStart = bar * 4 * REEF_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      tone(loop, {
        at: barStart + beat * REEF_BEAT,
        dur: 0.6 + length * 0.55,
        freq,
        gain: 0.22,
        attack: 0.004,
        release: 0.2,
        decay: 0.5 + length * 0.25,
        partials: VIBES,
        // The vibraphone's slow shimmer.
        tremolo: { rate: 5.5, depth: 0.3 },
        wrap: true,
      });
      beat += length;
    }

    // A slow, round bass: the root of the chord, then its fifth.
    for (const [i, freq] of chord.bass.entries()) {
      tone(loop, {
        at: barStart + i * 2 * REEF_BEAT,
        dur: 2 * REEF_BEAT,
        freq,
        gain: 0.12,
        attack: 0.03,
        release: 0.4,
        decay: 1.2,
        // Low notes vanish on a phone speaker: the octave above carries them.
        partials: [[1, 1], [2, 0.45]],
        wrap: true,
      });
    }

    // Waves of sound that swell and fall back, two to a bar.
    for (const freq of chord.pad) {
      tone(loop, {
        at: barStart,
        dur: 4 * REEF_BEAT,
        freq: freq * 2,
        gain: 0.022,
        attack: 0.9,
        release: 1,
        partials: [[1, 1], [2, 0.12]],
        vibrato: { rate: 3.6, depth: 0.004 },
        tremolo: { rate: REEF_BPM / 120, depth: 0.45 },
        wrap: true,
      });
    }
  }
  for (const [i, beat] of bubbles.entries()) {
    tone(loop, {
      at: beat * REEF_BEAT,
      dur: 0.08,
      freq: (t) => 520 + (i % 3) * 160 + 2200 * t,
      gain: 0.05,
      attack: 0.004,
      decay: 0.03,
      partials: [[1, 1], [2, 0.15]],
      wrap: true,
    });
  }

  // Sound carries far under water: a soft, long echo.
  echo(loop, REEF_BEAT * 0.75, 0.26, true);
  // Peaks of the same height as the forest's tune leave this one about as loud as the moon's.
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Breezy Peaks: a bouncy mountain tune on a squeezebox, over an
// oom-pah of bass and chords, with cowbells, a breeze, and an echo off the peaks
// ---------------------------------------------------------------------------

const PEAKS_BPM = 120;
const PEAKS_BEAT = 60 / PEAKS_BPM;
const PEAKS_BARS = 12;
export const PEAKS_LOOP_SECONDS = PEAKS_BARS * 4 * PEAKS_BEAT;

/** A squeezebox reed: bright and buzzy, but soft. */
const REED = [[1, 1], [2, 0.45], [3, 0.3], [4, 0.15], [5, 0.08]];

function peaksMusic() {
  const loop = buffer(PEAKS_LOOP_SECONDS);
  const [G3, A3, B3, Fs4, Fs5] = [note(-14), note(-12), note(-10), note(-3), note(9)];
  // [beats, note] per bar, in G: a tune that leaps like a yodel, then four bars that answer it.
  const melody = [
    [[0.5, N.D5], [0.5, N.G5], [1, N.B5], [0.5, N.A5], [0.5, N.G5], [1, N.D5]],
    [[0.5, Fs5], [0.5, N.A5], [1, N.D6], [0.5, N.C6], [0.5, N.A5], [1, Fs5]],
    [[1, N.G5], [0.5, N.B5], [0.5, N.D6], [0.5, N.E6], [0.5, N.D6], [1, N.B5]],
    [[1, N.C6], [1, N.A5], [0.5, N.B5], [0.5, N.A5], [0.5, N.G5], [0.5, Fs5]],
    [[0.5, N.D5], [0.5, N.G5], [1, N.B5], [1, N.D6], [1, N.B5]],
    [[1, N.E6], [0.5, N.C6], [0.5, N.E6], [0.5, N.D6], [0.5, N.C6], [1, N.A5]],
    [[0.5, N.B5], [0.5, N.A5], [0.5, N.G5], [0.5, N.A5], [1, N.B5], [1, N.A5]],
    [[3, N.G5]],
    [[1, N.E6], [0.5, N.D6], [0.5, N.C6], [2, N.G5]],
    [[1, N.D6], [0.5, N.B5], [0.5, N.G5], [2, N.D5]],
    [[0.5, N.A5], [0.5, N.B5], [0.5, N.C6], [0.5, N.D6], [1, Fs5], [1, N.A5]],
    [[1, N.B5], [1, N.A5], [2, N.G5]],
  ];
  // The chord of every half bar: the bass's root and fifth, and the "pah" on the off-beat.
  // The bass sits between G3 and D4, as in the other tunes: lower notes vanish on a phone speaker.
  const G = { root: G3, fifth: N.D4, pah: [B3, N.D4, N.G4] };
  const D = { root: N.D4, fifth: A3, pah: [A3, N.D4, Fs4] };
  const C = { root: N.C4, fifth: G3, pah: [N.C4, N.E4, N.G4] };
  const halves = [G, G, D, D, G, G, C, D, G, G, C, C, D, D, G, G, C, C, G, G, D, D, G, G];

  for (let bar = 0; bar < PEAKS_BARS; bar++) {
    const barStart = bar * 4 * PEAKS_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      // Two reeds a hair apart in pitch: the squeezebox's warm shimmer.
      for (const [detune, gain] of [
        [1, 0.12],
        [1.004, 0.08],
      ]) {
        tone(loop, {
          at: barStart + beat * PEAKS_BEAT,
          dur: length * PEAKS_BEAT * 0.9,
          freq: freq * detune,
          gain,
          attack: 0.02,
          release: 0.07,
          partials: REED,
          vibrato: { rate: 5.5, depth: 0.003 },
          wrap: true,
        });
      }
      beat += length;
    }
  }

  for (const [half, chord] of halves.entries()) {
    const at = half * 2 * PEAKS_BEAT;
    // "Oom": a round, short bass note, the root and then the fifth.
    tone(loop, {
      at,
      dur: PEAKS_BEAT * 0.8,
      freq: half % 2 === 0 ? chord.root : chord.fifth,
      gain: 0.2,
      attack: 0.008,
      release: 0.08,
      decay: 0.3,
      // The octave above carries a low note on a phone speaker.
      partials: [[1, 1], [2, 0.5], [3, 0.15]],
      wrap: true,
    });
    // "Pah": a short, soft chord on the off-beat.
    for (const freq of chord.pah) {
      tone(loop, {
        at: at + PEAKS_BEAT,
        dur: PEAKS_BEAT * 0.35,
        freq,
        gain: 0.045,
        attack: 0.006,
        release: 0.05,
        decay: 0.12,
        partials: REED,
        wrap: true,
      });
    }
  }

  // Cowbells from the meadow, "ting-tong", at the end of every other bar.
  const COWBELL = [[1, 1], [2.6, 0.35], [4.1, 0.15]];
  for (let bar = 1; bar < PEAKS_BARS; bar += 2) {
    const at = (bar * 4 + 3) * PEAKS_BEAT;
    tone(loop, { at, dur: 0.5, freq: 880, gain: 0.05, attack: 0.002, decay: 0.12, partials: COWBELL, wrap: true });
    tone(loop, { at: at + PEAKS_BEAT / 2, dur: 0.5, freq: 740, gain: 0.05, attack: 0.002, decay: 0.14, partials: COWBELL, wrap: true });
  }

  // A breeze sweeps over the peaks every four bars.
  for (let bar = 0; bar < PEAKS_BARS; bar += 4) {
    noise(loop, {
      at: bar * 4 * PEAKS_BEAT + 0.5,
      dur: 3.6,
      gain: 0.05,
      attack: 1.4,
      decay: 1.5,
      lowpass: (t) => 500 + 1100 * Math.sin(Math.min(1, t / 3.6) * Math.PI),
      highpass: 250,
      seed: 471 + bar,
    });
  }

  // The tune comes back off the far side of the valley, a beat and a half later.
  echo(loop, PEAKS_BEAT * 1.5, 0.18, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Turbo Canyon: a twangy, trotting desert tune on a plucked guitar,
// over a boom-chick bass and brushes, with a slap-back echo off the red rocks
// ---------------------------------------------------------------------------

const CANYON_BPM = 150;
const CANYON_BEAT = 60 / CANYON_BPM;
const CANYON_BARS = 16;
export const CANYON_LOOP_SECONDS = CANYON_BARS * 4 * CANYON_BEAT;

/**
 * A plucked string (Karplus-Strong): a burst of noise runs round a loop one
 * wave of the note long, a little softer and duller on every pass, so it
 * rings like a guitar string. `damp` is how much is kept on each pass, and
 * `bright` how sharp the pluck is.
 */
function pluck(buf, { at, dur, freq, gain, damp = 0.996, bright = 0.6, seed = 1, wrap = false }) {
  const length = Math.max(2, Math.round(SR / freq - 0.5));
  const line = new Float32Array(length);
  const rand = makeNoise(seed);
  let soft = 0;
  let sum = 0;
  for (let i = 0; i < length; i++) {
    soft += (rand() - soft) * bright;
    line[i] = soft;
    sum += soft;
  }
  for (let i = 0; i < length; i++) line[i] -= sum / length;
  const start = Math.floor(at * SR);
  const count = Math.floor(dur * SR);
  const fade = Math.floor(0.02 * SR);
  let read = 0;
  for (let i = 0; i < count; i++) {
    const next = (read + 1) % length;
    const sample = line[read];
    line[read] = damp * 0.5 * (sample + line[next]);
    read = next;
    let index = start + i;
    if (wrap) index %= buf.length;
    else if (index >= buf.length) break;
    buf[index] += sample * gain * Math.min(1, (count - i) / fade);
  }
}

function canyonMusic() {
  const loop = buffer(CANYON_LOOP_SECONDS);
  // A major, with a G for a bit of twang.
  const [E4, Fs4, G4, Gs4, A4, B4, Cs5, D5, E5, Fs5, Gs5, A5] = [-5, -3, -2, -1, 0, 2, 4, 5, 7, 9, 11, 12].map(note);
  // [beats, note] per bar: a tune that runs up the chord like a kart off the line, then a bluesy answer.
  const melody = [
    [[0.5, E4], [0.5, A4], [0.5, Cs5], [0.5, E5], [1, Fs5], [1, E5]],
    [[0.5, Cs5], [0.5, A4], [1, B4], [2, A4]],
    [[0.5, E4], [0.5, A4], [0.5, Cs5], [0.5, E5], [1, A5], [1, Fs5]],
    [[1, E5], [0.5, D5], [0.5, Cs5], [2, B4]],
    [[0.5, D5], [0.5, Fs5], [1, A5], [0.5, Fs5], [0.5, D5], [1, Fs5]],
    [[0.5, Cs5], [0.5, E5], [1, A5], [0.5, E5], [0.5, Cs5], [1, E5]],
    [[0.5, B4], [0.5, D5], [1, E5], [0.5, Gs4], [0.5, B4], [1, E5]],
    [[1, Cs5], [1, B4], [2, A4]],
    [[0.5, A4], [0.5, A4], [0.5, G4], [0.5, A4], [1, Cs5], [1, A4]],
    [[0.5, D5], [0.5, D5], [0.5, Cs5], [0.5, D5], [1, Fs5], [1, D5]],
    [[0.5, E5], [0.5, E5], [0.5, D5], [0.5, E5], [1, Gs5], [1, E5]],
    [[1, A5], [1, E5], [1, Cs5], [1, A4]],
    [[0.5, Fs5], [0.5, E5], [0.5, D5], [0.5, Cs5], [1, D5], [1, Fs5]],
    [[0.5, E5], [0.5, D5], [0.5, Cs5], [0.5, B4], [1, Cs5], [1, A4]],
    [[0.5, B4], [0.5, Cs5], [0.5, D5], [0.5, E5], [1, Gs5], [1, B4]],
    [[1, A5], [0.5, E5], [0.5, Cs5], [2, A4]],
  ];
  // Each chord's "boom" (the root, then the fifth: a plucked string's overtones carry these on a phone) and its "chick".
  const A = { boom: [note(-24), note(-17)], chick: [E4, A4, Cs5] };
  const D = { boom: [note(-19), note(-24)], chick: [Fs4, A4, D5] };
  const E = { boom: [note(-17), note(-22)], chick: [E4, Gs4, B4] };
  const chords = [A, A, A, E, D, A, E, A, A, D, E, A, D, A, E, A];

  // The tune has its own slap-back echo, so it is played into a buffer of its own first.
  const lead = buffer(CANYON_LOOP_SECONDS);
  let seed = 600;
  for (let bar = 0; bar < CANYON_BARS; bar++) {
    const barStart = bar * 4 * CANYON_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      pluck(lead, { at: barStart + beat * CANYON_BEAT, dur: length * CANYON_BEAT * 0.95, freq, gain: 0.5, damp: 0.995, bright: 0.65, seed: seed++, wrap: true });
      beat += length;
    }

    const chord = chords[bar];
    for (let half = 0; half < 2; half++) {
      const at = barStart + half * 2 * CANYON_BEAT;
      // Boom: a warm, low plucked note.
      pluck(loop, { at, dur: CANYON_BEAT * 0.9, freq: chord.boom[half], gain: 0.55, damp: 0.998, bright: 0.35, seed: seed++, wrap: true });
      // Chick: a quick, muted strum on the off-beat.
      chord.chick.forEach((freq, i) =>
        pluck(loop, { at: at + CANYON_BEAT + i * 0.012, dur: 0.12, freq, gain: 0.13, damp: 0.99, bright: 0.35, seed: seed++, wrap: true }),
      );
      // Brushes on the snare with the chick, and a shaker between the beats.
      noise(loop, { at: at + CANYON_BEAT, dur: 0.1, gain: 0.06, attack: 0.002, decay: 0.04, lowpass: 4500, highpass: 1500, seed: seed++ });
    }
    for (let eighth = 0; eighth < 4; eighth++) {
      noise(loop, { at: barStart + (eighth + 0.5) * CANYON_BEAT, dur: 0.05, gain: 0.02, attack: 0.004, decay: 0.015, lowpass: 7000, highpass: 4000, seed: seed++ });
    }
  }
  // Twang: the tune comes straight back off the rocks.
  echo(lead, 0.11, 0.3, true);
  for (let i = 0; i < loop.length; i++) loop[i] += lead[i];

  // And the whole band comes back off the far side of the canyon, a beat and a half later.
  echo(loop, CANYON_BEAT * 1.5, 0.12, true);

  // The top end rolled off a little, like a guitar amp (and a smaller file): run round the loop twice, so it joins up.
  const warm = 1 - Math.exp((-TAU * 7000) / SR);
  let last = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      last += (loop[i] - last) * warm;
      if (pass === 1) loop[i] = last;
    }
  }
  // A pluck is all edge: the amp rounds off its loudest moments, so the tune sits as loud as the other worlds' tunes.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.4 * loop[i]);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Builder's Town: a busy, cheerful work tune on a toy xylophone,
// "tap-tap TOK" like a hammer, over a plucked oom-pah bass and soft marimba
// chords, with two woodblocks going tick-tock like builders at work
// ---------------------------------------------------------------------------

const TOWN_BPM = 128;
const TOWN_BEAT = 60 / TOWN_BPM;
const TOWN_BARS = 16;
export const TOWN_LOOP_SECONDS = TOWN_BARS * 4 * TOWN_BEAT;

/** A toy xylophone: brighter and shorter than the marimba, but still round. */
const XYLOPHONE = [[1, 1], [3, 0.2], [6.1, 0.04]];

function townMusic() {
  const loop = buffer(TOWN_LOOP_SECONDS);
  // F major, with a B natural once on the way to the half-way cadence.
  const [F4, G4, A4, Bb4, B4, C5, D5, E5, F5, G5, A5] = [-4, -2, 0, 1, 2, 3, 5, 7, 8, 10, 12].map(note);
  // [beats, note] per bar: the hammer's "tap-tap TOK" climbs a little higher each time, like a wall going up;
  // the second half comes down again like the crane's hook, and the hammer has the last word.
  const melody = [
    [[0.5, F4], [0.5, F4], [1, A4], [0.5, F4], [0.5, F4], [1, C5]],
    [[0.5, A4], [0.5, A4], [1, C5], [2, F5]],
    [[0.5, Bb4], [0.5, Bb4], [1, D5], [0.5, Bb4], [0.5, Bb4], [1, F5]],
    [[1, D5], [0.5, C5], [0.5, A4], [2, C5]],
    [[0.5, F4], [0.5, F4], [1, A4], [0.5, F4], [0.5, F4], [1, C5]],
    [[0.5, A4], [0.5, A4], [1, D5], [2, F5]],
    [[1, G5], [1, F5], [1, D5], [1, B4]],
    [[0.5, C5], [0.5, D5], [1, E5], [2, G5]],
    [[1, A5], [0.5, G5], [0.5, F5], [1, C5], [1, F5]],
    [[1, A5], [0.5, G5], [0.5, F5], [2, C5]],
    [[1, D5], [0.5, F5], [0.5, D5], [1, Bb4], [1, D5]],
    [[1, C5], [0.5, A4], [0.5, C5], [2, F5]],
    [[0.5, D5], [0.5, D5], [1, F5], [0.5, D5], [0.5, D5], [1, Bb4]],
    [[0.5, C5], [0.5, C5], [1, F5], [0.5, C5], [0.5, C5], [1, A4]],
    [[0.5, G4], [0.5, A4], [0.5, Bb4], [0.5, C5], [1, E5], [1, G5]],
    [[1, F5], [0.5, C5], [0.5, A4], [2, F4]],
  ];
  // Each chord's "oom" (its root, then its fifth) and its "pah" (three notes in the middle).
  const F = { oom: [note(-28), note(-21)], pah: [note(-12), note(-9), F4] };
  const Bb = { oom: [note(-23), note(-28)], pah: [note(-11), note(-7), F4] };
  const Dm = { oom: [note(-19), note(-24)], pah: [note(-12), note(-7), F4] };
  const G7 = { oom: [note(-26), note(-19)], pah: [note(-10), note(-7), F4] };
  const C = { oom: [note(-21), note(-26)], pah: [note(-14), note(-9), note(-5)] };
  const chords = [F, F, Bb, F, F, Dm, G7, C, F, F, Bb, F, Bb, F, C, F];

  let seed = 900;
  for (let bar = 0; bar < TOWN_BARS; bar++) {
    const barStart = bar * 4 * TOWN_BEAT;
    const chord = chords[bar];

    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      const at = barStart + beat * TOWN_BEAT;
      tone(loop, {
        at,
        dur: 0.6,
        freq,
        gain: length >= 2 ? 0.26 : 0.22,
        decay: length >= 2 ? 0.2 : 0.11,
        attack: 0.002,
        partials: XYLOPHONE,
        wrap: true,
      });
      // The second half is doubled an octave up on a toy glockenspiel, very softly.
      if (bar >= 8 && length >= 1) bell(loop, at, freq * 2, 0.035, 0.16, true);
      beat += length;
    }

    for (let half = 0; half < 2; half++) {
      const at = barStart + half * 2 * TOWN_BEAT;
      // Oom: a round, low plucked note, like a toy tuba.
      pluck(loop, { at, dur: TOWN_BEAT * 0.95, freq: chord.oom[half], gain: 0.5, damp: 0.997, bright: 0.25, seed: seed++, wrap: true });
      // Pah: a soft marimba chord on the beat after it.
      for (const freq of chord.pah) {
        tone(loop, { at: at + TOWN_BEAT, dur: 0.22, freq, gain: 0.05, attack: 0.002, decay: 0.06, partials: MARIMBA, wrap: true });
      }
    }

    // The builders' hammers: a high woodblock and a low one, "tick ... tock", between the beats.
    for (const [at, freq, gain] of [[0.5, 1040, 0.04], [1.5, 780, 0.05], [2.5, 1040, 0.04], [3.5, 780, 0.05]]) {
      tone(loop, {
        at: barStart + at * TOWN_BEAT,
        dur: 0.08,
        freq,
        gain,
        attack: 0.001,
        decay: 0.02,
        partials: [[1, 1], [2.7, 0.3]],
        wrap: true,
      });
    }
    // Sandpaper on every beat, very softly, and a little louder on the "pah".
    for (let i = 0; i < 4; i++) {
      noise(loop, {
        at: barStart + i * TOWN_BEAT,
        dur: 0.06,
        gain: i % 2 === 1 ? 0.03 : 0.012,
        attack: 0.004,
        decay: 0.02,
        lowpass: 7000,
        highpass: 3000,
        seed: seed++,
      });
    }
    // A job done: a little bell at the end of each half.
    if (bar === 7 || bar === 15) bell(loop, barStart + 3 * TOWN_BEAT, bar === 7 ? N.G6 : N.C7, 0.05, 0.3, true);
  }
  echo(loop, TOWN_BEAT * 0.75, 0.1, true);
  // A xylophone is all edge: its loudest moments are rounded off, so the tune sits as loud as the other worlds' tunes.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.3 * loop[i]);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Whistle Junction: a skipping country jig on a tin whistle, over a
// plucked fiddle and the wheels going round, "clickety-clack"
// ---------------------------------------------------------------------------

/** A jig goes in threes: six quick steps in a bar, two beats of three. */
const RAILWAY_STEP = 0.2;
const RAILWAY_BARS = 20;
export const RAILWAY_LOOP_SECONDS = RAILWAY_BARS * 6 * RAILWAY_STEP;

function railwayMusic() {
  const loop = buffer(RAILWAY_LOOP_SECONDS);
  const [D5, E5, Fs5, G5, A5, B5, Cs6, D6, E6, Fs6] = [5, 7, 9, 10, 12, 14, 16, 17, 19, 21].map(note);
  // [steps, note] per bar, null for a breath: five lines of four bars, the first come back to at the end.
  const setOff = [
    [[2, D5], [1, Fs5], [2, A5], [1, Fs5]],
    [[2, B5], [1, A5], [3, Fs5]],
    [[2, G5], [1, B5], [2, D6], [1, B5]],
  ];
  const melody = [
    ...setOff,
    [[2, A5], [1, Fs5], [3, E5]],
    ...setOff,
    [[2, A5], [1, E5], [3, D5]],
    [[2, D6], [1, D6], [2, Cs6], [1, A5]],
    [[2, B5], [1, Cs6], [3, D6]],
    [[1, E6], [1, D6], [1, B5], [2, G5], [1, B5]],
    [[2, A5], [1, B5], [3, Cs6]],
    [[2, D6], [1, Fs6], [2, E6], [1, D6]],
    [[2, B5], [1, D6], [3, A5]],
    [[2, G5], [1, A5], [1, B5], [1, A5], [1, G5]],
    [[3, Fs5], [2, E5], [1, null]],
    ...setOff,
    [[2, A5], [1, E5], [2, D5], [1, null]],
  ];
  const D = { low: [note(-19), note(-12)], high: [note(-7), note(-3), note(0)] };
  const G = { low: [note(-14), note(-19)], high: [note(-7), note(-2), note(2)] };
  const A = { low: [note(-12), note(-17)], high: [note(-8), note(-5), note(0)] };
  const chords = [D, D, G, A, D, D, G, D, D, G, G, A, D, G, G, A, D, D, G, D];

  let seed = 800;
  for (let bar = 0; bar < RAILWAY_BARS; bar++) {
    const barStart = bar * 6 * RAILWAY_STEP;
    let step = 0;
    for (const [length, freq] of melody[bar]) {
      if (freq !== null) {
        tone(loop, {
          at: barStart + step * RAILWAY_STEP,
          dur: length * RAILWAY_STEP * 0.92,
          freq,
          gain: 0.17,
          attack: 0.025,
          release: 0.06,
          // A tin whistle: nearly a pure note, with a little air in it.
          partials: [[1, 1], [2, 0.22], [3, 0.08]],
          vibrato: { rate: 5.2, depth: 0.004 },
          wrap: true,
        });
      }
      step += length;
    }
    const chord = chords[bar];
    for (let half = 0; half < 2; half++) {
      const at = barStart + half * 3 * RAILWAY_STEP;
      pluck(loop, { at, dur: RAILWAY_STEP * 1.9, freq: chord.low[half], gain: 0.5, damp: 0.997, bright: 0.35, seed: seed++, wrap: true });
      chord.high.forEach((freq, i) =>
        pluck(loop, { at: at + 2 * RAILWAY_STEP + i * 0.01, dur: 0.16, freq, gain: 0.13, damp: 0.99, bright: 0.3, seed: seed++, wrap: true }),
      );
      // The wheels over the rails: "clickety-clack", quiet and wooden.
      [[0, 0.045], [2, 0.03], [2.5, 0.024]].forEach(([when, gain]) =>
        tone(loop, { at: at + when * RAILWAY_STEP, dur: 0.05, freq: when === 0 ? 420 : 520, gain, attack: 0.003, decay: 0.016, partials: MARIMBA, wrap: true }),
      );
      // And the engine far away in front.
      noise(loop, { at, dur: 0.18, gain: 0.05, attack: 0.02, decay: 0.06, lowpass: 1500, highpass: 200, seed: seed++ });
    }
  }
  // Somewhere over the hill a whistle answers, twice in all.
  for (const bar of [7, 15]) {
    for (const freq of [note(5), note(9), note(12)]) {
      tone(loop, { at: (bar * 6 + 3) * RAILWAY_STEP, dur: 0.75, freq, gain: 0.022, attack: 0.12, release: 0.35, partials: [[1, 1], [2, 0.12]], wrap: true });
    }
  }
  echo(loop, RAILWAY_STEP * 3, 0.14, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Puffin Harbour: a skipping sailors' jig on a tin whistle, over a
// plucked bass and strum, with a buoy's bell and slow waves
// ---------------------------------------------------------------------------

/** Three eighths to a beat and two beats to a bar: a jig. */
const HARBOUR_EIGHTH = 0.25;
const HARBOUR_BAR = HARBOUR_EIGHTH * 6;
const HARBOUR_BARS = 16;
export const HARBOUR_LOOP_SECONDS = HARBOUR_BARS * HARBOUR_BAR;

function harbourMusic() {
  const loop = buffer(HARBOUR_LOOP_SECONDS);
  // F major, so that it is told at once from the two worlds before it.
  const [F4, G4, A4, Bb4, C5, D5, E5, F5, G5, A5, Bb5] = [-4, -2, 0, 1, 3, 5, 7, 8, 10, 12, 13].map(note);
  // [eighths, note] per bar: a tune that rocks like a boat, an answer, a climb to the crow's nest, and home.
  const melody = [
    [[2, C5], [1, A4], [2, C5], [1, F5]],
    [[2, E5], [1, D5], [3, C5]],
    [[2, D5], [1, Bb4], [2, D5], [1, F5]],
    [[2, G5], [1, F5], [3, E5]],
    [[2, C5], [1, F5], [2, A5], [1, F5]],
    [[2, G5], [1, E5], [3, D5]],
    [[1, C5], [1, D5], [1, E5], [2, G5], [1, E5]],
    [[5, F5], [1, C5]],
    [[2, A5], [1, A5], [1, G5], [1, F5], [1, A5]],
    [[2, G5], [1, E5], [3, C5]],
    [[2, F5], [1, F5], [1, E5], [1, D5], [1, F5]],
    [[2, E5], [1, C5], [3, G4]],
    [[1, Bb4], [1, C5], [1, D5], [2, F5], [1, Bb5]],
    [[2, A5], [1, F5], [3, C5]],
    [[1, D5], [1, E5], [1, F5], [2, G5], [1, E5]],
    [[6, F5]],
  ];
  // Each chord's bass (the root, then the fifth, never too low for a phone speaker) and its strum.
  const F = { bass: [note(-16), note(-21)], strum: [F4, A4, C5] };
  const C = { bass: [note(-21), note(-14)], strum: [G4, C5, E5] };
  const B = { bass: [note(-11), note(-16)], strum: [F4, Bb4, D5] };
  const Dm = { bass: [note(-19), note(-12)], strum: [F4, A4, D5] };
  const chords = [F, C, B, C, F, Dm, C, F, F, C, Dm, C, B, F, C, F];

  const WHISTLE = [[1, 1], [2, 0.22], [3, 0.06]];
  let seed = 760;
  for (let bar = 0; bar < HARBOUR_BARS; bar++) {
    const barStart = bar * HARBOUR_BAR;
    let eighth = 0;
    for (const [length, freq] of melody[bar]) {
      const at = barStart + eighth * HARBOUR_EIGHTH;
      const dur = length * HARBOUR_EIGHTH * 0.92;
      // The whistle, with a breath at the front of each note, and a soft plucked string along with it.
      tone(loop, { at, dur, freq, gain: 0.15, attack: 0.025, release: 0.07, partials: WHISTLE, vibrato: { rate: 5.2, depth: length > 2 ? 0.006 : 0.002 }, wrap: true });
      pluck(loop, { at, dur, freq: freq / 2, gain: 0.3, damp: 0.995, bright: 0.45, seed: seed++, wrap: true });
      eighth += length;
    }
    const chord = chords[bar];
    for (let beat = 0; beat < 2; beat++) {
      const at = barStart + beat * 3 * HARBOUR_EIGHTH;
      pluck(loop, { at, dur: HARBOUR_EIGHTH * 2, freq: chord.bass[beat], gain: 0.42, damp: 0.998, bright: 0.35, seed: seed++, wrap: true });
      // "Pom, tiddy": a light strum on the last eighth of every beat.
      chord.strum.forEach((freq, i) =>
        pluck(loop, { at: at + 2 * HARBOUR_EIGHTH + i * 0.01, dur: 0.16, freq, gain: 0.1, damp: 0.99, bright: 0.35, seed: seed++, wrap: true }),
      );
    }
  }

  // A buoy's bell away over the water, every fourth bar.
  for (let bar = 3; bar < HARBOUR_BARS; bar += 4) {
    bell(loop, bar * HARBOUR_BAR + 3 * HARBOUR_EIGHTH, note(15), 0.045, 0.3, true);
    bell(loop, bar * HARBOUR_BAR + 4.5 * HARBOUR_EIGHTH, note(10), 0.04, 0.3, true);
  }
  // And a slow wave on the shore every four bars, dying away before the loop comes round.
  for (let bar = 0; bar < HARBOUR_BARS; bar += 4) {
    noise(loop, {
      at: bar * HARBOUR_BAR + 0.6,
      dur: 4.4,
      gain: 0.05,
      attack: 1.5,
      decay: 1.6,
      lowpass: (t) => 450 + 900 * Math.sin(Math.min(1, t / 4.4) * Math.PI),
      highpass: 180,
      seed: 791 + bar,
    });
  }

  echo(loop, HARBOUR_EIGHTH * 3, 0.14, true);
  // As with the canyon's guitar, the loudest edges are rounded off, so that it sits as loud as the other tunes.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.3 * loop[i]);
  normalize(loop, 0.36);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Dewdrop Garden: a light waltz on a thumb piano, a reed pipe a long
// way off, and dew dripping from leaf to leaf
// ---------------------------------------------------------------------------

const GARDEN_BPM = 96;
const GARDEN_BEAT = 60 / GARDEN_BPM;
const GARDEN_BARS = 16;
export const GARDEN_LOOP_SECONDS = GARDEN_BARS * 3 * GARDEN_BEAT;

function gardenMusic() {
  const loop = buffer(GARDEN_LOOP_SECONDS);
  // D major.
  const [A4, B4, Cs5, D5, E5, Fs5, G5, A5, B5] = [0, 2, 4, 5, 7, 9, 10, 12, 14].map(note);
  // [beats, note] per bar: it climbs a stem, looks about, and wanders back down.
  const melody = [
    [[1, A4], [0.5, D5], [0.5, E5], [1, Fs5]],
    [[2, A5], [1, Fs5]],
    [[1, B4], [0.5, D5], [0.5, G5], [1, Fs5]],
    [[3, E5]],
    [[1, Fs5], [0.5, E5], [0.5, D5], [1, B4]],
    [[2, D5], [1, B4]],
    [[0.5, E5], [0.5, G5], [1, Fs5], [1, E5]],
    [[2, Cs5], [1, A4]],
    [[0.5, D5], [0.5, Fs5], [1, A5], [1, B5]],
    [[2, B5], [1, G5]],
    [[1, Fs5], [0.5, A5], [0.5, Fs5], [1, D5]],
    [[3, E5]],
    [[1, G5], [0.5, Fs5], [0.5, E5], [1, D5]],
    [[1, Fs5], [1, D5], [1, A4]],
    [[0.5, B4], [0.5, Cs5], [1, E5], [1, Cs5]],
    [[3, D5]],
  ];
  // Each chord's bass note, then the two notes that rock above it on the second and third beats.
  const D = [note(-19), note(-7), note(-3)];
  const G = [note(-26), note(-7), note(-2)];
  const A = [note(-24), note(-8), note(-5)];
  const Bm = [note(-22), note(-7), note(-3)];
  const Em = [note(-17), note(-10), note(-2)];
  const chords = [D, D, G, A, Bm, G, Em, A, D, G, D, Em, G, D, A, D];

  let seed = 820;
  for (let bar = 0; bar < GARDEN_BARS; bar++) {
    const barStart = bar * 3 * GARDEN_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      kalimba(loop, barStart + beat * GARDEN_BEAT, freq, 0.4, true);
      beat += length;
    }
    const [bass, low, high] = chords[bar];
    tone(loop, { at: barStart, dur: GARDEN_BEAT * 1.6, freq: bass, gain: 0.26, attack: 0.012, release: 0.25, decay: 0.6, wave: "triangle", partials: [[1, 1], [2, 0.3]], wrap: true });
    kalimba(loop, barStart + GARDEN_BEAT, low, 0.13, true);
    kalimba(loop, barStart + 2 * GARDEN_BEAT, high, 0.13, true);

    // The reed pipe holds one long note over each pair of bars in the second half.
    if (bar >= 8 && bar % 2 === 0) {
      tone(loop, { at: barStart, dur: GARDEN_BEAT * 5.6, freq: high * 2, gain: 0.07, attack: 0.35, release: 0.8, partials: [[1, 1], [2, 0.2], [3, 0.08]], vibrato: { rate: 4.6, depth: 0.004 }, wrap: true });
    }
    // A drop of dew in every other bar, never on the beat.
    if (bar % 2 === 1) {
      const at = barStart + GARDEN_BEAT * (bar % 4 === 1 ? 1.5 : 2.5);
      const pitch = bar % 4 === 1 ? 1480 : 1180;
      tone(loop, { at, dur: 0.12, freq: (t) => pitch + 2600 * t, gain: 0.06, attack: 0.004, decay: 0.035, wrap: true });
    }
    // A brushed leaf on the second and third beats.
    for (const b of [1, 2]) noise(loop, { at: barStart + b * GARDEN_BEAT, dur: 0.06, gain: 0.02, attack: 0.008, decay: 0.02, lowpass: 5000, highpass: 2200, seed: seed++ });
  }
  echo(loop, GARDEN_BEAT * 1.5, 0.18, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Cogwheel City: a strolling swing on a soft clarinet, over a
// plucked bass and a small brass clock that never quite agrees with it
// ---------------------------------------------------------------------------

/** Four beats to a bar and three quick steps to a beat: a swing. */
const CITY_STEP = 0.2;
const CITY_BAR = CITY_STEP * 12;
const CITY_BARS = 12;
export const CITY_LOOP_SECONDS = CITY_BARS * CITY_BAR;

function cityMusic() {
  const loop = buffer(CITY_LOOP_SECONDS);
  // B flat major, a long way from the garden's D: it is told at once from the tune before it.
  const [A4, Bb4, C5, D5, Eb5, F5, G5, A5, Bb5, C6, D6] = [0, 1, 3, 5, 6, 8, 10, 12, 13, 15, 17].map(note);
  // [steps, note] per bar, null for a breath: out for a stroll, a look up at the towers, and home again.
  const melody = [
    [[2, Bb4], [1, D5], [2, F5], [1, G5], [3, F5], [2, D5], [1, F5]],
    [[2, G5], [1, F5], [2, D5], [1, Bb4], [4, D5], [2, null]],
    [[2, C5], [1, Eb5], [2, G5], [1, Bb5], [3, G5], [2, Eb5], [1, G5]],
    [[2, F5], [1, Eb5], [2, C5], [1, A4], [4, C5], [2, null]],
    [[3, Bb5], [2, G5], [1, Bb5], [3, C6], [3, Bb5]],
    [[3, F5], [2, D5], [1, F5], [4, Bb5], [2, null]],
    [[3, G5], [2, Eb5], [1, G5], [2, A5], [1, G5], [3, Eb5]],
    [[2, F5], [1, G5], [2, A5], [1, C6], [4, F5], [2, null]],
    [[2, Bb4], [1, D5], [2, F5], [1, G5], [3, F5], [2, D5], [1, F5]],
    [[2, G5], [1, Bb5], [2, D6], [1, Bb5], [4, G5], [2, null]],
    [[2, G5], [1, Eb5], [2, C5], [1, Eb5], [2, F5], [1, C5], [2, A4], [1, C5]],
    [[7, Bb4], [5, null]],
  ];
  // Each chord's bass, its root and its fifth, and the three notes that answer it.
  const B = { bass: [note(-23), note(-16)], high: [note(-4), note(1), note(5)] };
  const Gm = { bass: [note(-26), note(-19)], high: [note(-2), note(1), note(5)] };
  const E = { bass: [note(-18), note(-23)], high: [note(-2), note(1), note(6)] };
  const F = { bass: [note(-28), note(-21)], high: [note(-6), note(0), note(3)] };
  const Cm = { bass: [note(-21), note(-26)], high: [note(-2), note(3), note(6)] };
  const chords = [[B, B], [Gm, Gm], [E, E], [F, F], [E, E], [B, B], [Cm, F], [F, F], [B, B], [Gm, Gm], [E, F], [B, B]];

  const CLARINET = [[1, 1], [2, 0.07], [3, 0.26], [4, 0.04], [5, 0.09]];
  let seed = 960;
  for (let bar = 0; bar < CITY_BARS; bar++) {
    const barStart = bar * CITY_BAR;
    let step = 0;
    for (const [length, freq] of melody[bar]) {
      if (freq !== null) {
        tone(loop, {
          at: barStart + step * CITY_STEP,
          dur: length * CITY_STEP * 0.94,
          freq,
          gain: 0.2,
          attack: 0.03,
          release: 0.08,
          partials: CLARINET,
          vibrato: { rate: 4.8, depth: length > 2 ? 0.005 : 0.002 },
          wrap: true,
        });
        // Up among the towers a music box goes along with it, an octave higher.
        if (bar >= 4 && bar < 8) bell(loop, barStart + step * CITY_STEP, freq * 2, 0.045, 0.16, true);
      }
      step += length;
    }
    for (let beat = 0; beat < 4; beat++) {
      const at = barStart + beat * 3 * CITY_STEP;
      const chord = chords[bar][beat < 2 ? 0 : 1];
      // "Oom" on the first and third beats and "pah" on the others.
      if (beat % 2 === 0) pluck(loop, { at, dur: CITY_STEP * 2.7, freq: chord.bass[beat / 2], gain: 0.5, damp: 0.998, bright: 0.32, seed: seed++, wrap: true });
      else chord.high.forEach((freq, i) => pluck(loop, { at: at + i * 0.012, dur: 0.2, freq, gain: 0.12, damp: 0.99, bright: 0.3, seed: seed++, wrap: true }));
      // The clock's pendulum, "tick, tock", and a lighter tick before the next beat.
      tone(loop, { at, dur: 0.06, freq: beat % 2 ? 560 : 700, gain: 0.05, attack: 0.002, decay: 0.014, partials: MARIMBA, wrap: true });
      tone(loop, { at: at + 2 * CITY_STEP, dur: 0.05, freq: 880, gain: 0.02, attack: 0.002, decay: 0.01, partials: MARIMBA, wrap: true });
    }
    // The bigger cog goes round three times to the bar's four beats: they meet again at every bar.
    for (let turn = 0; turn < 3; turn++) {
      const chord = chords[bar][turn < 2 ? 0 : 1];
      bell(loop, barStart + turn * 4 * CITY_STEP, chord.high[turn] * 2, 0.05, 0.13, true);
    }
    // A puff of steam at the end of every fourth bar, a long way off.
    if (bar % 4 === 3) noise(loop, { at: barStart + 9 * CITY_STEP, dur: 0.5, gain: 0.05, attack: 0.12, decay: 0.14, lowpass: 2200, highpass: 300, seed: seed++ });
  }
  echo(loop, CITY_STEP * 3, 0.12, true);
  // A clarinet sounds louder than it measures: a little lower, it sits as loud as the other worlds' tunes.
  normalize(loop, 0.44);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Storybook Castle: a slow round dance for a recorder over a lute,
// with a little hand drum, and the tower's bell far away
// ---------------------------------------------------------------------------

const CASTLE_BPM = 100;
const CASTLE_BEAT = 60 / CASTLE_BPM;
const CASTLE_BARS = 16;
export const CASTLE_LOOP_SECONDS = CASTLE_BARS * 3 * CASTLE_BEAT;

function castleMusic() {
  const loop = buffer(CASTLE_LOOP_SECONDS);
  // G major, but for its seventh note, an F: that is what makes it sound like long ago.
  const [F4, G4, A4, B4, C5, D5, E5, F5, G5, A5] = [-4, -2, 0, 2, 3, 5, 7, 8, 10, 12].map(note);
  // [beats, note] per bar: up the steps and down again, once round the yard, and out over the wall and home.
  const melody = [
    [[1, D5], [0.5, G5], [0.5, F5], [1, E5]],
    [[1.5, E5], [0.5, D5], [1, C5]],
    [[1, D5], [0.5, B4], [0.5, C5], [1, D5]],
    [[2, A4], [1, D5]],
    [[1, D5], [0.5, G5], [0.5, F5], [1, E5]],
    [[1.5, F5], [0.5, E5], [1, C5]],
    [[1, D5], [0.5, C5], [0.5, B4], [1, A4]],
    [[3, G4]],
    [[0.5, B4], [0.5, C5], [1, E5], [1, G5]],
    [[2, E5], [1, C5]],
    [[0.5, A4], [0.5, C5], [1, F5], [1, A5]],
    [[2, G5], [1, D5]],
    [[1, E5], [0.5, G5], [0.5, F5], [1, E5]],
    [[1.5, D5], [0.5, C5], [1, B4]],
    [[0.5, A4], [0.5, B4], [1, C5], [1, A4]],
    [[3, G4]],
  ];
  /** A second recorder keeps the first one company on the way out and home: one long note to a bar, by steps. */
  const second = [null, null, null, null, null, null, null, null, G4, G4, A4, B4, C5, G4, F4, null];
  // Each chord as the lute breaks it: its bass, and three strings above.
  const G = [-26, -14, -10, -7];
  const C = [-21, -14, -9, -5];
  const Dm = [-19, -12, -7, -4];
  const F = [-28, -16, -12, -9];
  const Em = [-17, -14, -10, -5];
  const chords = [G, C, G, Dm, G, F, Dm, G, Em, C, F, G, C, G, Dm, G];
  /** A wooden recorder: almost a pure tone, blown gently, so that every note swells into being. */
  let seed = 1001;
  const recorder = (at, dur, freq, gain) => {
    tone(loop, { at, dur: dur + 0.05, freq, gain, attack: 0.045, release: 0.09, partials: [[1, 1], [2, 0.1], [3, 0.16], [5, 0.03]], vibrato: { rate: 4.8, depth: dur > 0.7 ? 0.005 : 0.002 }, wrap: true });
  };

  for (let bar = 0; bar < CASTLE_BARS; bar++) {
    const barStart = bar * 3 * CASTLE_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      recorder(barStart + beat * CASTLE_BEAT, length * CASTLE_BEAT * 0.94, freq, 0.2);
      beat += length;
    }
    // The lute goes up over the chord and halfway down again, six strings to a bar.
    const [bass, low, middle, high] = chords[bar].map(note);
    [bass, low, middle, high, middle, low].forEach((f, i) =>
      pluck(loop, { at: barStart + i * 0.5 * CASTLE_BEAT, dur: i === 0 ? 1.5 : 0.9, freq: f, gain: i === 0 ? 0.42 : 0.24, damp: 0.995, bright: 0.38, seed: seed++, wrap: true }),
    );
    if (second[bar]) recorder(barStart, 2.7 * CASTLE_BEAT, second[bar], 0.075);
    // A hand drum: one round beat, and two small ones.
    for (const [on, gain, pitch] of [[0, 0.17, 98], [1.5, 0.07, 132], [2, 0.09, 126]]) {
      tone(loop, { at: barStart + on * CASTLE_BEAT, dur: 0.22, freq: (t) => pitch + 40 * Math.exp(-t / 0.02), gain, attack: 0.005, decay: 0.06, partials: [[1, 1], [1.6, 0.25]], wrap: true });
    }
    // The bell in the tower, a long way off, where a line of the tune ends.
    if (bar === 3 || bar === 7 || bar === 11 || bar === 15) bell(loop, barStart + CASTLE_BEAT, bar === 3 || bar === 11 ? note(5) : note(-2), 0.05, 0.5, true);
  }
  echo(loop, CASTLE_BEAT * 0.5, 0.16, true);
  // Quieter than most of the other tunes: four of the castle's games are for listening to words.
  normalize(loop, 0.42);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Lantern Fair: an evening stroll on a small barrel organ, in an easy
// swing, with little bells that answer it at the end of every line
// ---------------------------------------------------------------------------

const FAIR_BEAT = 0.55;
const FAIR_BARS = 12;
export const FUNFAIR_LOOP_SECONDS = FAIR_BARS * 4 * FAIR_BEAT;

function funfairMusic() {
  const loop = buffer(FUNFAIR_LOOP_SECONDS);
  // G major.
  const [E4, Fs4, G4, A4, B4, C5, D5, E5, Fs5, G5] = [-5, -3, -2, 0, 2, 3, 5, 7, 9, 10].map(note);
  // [beats, note] per bar, null for a rest; a pair of notes in one beat swings: a long one and a short one.
  const [LONG, SHORT] = [2 / 3, 1 / 3];
  const melody = [
    [[1, B4], [LONG, D5], [SHORT, B4], [1, G4], [LONG, A4], [SHORT, B4]],
    [[LONG, B4], [SHORT, A4], [1, G4], [2, E4]],
    [[1, C5], [LONG, E5], [SHORT, C5], [1, A4], [LONG, B4], [SHORT, C5]],
    [[LONG, B4], [SHORT, A4], [1, Fs4], [1.7, A4], [0.3, null]],
    [[1, B4], [LONG, D5], [SHORT, B4], [1, G4], [LONG, A4], [SHORT, B4]],
    [[1, E5], [LONG, D5], [SHORT, B4], [1.7, G4], [0.3, null]],
    [[LONG, A4], [SHORT, B4], [1, C5], [LONG, B4], [SHORT, A4], [1, Fs4]],
    [[2.7, G4], [1.3, null]],
    [[1, E5], [1, G5], [LONG, E5], [SHORT, D5], [1, C5]],
    [[1, D5], [LONG, B4], [SHORT, D5], [1.7, G4], [0.3, null]],
    [[LONG, C5], [SHORT, D5], [1, E5], [LONG, C5], [SHORT, B4], [1, A4]],
    [[LONG, Fs4], [SHORT, G4], [1, A4], [LONG, D5], [SHORT, C5], [LONG, A4], [SHORT, Fs4]],
  ];
  // Each half of a bar: the bass note on its first beat, and the chord that answers on its second.
  const G = [note(-26), [note(-10), note(-7), note(-2)]];
  const overD = [note(-19), [note(-10), note(-7), note(-2)]];
  const Em = [note(-17), [note(-10), note(-5), note(-2)]];
  const B = [note(-22), [note(-10), note(-5), note(-2)]];
  const Am = [note(-24), [note(-9), note(-5), note(0)]];
  const E = [note(-29), [note(-9), note(-5), note(0)]];
  const C = [note(-21), [note(-9), note(-5), note(-2)]];
  const overG = [note(-26), [note(-9), note(-5), note(-2)]];
  const D = [note(-19), [note(-9), note(-7), note(-3)]];
  const A = [note(-24), [note(-9), note(-7), note(-3)]];
  const chords = [[G, overD], [Em, B], [Am, E], [D, A], [G, overD], [Em, B], [Am, D], [G, overD], [C, overG], [G, overD], [Am, E], [D, A]];

  // The pipes: round and a little breathy, with the organ's gentle shake in them.
  const PIPES = [[1, 1], [2, 0.36], [3, 0.14], [4, 0.07]];
  const SHAKE = { rate: 1 / (FAIR_BEAT / 3), depth: 0.14 };
  let seed = 881;
  for (let bar = 0; bar < FAIR_BARS; bar++) {
    const barStart = bar * 4 * FAIR_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      const at = barStart + beat * FAIR_BEAT;
      if (freq) {
        tone(loop, { at, dur: length * FAIR_BEAT * 0.9, freq, gain: 0.27, attack: 0.02, release: 0.07, partials: PIPES, tremolo: SHAKE, wrap: true });
        // The smallest pipes play the last four bars along, high and soft.
        if (bar >= 8) tone(loop, { at, dur: length * FAIR_BEAT * 0.8, freq: freq * 2, gain: 0.035, attack: 0.03, release: 0.08, partials: [[1, 1], [2, 0.12]], tremolo: SHAKE, wrap: true });
      }
      beat += length;
    }
    chords[bar].forEach(([bass, chord], half) => {
      const at = barStart + half * 2 * FAIR_BEAT;
      tone(loop, { at, dur: FAIR_BEAT * 0.85, freq: bass, gain: 0.3, attack: 0.02, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.34], [3, 0.1]], wrap: true });
      for (const freq of chord) tone(loop, { at: at + FAIR_BEAT, dur: FAIR_BEAT * 0.42, freq, gain: 0.075, attack: 0.018, release: 0.08, partials: PIPES, wrap: true });
    });
    // A brush on a small drum: on the second and fourth beats, and a lighter one that swings into the first and third.
    for (const [b, gain] of [[1, 0.03], [1 + LONG, 0.015], [3, 0.03], [3 + LONG, 0.015]]) {
      noise(loop, { at: barStart + b * FAIR_BEAT, dur: 0.09, gain, attack: 0.012, decay: 0.03, lowpass: 4200, highpass: 1400, seed: seed++ });
    }
  }
  // The little bells answer in the last beats of a line, when the pipes have done.
  const answers = [[3, 3, [Fs5, A4 * 2]], [7, 2.7, [G5, B4 * 2, D5 * 2]], [9, 3, [D5, G5]]];
  for (const [bar, from, notes] of answers) {
    notes.forEach((freq, i) => bell(loop, (bar * 4 + from + i * SHORT) * FAIR_BEAT, freq, 0.085, 0.26, true));
  }
  echo(loop, FAIR_BEAT * LONG, 0.12, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Skylark Airfield: somebody whistles as they look up at the sky, over
// a strummed ukulele; a horn joins in, and a lark answers where the tune rests
// ---------------------------------------------------------------------------

const AIRFIELD_BEAT = 0.56;
const AIRFIELD_BARS = 12;
export const AIRFIELD_LOOP_SECONDS = Math.round(AIRFIELD_BARS * 4 * AIRFIELD_BEAT * 1000) / 1000;

function airfieldMusic() {
  const loop = buffer(AIRFIELD_LOOP_SECONDS);
  // E flat major.
  const [G4, Ab4, Bb4, C5, D5, Eb5, F5, G5, Ab5, Bb5, C6] = [-2, -1, 1, 3, 5, 6, 8, 10, 11, 13, 15].map(note);
  // [beats, note] per bar, null for a rest: a run up like a plane's over the grass, a long note in the air, and gently down again; each time from a little higher.
  const melody = [
    [[0.5, G4], [0.5, Bb4], [0.5, Eb5], [0.5, F5], [2, G5]],
    [[0.5, F5], [0.5, G5], [1, Eb5], [1.6, C5], [0.4, null]],
    [[0.5, Ab4], [0.5, C5], [0.5, Eb5], [0.5, G5], [2, Ab5]],
    [[0.5, G5], [0.5, Ab5], [1, F5], [1.5, D5], [0.5, null]],
    [[0.5, Bb4], [0.5, Eb5], [0.5, G5], [0.5, Ab5], [2, Bb5]],
    [[0.5, Ab5], [0.5, Bb5], [1, G5], [1.6, D5], [0.4, null]],
    [[0.5, C5], [0.5, Eb5], [1, Ab5], [0.5, G5], [0.5, F5], [1, D5]],
    [[2.6, Eb5], [1.4, null]],
    [[1.5, C6], [0.5, Bb5], [0.5, Ab5], [0.5, G5], [1, Ab5]],
    [[1.5, Bb5], [0.5, Ab5], [0.5, G5], [0.5, F5], [1, G5]],
    [[1, Ab5], [0.5, F5], [0.5, G5], [0.5, Ab5], [0.5, Bb5], [1, C6]],
    [[1.5, Bb5], [0.5, Ab5], [1, F5], [1, null]],
  ];
  // Each half of a bar: the bass, the four strings of the ukulele, and the horn's note.
  const Eb = { bass: note(-30), strings: [-2, 1, 6, 10], horn: note(-2) };
  const overBb = { bass: note(-23), strings: [-2, 1, 6, 10], horn: note(-2) };
  const Cm = { bass: note(-21), strings: [-2, 3, 6, 10], horn: note(-6) };
  const lowG = { bass: note(-26), strings: [-2, 3, 6, 10], horn: note(-6) };
  const Ab = { bass: note(-25), strings: [-1, 3, 6, 11], horn: note(-1) };
  const overEb = { bass: note(-18), strings: [-1, 3, 6, 11], horn: note(-6) };
  const Bb = { bass: note(-23), strings: [-4, 1, 5, 8], horn: note(-4) };
  const Bb7 = { bass: note(-28), strings: [-1, 1, 5, 8], horn: note(-7) };
  const Gm = { bass: note(-26), strings: [-2, 1, 5, 10], horn: note(-7) };
  const overD = { bass: note(-19), strings: [-2, 1, 5, 10], horn: note(-4) };
  const Fm = { bass: note(-28), strings: [-4, -1, 3, 8], horn: note(-1) };
  const overC = { bass: note(-21), strings: [-4, -1, 3, 8], horn: note(-4) };
  const chords = [[Eb, overBb], [Cm, lowG], [Ab, overEb], [Bb, Bb7], [Eb, overBb], [Gm, overD], [Ab, Bb7], [Eb, overBb], [Ab, overEb], [Eb, lowG], [Fm, overC], [Bb, Bb7]];

  let seed = 1021;
  let last = G4;
  for (let bar = 0; bar < AIRFIELD_BARS; bar++) {
    const barStart = bar * 4 * AIRFIELD_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      const at = barStart + beat * AIRFIELD_BEAT;
      beat += length;
      if (!freq) continue;
      // Whoever whistles slides from note to note, and lets the long ones tremble a little.
      const from = last;
      const dur = length * AIRFIELD_BEAT * 0.96;
      const long = length >= 1.5;
      const glide = (t) => (freq + (from - freq) * Math.exp(-t / 0.022)) * (long ? 1 + 0.009 * Math.min(1, t / 0.5) * Math.sin(TAU * 5.4 * t) : 1);
      tone(loop, { at, dur, freq: glide, gain: 0.25, attack: 0.03, release: 0.07, partials: [[1, 1], [2, 0.05], [3, 0.02]], wrap: true });
      last = freq;
    }
    chords[bar].forEach(({ bass, strings, horn }, half) => {
      const at = barStart + half * 2 * AIRFIELD_BEAT;
      tone(loop, { at, dur: AIRFIELD_BEAT * 1.5, freq: bass, gain: 0.26, attack: 0.012, decay: 0.55, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.16]], wrap: true });
      // Down on the beat, and down and up again on the next: "dum, da-da".
      for (const [b, up, gain] of [[0, false, 0.13], [1, false, 0.16], [1.5, true, 0.1]]) {
        const order = up ? [...strings].reverse() : strings;
        order.forEach((n, i) => pluck(loop, { at: at + b * AIRFIELD_BEAT + i * 0.011, dur: 0.42, freq: note(n), gain, damp: 0.982, bright: 0.35, seed: seed++, wrap: true }));
      }
      if (bar >= 4) tone(loop, { at, dur: AIRFIELD_BEAT * 1.94, freq: horn, gain: bar >= 8 ? 0.085 : 0.06, attack: 0.12, release: 0.16, wave: "triangle", partials: [[1, 1], [2, 0.42], [3, 0.16], [4, 0.05]], wrap: true });
    });
    // A brush on a small drum, on the second and the fourth beat.
    for (const b of [1, 3]) noise(loop, { at: barStart + b * AIRFIELD_BEAT, dur: 0.1, gain: 0.03, attack: 0.012, decay: 0.032, lowpass: 4200, highpass: 1500, seed: seed++ });
  }
  // The lark, far up: two notes that turn about, very quick, where the whistling rests for breath.
  for (const [bar, from, low] of [[3, 3.35, 18], [7, 2.75, 20], [11, 3, 18]]) {
    for (let i = 0; i < 9; i++) {
      const loud = Math.min(1, (i + 1) / 3) * Math.min(1, (9 - i) / 4);
      tone(loop, { at: (bar * 4 + from) * AIRFIELD_BEAT + i * 0.064, dur: 0.058, freq: (t) => note(low + (i % 2) * 2) * (1 + 0.012 * i + 0.7 * t), gain: 0.038 * loud, attack: 0.01, release: 0.02, partials: [[1, 1], [2, 0.08]], wrap: true });
    }
  }
  echo(loop, AIRFIELD_BEAT * 0.75, 0.13, true);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for the last chapter, over the wide sea: the first island's tune gone
// to sleep, in slow waltz time on a music box, over a harp, and over a sea that
// comes in and goes out as slowly as the clouds breathe
// ---------------------------------------------------------------------------

/** How long a sleeping cloud takes to breathe in and out (src/game/chapter/snores.ts): two bars of the tune. */
const CLOUD_BREATH = 4.4;
const SEA_BEAT = CLOUD_BREATH / 6;
const SEA_BARS = 16;
export const SEA_LOOP_SECONDS = Math.round(SEA_BARS * 3 * SEA_BEAT * 1000) / 1000;

function seaMusic() {
  const loop = buffer(SEA_LOOP_SECONDS);
  // [beats, note] per bar: every bar of the first island's tune takes two here.
  const melody = [
    [[2, N.G5], [1, N.E5]],
    [[1, N.C5], [1, N.D5], [1, N.E5]],
    [[2, N.A5], [1, N.G5]],
    [[3, N.E5]],
    [[2, N.F5], [1, N.A5]],
    [[2, N.C6], [1, N.A5]],
    [[1.5, N.G5], [0.5, N.A5], [1, N.G5]],
    [[3, N.D5]],
    [[2, N.E5], [1, N.G5]],
    [[2, N.C6], [1, N.G5]],
    [[1, N.A5], [1, N.C6], [1, N.A5]],
    [[3, N.E5]],
    [[2, N.F5], [1, N.E5]],
    [[2, N.D5], [1, N.F5]],
    [[2, N.G5], [1, N.D5]],
    [[3, N.C5]],
  ];
  /** Somebody hums along the second time round: one long note to a bar. */
  const hum = [null, null, null, null, null, null, null, null, N.C5, N.E5, N.C5, N.B4, N.A4, N.A4, N.B4, N.G4];
  // The four strings of the harp that each chord is broken over, from its bass up.
  const C = [-21, -14, -9, -5].map(note);
  const overE = [-17, -14, -9, -5].map(note);
  const Am = [-24, -17, -12, -9].map(note);
  const F = [-28, -21, -12, -9].map(note);
  const G = [-26, -19, -14, -10].map(note);
  const Em = [-29, -17, -14, -10].map(note);
  const Dm = [-19, -12, -7, -4].map(note);
  const chords = [C, C, Am, Am, F, F, G, G, C, overE, Am, Em, F, Dm, G, C];

  let seed = 1501;
  for (let bar = 0; bar < SEA_BARS; bar++) {
    const barStart = bar * 3 * SEA_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      bell(loop, barStart + beat * SEA_BEAT, freq, 0.25, 0.3 + length * 0.17, true);
      beat += length;
    }
    // Up the harp and halfway down again, like a small wave.
    const [bass, low, middle, high] = chords[bar];
    [bass, low, middle, high, middle, low].forEach((freq, i) =>
      pluck(loop, { at: barStart + i * 0.5 * SEA_BEAT, dur: i === 0 ? 2.1 : 1.3, freq, gain: i === 0 ? 0.3 : 0.17, damp: 0.9965, bright: 0.3, seed: seed++, wrap: true }),
    );
    // Warm strings under it all, that swell into every bar and out into the next.
    for (const freq of [low, middle, high]) {
      tone(loop, { at: barStart, dur: 3 * SEA_BEAT + 0.8, freq, gain: 0.034, attack: 0.8, release: 0.8, wave: "triangle", partials: [[1, 1], [2, 0.4], [3, 0.16], [4, 0.05]], vibrato: { rate: 4.4, depth: 0.003 }, wrap: true });
    }
    if (hum[bar]) tone(loop, { at: barStart, dur: 2.9 * SEA_BEAT, freq: hum[bar], gain: 0.07, attack: 0.22, release: 0.4, partials: OCARINA, vibrato: { rate: 4.6, depth: 0.006 }, wrap: true });
  }
  echo(loop, SEA_BEAT * 0.75, 0.18, true);
  // The sea, very softly: in and out once to a breath, and quite still where the tune goes round.
  const surf = buffer(SEA_LOOP_SECONDS);
  noise(surf, { dur: SEA_LOOP_SECONDS, gain: 0.42, attack: 0.01, decay: 1e6, lowpass: 640, highpass: 120, seed: 1493 });
  for (let i = 0; i < loop.length; i++) loop[i] += surf[i] * Math.sin((Math.PI * i) / SR / CLOUD_BREATH) ** 2;
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for the party: a dance through the tunes of seven islands, each on its
// own instrument and all in one key, and then everybody together
// ---------------------------------------------------------------------------

/** The beat to which everybody hops (src/game/chapter/party.ts). */
const PARTY_BEAT = 0.525;
const PARTY_BARS = 16;
export const PARTY_LOOP_SECONDS = Math.round(PARTY_BARS * 4 * PARTY_BEAT * 1000) / 1000;

function partyMusic() {
  const loop = buffer(PARTY_LOOP_SECONDS);
  // [beats, note] per bar, null for a rest: two bars of each island's tune, just as it begins there.
  const melody = [
    [[1, N.G5], [1, N.E5], [0.5, N.C5], [0.5, N.D5], [1, N.E5]], // Rainbow Forest
    [[1, N.A5], [1, N.G5], [2, N.E5]],
    [[1, N.E5], [0.5, N.G5], [1, N.C6], [0.5, N.G5], [1, N.E5]], // Seashell Bay
    [[1, N.F5], [0.5, N.A5], [1, N.C6], [0.5, N.A5], [1, N.F5]],
    [[1, N.E5], [0.5, N.G5], [0.5, N.E5], [1, N.C5], [1, N.G4]], // Dino Valley
    [[0.5, N.C5], [0.5, N.D5], [1, N.E5], [2, N.G5]],
    [[0.5, N.G4], [0.5, N.C5], [1, N.E5], [0.5, N.D5], [0.5, N.C5], [1, N.G4]], // Breezy Peaks
    [[0.5, N.B4], [0.5, N.D5], [1, N.G5], [0.5, N.F5], [0.5, N.D5], [1, N.B4]],
    [[0.5, N.C5], [0.5, N.C5], [1, N.E5], [0.5, N.C5], [0.5, N.C5], [1, N.G5]], // Builder's Town
    [[0.5, N.E5], [0.5, N.E5], [1, N.G5], [2, N.C6]],
    [[0.5, N.G4], [0.5, N.C5], [0.5, N.E5], [0.5, N.G5], [1, N.A5], [1, N.G5]], // Turbo Canyon
    [[0.5, N.E5], [0.5, N.C5], [1, N.D5], [2, N.C5]],
    [[0.5, N.E5], [0.5, N.G5], [0.5, N.C6], [0.5, N.D6], [2, N.E6]], // Skylark Airfield
    [[0.5, N.D6], [0.5, N.E6], [1, N.C6], [1.6, N.A5], [0.4, null]],
    [[1, N.F5], [1, N.G5], [1, N.A5], [1, N.B5]], // and everybody
    [[3, N.C6], [1, null]],
  ];
  // Each half of a bar: the bass's two notes, and the chord that answers it on the off-beat.
  const C = { bass: [N.C3, N.G2], pah: [N.E4, N.G4, N.C5] };
  const F = { bass: [N.F2 * 2, N.C3], pah: [N.F4, N.A4, N.C5] };
  const G = { bass: [N.G2, N.D4 / 2], pah: [N.D4, N.G4, N.B4] };
  const Am = { bass: [N.A2, N.E4 / 2], pah: [N.E4, N.A4, N.C5] };
  const chords = [[C, C], [Am, Am], [C, C], [F, F], [C, C], [C, G], [C, C], [G, G], [C, C], [C, F], [C, C], [G, C], [C, C], [Am, Am], [F, G], [C, C]];

  let seed = 1601;
  let last = N.C5;
  const musicBox = (at, beats, freq, loud = 1) => bell(loop, at, freq, 0.27 * loud, 0.2 + beats * 0.15, true);
  const steelPan = (at, beats, freq, loud = 1) =>
    tone(loop, { at, dur: (0.16 + beats * 0.14) * 5, freq, gain: 0.23 * loud, attack: 0.004, release: 0.05, decay: 0.16 + beats * 0.14, partials: STEEL, wrap: true });
  const marimba = (at, beats, freq, loud = 1) => {
    tone(loop, { at, dur: 0.7, freq, gain: 0.25 * loud, attack: 0.002, decay: 0.17, partials: MARIMBA, wrap: true });
    tone(loop, { at, dur: beats * PARTY_BEAT * 0.9, freq, gain: 0.08 * loud, attack: 0.04, release: 0.08, partials: OCARINA, vibrato: { rate: 5, depth: 0.005 }, wrap: true });
  };
  const squeezebox = (at, beats, freq, loud = 1) => {
    for (const [detune, gain] of [[1, 0.115], [1.004, 0.08]]) {
      tone(loop, { at, dur: beats * PARTY_BEAT * 0.9, freq: freq * detune, gain: gain * loud, attack: 0.02, release: 0.07, partials: REED, vibrato: { rate: 5.5, depth: 0.003 }, wrap: true });
    }
  };
  const xylophone = (at, beats, freq, loud = 1) => {
    tone(loop, { at, dur: 0.6, freq, gain: (beats >= 2 ? 0.36 : 0.33) * loud, attack: 0.002, decay: beats >= 2 ? 0.24 : 0.15, partials: XYLOPHONE, wrap: true });
    if (beats >= 1) bell(loop, at, freq * 2, 0.03 * loud, 0.16, true);
  };
  const banjo = (at, beats, freq) => {
    // With its echo off the red rocks.
    for (const [late, gain] of [[0, 1.05], [0.11, 0.3]]) pluck(loop, { at: at + late, dur: beats * PARTY_BEAT * 0.95, freq, gain, damp: 0.995, bright: 0.6, seed: seed++, wrap: true });
  };
  /** Whoever whistles slides from note to note. */
  const whistle = (at, beats, freq) => {
    const from = last;
    tone(loop, { at, dur: beats * PARTY_BEAT * 0.96, freq: (t) => (freq + (from - freq) * Math.exp(-t / 0.022)) * (1 + (beats >= 1.5 ? 0.008 : 0) * Math.min(1, t / 0.5) * Math.sin(TAU * 5.4 * t)), gain: 0.17, attack: 0.03, release: 0.07, partials: [[1, 1], [2, 0.05], [3, 0.02]], wrap: true });
    // And a horn an octave under it.
    tone(loop, { at, dur: beats * PARTY_BEAT * 0.94, freq: freq / 2, gain: 0.1, attack: 0.04, release: 0.09, wave: "triangle", partials: [[1, 1], [2, 0.42], [3, 0.16], [4, 0.05]], wrap: true });
  };
  /** All of them at once, and the squeezebox plays the voice under it as well: a third lower all the way up, and home on the chord. */
  const under = new Map([[N.F5, N.D5], [N.G5, N.E5], [N.A5, N.F5], [N.B5, N.G5], [N.C6, N.E5]]);
  const everybody = (at, beats, freq) => {
    musicBox(at, beats, freq * 2, 0.2);
    steelPan(at, beats, freq, 0.34);
    marimba(at, beats, freq, 0.33);
    xylophone(at, beats, freq, 0.26);
    squeezebox(at, beats, freq, 0.52);
    squeezebox(at, beats, under.get(freq), 0.43);
  };
  const players = [musicBox, steelPan, marimba, squeezebox, xylophone, banjo, whistle, everybody];

  for (let bar = 0; bar < PARTY_BARS; bar++) {
    const barStart = bar * 4 * PARTY_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      if (freq) {
        players[bar >> 1](barStart + beat * PARTY_BEAT, length, freq);
        last = freq;
      }
      beat += length;
    }
    const [one, two] = chords[bar];
    for (const [half, { bass, pah }] of [one, two].entries()) {
      const at = barStart + half * 2 * PARTY_BEAT;
      // "Oom": the root, and its fifth if the chord stays; the octave above it carries it on a phone.
      tone(loop, { at, dur: PARTY_BEAT * 1.1, freq: bass[half === 1 && one === two ? 1 : 0], gain: 0.23, attack: 0.008, release: 0.1, decay: 0.3, wave: "triangle", partials: [[1, 1], [2, 0.55], [3, 0.2]], wrap: true });
      // "Pah": a light strum and a clap of soft hands.
      pah.forEach((freq, i) => {
        pluck(loop, { at: at + PARTY_BEAT + i * 0.01, dur: 0.3, freq, gain: 0.12, damp: 0.985, bright: 0.35, seed: seed++, wrap: true });
        tone(loop, { at: at + PARTY_BEAT, dur: 0.24, freq, gain: 0.036, attack: 0.004, decay: 0.07, partials: MARIMBA, wrap: true });
      });
      for (const late of [0, 0.011, 0.024]) noise(loop, { at: at + PARTY_BEAT + late, dur: 0.09, gain: 0.055, attack: 0.004, decay: 0.022, lowpass: 2600, highpass: 800, seed: seed++ });
    }
    // A shaker between the beats.
    for (let i = 0; i < 4; i++) noise(loop, { at: barStart + (i + 0.5) * PARTY_BEAT, dur: 0.06, gain: 0.022, attack: 0.008, decay: 0.018, lowpass: 7000, highpass: 3400, seed: seed++ });
  }
  // Up the bells where everybody takes a breath, and round again.
  [N.E6, N.G6, N.C7].forEach((freq, i) => bell(loop, ((PARTY_BARS - 1) * 4 + 3 + i / 3) * PARTY_BEAT, freq, 0.055, 0.2, true));
  echo(loop, PARTY_BEAT * 0.75, 0.1, true);
  // Plucked and struck notes are all edge: the loudest moments are rounded off, so that the dance sits as loud as the islands' tunes.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.9 * loop[i]);
  normalize(loop, 0.5);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// Music for Friendship Field: follow the leader. Milo whistles, and everybody
// plays it after him, closer and closer behind him, until they all play it
// together; and then come the big ones, half as fast
// ---------------------------------------------------------------------------

/** As fast as somebody skips. */
const FIELD_BEAT = 0.5;
const FIELD_BARS = 24;
export const FIELD_LOOP_SECONDS = FIELD_BARS * 4 * FIELD_BEAT;

function fieldMusic() {
  const loop = buffer(FIELD_LOOP_SECONDS);
  // A skip is a long step and a short one.
  const [L, S] = [2 / 3, 1 / 3];
  // [beats, note] per bar, null for a rest.
  const melody = [
    [[L, N.C5], [S, N.D5], [L, N.E5], [S, N.C5], [1, N.G5], [1, N.G5]], // Milo,
    [[L, N.A5], [S, N.G5], [L, N.F5], [S, N.D5], [2, N.G5]],
    [[L, N.C5], [S, N.D5], [L, N.E5], [S, N.C5], [1, N.G5], [1, N.G5]], // and the small ones after him
    [[L, N.A5], [S, N.G5], [L, N.F5], [S, N.D5], [2, N.G5]],
    [[L, N.D5], [S, N.E5], [L, N.F5], [S, N.D5], [1, N.A5], [1, N.A5]], // a step higher,
    [[L, N.B5], [S, N.A5], [L, N.G5], [S, N.E5], [2, N.C6]],
    [[L, N.D5], [S, N.E5], [L, N.F5], [S, N.D5], [1, N.A5], [1, N.A5]], // and others after him
    [[L, N.B5], [S, N.A5], [L, N.G5], [S, N.E5], [2, N.C6]],
    [[L, N.A5], [S, N.C6], [L, N.A5], [S, N.F5], [2, N.A5]], // One bar,
    [[L, N.A5], [S, N.C6], [L, N.A5], [S, N.F5], [2, N.A5]],
    [[L, N.E5], [S, N.G5], [1, N.C6], [L, N.E5], [S, N.G5], [1, N.C6]], // half a bar,
    [[L, N.D5], [S, N.G5], [1, N.B5], [L, N.D5], [S, N.G5], [1, N.B5]],
    [[L, N.C5], [S, N.D5], [L, N.E5], [S, N.C5], [1, N.G5], [1, N.G5]], // and all together:
    [[L, N.A5], [S, N.G5], [L, N.F5], [S, N.D5], [2, N.G5]],
    [[L, N.C6], [S, N.B5], [L, N.A5], [S, N.G5], [L, N.F5], [S, N.E5], [L, N.D5], [S, N.B4]],
    [[2, N.C5], [2, null]], // stamp, stamp!
    [[2 * L, N.C4], [2 * S, N.D4], [2 * L, N.E4], [2 * S, N.C4]], // Here come the big ones.
    [[2, N.G4], [2, N.G4]],
    [[2 * L, N.A4], [2 * S, N.G4], [2 * L, N.F4], [2 * S, N.D4]],
    [[4, N.G4]],
    [[2 * L, N.D4], [2 * S, N.E4], [2 * L, N.F4], [2 * S, N.D4]],
    [[2, N.A4], [2, N.A4]],
    [[2 * L, N.B4], [2 * S, N.A4], [2 * L, N.G4], [2 * S, N.E4]],
    [[4, N.C5]],
  ];
  // Each half of a bar: the bass's two notes, and the chord that answers it on the off-beat.
  const C = { bass: [N.C3, N.G2], pah: [N.E4, N.G4, N.C5] };
  const F = { bass: [N.F2 * 2, N.C3], pah: [N.F4, N.A4, N.C5] };
  const G = { bass: [N.G2, N.D4 / 2], pah: [N.D4, N.G4, N.B4] };
  const Dm = { bass: [N.D4 / 2, N.A2], pah: [N.D4, N.F4, N.A4] };
  const Am = { bass: [N.A2, N.E4 / 2], pah: [N.E4, N.A4, N.C5] };
  const chords = [
    [C, C], [F, G], [C, C], [F, G], [Dm, Dm], [G, C], [Dm, Dm], [G, C],
    [F, F], [F, F], [C, C], [G, G], [C, C], [F, G], [F, G], [C, C],
    [C, C], [C, Am], [F, Dm], [G, G], [Dm, Dm], [F, Dm], [G, G], [C, G],
  ];
  // The third below each note of the tune, for a second voice.
  const under = new Map([[N.B4, N.G4], [N.C5, N.G4], [N.D5, N.B4], [N.E5, N.C5], [N.F5, N.D5], [N.G5, N.E5], [N.A5, N.F5], [N.B5, N.G5], [N.C6, N.E5]]);

  let seed = 1701;
  let last = N.C5;
  /** Milo on his wooden whistle: round, with a little breath in it, and it slides from note to note. */
  const whistle = (at, beats, freq) => {
    const from = last;
    const slides = (t) => (freq + (from - freq) * Math.exp(-t / 0.016)) * (1 + (beats >= 1.5 ? 0.007 : 0) * Math.min(1, t / 0.4) * Math.sin(TAU * 5.2 * t));
    tone(loop, { at, dur: beats * FIELD_BEAT * 0.9, freq: slides, gain: 0.185, attack: 0.022, release: 0.06, partials: [[1, 1], [2, 0.16], [3, 0.08]], wrap: true });
    noise(loop, { at, dur: Math.min(0.16, beats * FIELD_BEAT), gain: 0.045, attack: 0.012, decay: 0.05, lowpass: 4200, highpass: 1500, seed: seed++ });
  };
  const musicBox = (at, beats, freq, loud = 1) => bell(loop, at, freq, 0.25 * loud, 0.16 + beats * 0.12, true);
  const marimba = (at, beats, freq, loud = 1) => tone(loop, { at, dur: 0.7, freq, gain: 0.27 * loud, attack: 0.002, decay: 0.13 + 0.05 * beats, partials: MARIMBA, wrap: true });
  const steelPan = (at, beats, freq, loud = 1) =>
    tone(loop, { at, dur: (0.13 + beats * 0.13) * 5, freq, gain: 0.21 * loud, attack: 0.004, release: 0.05, decay: 0.13 + beats * 0.13, partials: STEEL, wrap: true });
  const xylophone = (at, beats, freq, loud = 1) => tone(loop, { at, dur: 0.6, freq, gain: 0.3 * loud, attack: 0.002, decay: 0.09 + 0.05 * beats, partials: XYLOPHONE, wrap: true });
  const squeezebox = (at, beats, freq, loud = 1) => {
    for (const [detune, gain] of [[1, 0.11], [1.004, 0.08]]) {
      tone(loop, { at, dur: beats * FIELD_BEAT * 0.86, freq: freq * detune, gain: gain * loud, attack: 0.018, release: 0.06, partials: REED, vibrato: { rate: 5.5, depth: 0.003 }, wrap: true });
    }
  };
  /** Small ones, with the second voice under them. */
  const small = (at, beats, freq) => {
    marimba(at, beats, freq, 1.4);
    marimba(at + 0.008, beats, under.get(freq), 0.5);
    musicBox(at, beats, freq * 2, 0.26);
  };
  const others = (at, beats, freq) => {
    steelPan(at, beats, freq, 1.12);
    xylophone(at, beats, freq, 0.45);
    steelPan(at + 0.008, beats, under.get(freq), 0.42);
  };
  const third = (at, beats, freq) => {
    squeezebox(at, beats, freq);
    squeezebox(at, beats, under.get(freq), 0.6);
    marimba(at, beats, freq, 0.4);
  };
  const everybody = (at, beats, freq) => {
    whistle(at, beats, freq);
    marimba(at, beats, freq, 0.6);
    steelPan(at, beats, freq, 0.5);
    xylophone(at, beats, freq, 0.3);
    squeezebox(at, beats, under.get(freq), 0.6);
    musicBox(at, beats, freq * 2, 0.26);
  };
  /** The big ones: a warm horn with a cello's hum in it. */
  const big = (at, beats, freq) => {
    for (const [detune, gain] of [[1, 0.17], [1.0035, 0.11]]) {
      tone(loop, { at, dur: beats * FIELD_BEAT * 0.97, freq: freq * detune, gain, attack: 0.07, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.52], [3, 0.26], [4, 0.12], [5, 0.05]], vibrato: { rate: 4.8, depth: 0.0045 }, wrap: true });
    }
    tone(loop, { at, dur: beats * FIELD_BEAT * 0.97, freq: freq / 2, gain: 0.08, attack: 0.08, release: 0.12, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.2]], wrap: true });
  };
  /** Who plays each half of a bar. */
  const players = [whistle, whistle, small, small, whistle, whistle, others, others, whistle, third].flatMap((who) => [who, who]);
  players.push(whistle, small, whistle, others);
  while (players.length < 32) players.push(everybody);
  while (players.length < 2 * FIELD_BARS) players.push(big);

  for (let bar = 0; bar < FIELD_BARS; bar++) {
    const barStart = bar * 4 * FIELD_BEAT;
    let beat = 0;
    for (const [length, freq] of melody[bar]) {
      if (freq) {
        players[bar * 2 + (beat >= 2 - 1e-9 ? 1 : 0)](barStart + beat * FIELD_BEAT, length, freq);
        last = freq;
      }
      beat += length;
    }
    for (const [half, { bass, pah }] of chords[bar].entries()) {
      const at = barStart + half * 2 * FIELD_BEAT;
      const who = players[bar * 2 + half];
      const same = chords[bar][0] === chords[bar][1];
      if (who === big) {
        // Wide and quiet: a long low note, and a harp that goes up through the chord.
        if (half === 0 || !same) tone(loop, { at, dur: FIELD_BEAT * (same ? 4 : 2) * 1.02, freq: bass[0], gain: 0.15, attack: 0.05, release: 0.2, wave: "triangle", partials: [[1, 1], [2, 0.5], [3, 0.16]], wrap: true });
        [0, L, 1, 1 + L].forEach((late, i) => pluck(loop, { at: at + late * FIELD_BEAT, dur: 0.9, freq: i === 3 ? pah[0] * 2 : pah[i], gain: 0.2, damp: 0.994, bright: 0.38, seed: seed++, wrap: true }));
        continue;
      }
      // While he whistles by himself they listen; and when they play it after him they dance.
      const full = who === whistle ? 0.62 : who === everybody ? 1.15 : 1;
      // "Oom": the root, and its fifth if the chord stays; the octave above it carries it on a phone.
      tone(loop, { at, dur: FIELD_BEAT * 1.05, freq: bass[half === 1 && same ? 1 : 0], gain: 0.23 * full, attack: 0.008, release: 0.1, decay: 0.28, wave: "triangle", partials: [[1, 1], [2, 0.55], [3, 0.2]], wrap: true });
      // "Pah": a light strum.
      pah.forEach((freq, i) => {
        pluck(loop, { at: at + FIELD_BEAT + i * 0.01, dur: 0.3, freq, gain: 0.13 * full, damp: 0.985, bright: 0.35, seed: seed++, wrap: true });
        tone(loop, { at: at + FIELD_BEAT, dur: 0.22, freq, gain: 0.036 * full, attack: 0.004, decay: 0.07, partials: MARIMBA, wrap: true });
      });
      // Soft hands clap when it is not only him.
      if (who !== whistle) for (const late of [0, 0.011, 0.024]) noise(loop, { at: at + FIELD_BEAT + late, dur: 0.09, gain: 0.05, attack: 0.004, decay: 0.022, lowpass: 2600, highpass: 800, seed: seed++ });
      // Feet that skip along in the grass: one pair, or many.
      for (const [late, gain] of [[0, 1], [L, 0.55], [1, 0.8], [1 + L, 0.55]]) {
        noise(loop, { at: at + late * FIELD_BEAT, dur: 0.07, gain: gain * (who === whistle ? 0.045 : 0.09), attack: 0.006, decay: 0.018, lowpass: who === whistle ? 2400 : 1500, highpass: 260, seed: seed++ });
      }
    }
  }
  // Stamp, stamp!
  for (const beat of [2, 3]) {
    const at = (15 * 4 + beat) * FIELD_BEAT;
    tone(loop, { at, dur: 0.24, freq: (t) => 96 + 60 * Math.exp(-t / 0.03), gain: 0.42, attack: 0.004, release: 0.05, decay: 0.07, partials: [[1, 1], [2, 0.4]] });
    for (const late of [0, 0.012, 0.027, 0.041]) noise(loop, { at: at + late, dur: 0.1, gain: 0.09, attack: 0.004, decay: 0.024, lowpass: 2200, highpass: 420, seed: seed++ });
  }
  // The bells call him back, and it begins again.
  [[2, N.G5], [2 + L, N.A5], [3, N.B5]].forEach(([beat, freq]) => bell(loop, ((FIELD_BARS - 1) * 4 + beat) * FIELD_BEAT, freq, 0.07, 0.2, true));
  echo(loop, FIELD_BEAT * 0.75, 0.1, true);
  // Struck notes are all edge: the loudest moments are rounded off, as at the party.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.7 * loop[i]);
  normalize(loop, 0.41);
  return padLoop(loop);
}

// ---------------------------------------------------------------------------
// The kart's engine: a soft, low putter on a seamless loop, which the game
// plays faster and louder as the kart speeds up
// ---------------------------------------------------------------------------

/**
 * 49 MP3 frames of 1,152 sounds each, and a whole number of milliseconds: the
 * loop is then encoded alike every time round, and joins up exactly.
 */
export const ENGINE_LOOP_SECONDS = 1.28;
/** Sound before and after the loop, as with the music, so MP3 padding can never cause a gap. */
const ENGINE_PAD_SECONDS = 0.25;

function engine() {
  const loop = new Float32Array(Math.round(ENGINE_LOOP_SECONDS * SR));
  // Everything in it turns a whole number of times round the loop, so that it joins up seamlessly.
  const turns = (perSecond) => Math.round(perSecond * ENGINE_LOOP_SECONDS) / ENGINE_LOOP_SECONDS;
  // A low hum and a hum a hair higher, which beat together like a real engine's unevenness.
  const HUM = turns(84);
  const HIGHER = HUM + 1 / ENGINE_LOOP_SECONDS;
  const PUTTS = turns(21);
  const OVERTONES = [[1, 1], [2, 0.7], [3, 0.45], [4, 0.3], [5, 0.18], [6, 0.1]];
  // The rumble of the exhaust: noise softened twice over, so it rumbles and never hisses,
  // and run round the loop twice, so that it joins up too.
  const rand = makeNoise(571);
  const raw = Float32Array.from(loop, () => rand());
  const rumble = new Float32Array(loop.length);
  const smooth = 1 - Math.exp((-TAU * 450) / SR);
  let low = 0;
  let lower = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      low += (raw[i] - low) * smooth;
      lower += (low - lower) * smooth;
      rumble[i] = lower;
    }
  }
  for (let i = 0; i < loop.length; i++) {
    const t = i / SR;
    const phase = (t * PUTTS) % 1;
    // Each putt swells quickly and dies away, smoothly, so nothing clicks.
    const putt = phase < 0.15 ? Math.sin((phase / 0.15) * (Math.PI / 2)) : Math.exp(-(phase - 0.15) * 6);
    let hum = 0;
    for (const [multiple, gain] of OVERTONES) {
      hum += gain * (Math.sin(TAU * HUM * multiple * t) + 0.5 * Math.sin(TAU * HIGHER * multiple * t));
    }
    loop[i] = (hum * 0.25 + rumble[i] * 5) * (0.35 + 0.65 * putt);
  }
  normalize(loop, 0.5);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/**
 * The steam engine running: four soft chuffs to a loop as long as the kart's,
 * the first of them a little stronger, as the wheels go round once. The game
 * plays it faster as the engine speeds up.
 */
function steamEngine() {
  const loop = new Float32Array(Math.round(ENGINE_LOOP_SECONDS * SR));
  const rand = makeNoise(581);
  const raw = Float32Array.from(loop, () => rand());
  const lows = 1 - Math.exp((-TAU * 480) / SR);
  const bass = 1 - Math.exp((-TAU * 110) / SR);
  let low = 0;
  let deep = 0;
  // Run round twice, so that the end joins the start.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      low += (raw[i] - low) * lows;
      deep += (low - deep) * bass;
      const turn = (i / loop.length) * 4;
      const phase = turn % 1;
      const chuff = phase < 0.14 ? Math.sin((phase / 0.14) * (Math.PI / 2)) ** 2 : Math.exp(-(phase - 0.14) * 7) * (1 - phase) ** 0.5;
      loop[i] = (low - deep) * chuff * [1, 0.72, 0.85, 0.72][Math.floor(turn)];
    }
  }
  normalize(loop, 0.5);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/**
 * The hover racer: a smooth whirr with air rushing softly under it, swelling
 * and sinking a little as it floats. A loop as long as the kart's, which the
 * game plays faster as the racer speeds up.
 */
function hoverEngine() {
  const loop = new Float32Array(Math.round(ENGINE_LOOP_SECONDS * SR));
  const turns = (perSecond) => Math.round(perSecond * ENGINE_LOOP_SECONDS) / ENGINE_LOOP_SECONDS;
  // Two notes a hair apart, so that the whirr is alive; everything in it goes a whole number of times round the loop.
  const HUM = turns(147);
  const HIGHER = HUM + 1 / ENGINE_LOOP_SECONDS;
  const OVERTONES = [[1, 1], [2, 0.5], [3, 0.2], [4, 0.08]];
  const rand = makeNoise(991);
  const raw = Float32Array.from(loop, () => rand());
  const lows = 1 - Math.exp((-TAU * 900) / SR);
  const bass = 1 - Math.exp((-TAU * 180) / SR);
  let low = 0;
  let deep = 0;
  // Run round twice, so that the end joins the start.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      low += (raw[i] - low) * lows;
      deep += (low - deep) * bass;
      const t = i / SR;
      let hum = 0;
      for (const [multiple, gain] of OVERTONES) hum += gain * (Math.sin(TAU * HUM * multiple * t) + 0.6 * Math.sin(TAU * HIGHER * multiple * t));
      const float = 1 - 0.12 * (1 - Math.cos((TAU * 3 * i) / loop.length));
      loop[i] = (hum * 0.22 + (low - deep) * 0.9) * float;
    }
  }
  // It is as smooth as the kart's hum is bumpy, so it is made lower to be heard alike.
  normalize(loop, 0.35);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/**
 * Buttercup, Skylark Airfield's little plane: a warm purr that the blades of
 * her propeller cut into soft beats, with the air streaming by. A loop as long
 * as the kart's, which the game plays faster and higher as she flies faster and
 * climbs.
 */
function planeEngine() {
  const loop = new Float32Array(Math.round(ENGINE_LOOP_SECONDS * SR));
  const turns = (perSecond) => Math.round(perSecond * ENGINE_LOOP_SECONDS) / ENGINE_LOOP_SECONDS;
  const HUM = turns(105);
  const HIGHER = HUM + 1 / ENGINE_LOOP_SECONDS;
  const BLADES = turns(14);
  const OVERTONES = [[1, 1], [2, 0.75], [3, 0.42], [4, 0.24], [5, 0.1]];
  const rand = makeNoise(1031);
  const raw = Float32Array.from(loop, () => rand());
  const lows = 1 - Math.exp((-TAU * 1300) / SR);
  const bass = 1 - Math.exp((-TAU * 260) / SR);
  let low = 0;
  let deep = 0;
  // Run round twice, so that the end joins the start.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      low += (raw[i] - low) * lows;
      deep += (low - deep) * bass;
      const t = i / SR;
      let hum = 0;
      for (const [multiple, gain] of OVERTONES) hum += gain * (Math.sin(TAU * HUM * multiple * t) + 0.5 * Math.sin(TAU * HIGHER * multiple * t));
      const beat = 0.5 + 0.5 * Math.cos(TAU * BLADES * t);
      // The purr is cut by every blade, and the air much less.
      loop[i] = hum * 0.22 * (0.58 + 0.42 * beat) + (low - deep) * 0.95 * (0.8 + 0.2 * beat);
    }
  }
  normalize(loop, 0.42);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/**
 * The fair's big airy ball rolling along: a soft, hollow rumble that swells
 * twice to a loop as long as the kart's, once for each time round. The game
 * plays it faster as the ball gets quicker.
 */
function rollingBall() {
  const loop = new Float32Array(Math.round(ENGINE_LOOP_SECONDS * SR));
  const rand = makeNoise(891);
  const raw = Float32Array.from(loop, () => rand());
  // Noise softened twice over, so that it rumbles and never hisses, with the deepest of it taken out.
  const smooth = 1 - Math.exp((-TAU * 620) / SR);
  const bass = 1 - Math.exp((-TAU * 150) / SR);
  let low = 0;
  let lower = 0;
  let deep = 0;
  // The air inside sounds along, low and round, as when somebody blows across a big bottle: two notes, the second fainter.
  const RING = 0.995;
  const air = [[196, 0.02], [440, 0.012]].map(([freq, gain]) => ({ gain, turn: 2 * RING * Math.cos((TAU * freq) / SR), one: 0, two: 0 }));
  // Run round twice, so that the end joins the start.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < loop.length; i++) {
      low += (raw[i] - low) * smooth;
      lower += (low - lower) * smooth;
      deep += (lower - deep) * bass;
      const rumble = lower - deep;
      let sample = rumble;
      for (const note of air) {
        const now = rumble + note.turn * note.one - RING * RING * note.two;
        note.two = note.one;
        note.one = now;
        sample += now * note.gain;
      }
      loop[i] = sample * (0.66 + 0.34 * Math.cos((i / loop.length) * 2 * TAU));
    }
  }
  normalize(loop, 0.5);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/** So long is the loop of everybody's feet, so that no single foot is known again: 147 whole frames of an MP3 (each 1,152 sounds long), and a whole number of milliseconds. */
export const FEET_LOOP_SECONDS = 3.84;

/**
 * A great many small feet running over grass: a patter that never stops, with
 * those near him a little clearer than the rest. Everybody keeps a step of
 * their own, a whole number of them to the loop, and it is all soft: pats, and
 * no stamping. How many are on their way and how fast they go is played by the
 * game: louder, and quicker.
 */
function manyFeetRunning() {
  const loop = new Float32Array(Math.round(FEET_LOOP_SECONDS * SR));
  // The last steps run on over the end; what does is laid over the beginning, where it belongs.
  const long = buffer(FEET_LOOP_SECONDS + 0.2);
  const rand = makeNoise(1701);
  const RUNNERS = 34;
  for (let who = 0; who < RUNNERS; who++) {
    // The first ones are near, and each of the others is further off.
    const far = who / (RUNNERS - 1);
    const pats = Math.round(17 + 8 * far + 2.4 * rand());
    const [begins, own] = [(rand() + 1) / 2, 0.88 + 0.24 * ((rand() + 1) / 2)];
    for (let step = 0; step < pats; step++) {
      // Nobody runs like a clock; and of two feet one comes down a little harder.
      const at = (((step + begins + 0.09 * rand()) / pats) * FEET_LOOP_SECONDS + FEET_LOOP_SECONDS) % FEET_LOOP_SECONDS;
      const gain = (0.2 - 0.155 * far ** 0.35) * (step % 2 ? 0.78 : 1) * (0.85 + 0.2 * rand());
      const low = (300 + 150 * far) * own;
      tone(long, { at, dur: 0.06, freq: (t) => low - 1100 * t, gain: gain * 0.8, attack: 0.005, decay: 0.015, partials: [[1, 1], [2.3, 0.3]] });
      noise(long, { at, dur: 0.075, gain: gain * 1.5, attack: 0.007, decay: 0.016, lowpass: (2900 - 1300 * far) * own, highpass: 420, seed: 1901 + who * 40 + step });
    }
  }
  for (let i = 0; i < long.length; i++) loop[i % loop.length] += long[i];
  // What comes down together by chance does not stand out of the rest.
  normalize(loop, 1);
  for (let i = 0; i < loop.length; i++) loop[i] = Math.tanh(1.8 * loop[i]);
  normalize(loop, 0.4);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

// ---------------------------------------------------------------------------
// Places that sound: running water, and the sea along the shore. The game
// plays them louder and softer as Milo comes and goes, and deeper or higher.
// ---------------------------------------------------------------------------

/** 147 whole frames of an MP3, as with the feet. */
export const WATER_LOOP_SECONDS = 3.84;
/** Twice as long: time for two slow waves, no two alike. */
export const SHORE_LOOP_SECONDS = 7.68;

/**
 * Noise that goes round a loop without a seam, softened twice above `lowpass`
 * and thinned below `highpass`. Both may change along the loop, if they end
 * where they began.
 */
function roundNoise(length, { lowpass, highpass, seed }) {
  const rand = makeNoise(seed);
  const raw = Float32Array.from({ length }, () => rand());
  const out = new Float32Array(length);
  const step = (hertz) => 1 - Math.exp((-TAU * hertz) / SR);
  const [high, at] = [step(highpass), typeof lowpass === "function" ? lowpass : () => lowpass];
  let [one, two, deep, deeper] = [0, 0, 0, 0];
  // Run round twice, so that the end joins the start.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < length; i++) {
      const low = step(at(i / length));
      one += (raw[i] - one) * low;
      two += (one - two) * low;
      deep += (two - deep) * high;
      deeper += (two - deep - deeper) * high;
      out[i] = two - deep - deeper;
    }
  }
  return out;
}

/**
 * Water that falls and runs: a soft, even rush in the middle of what a small
 * speaker can play, with some hundred tiny plips in it so that it is wet and
 * not just wind. Nothing in it stands out, so that nobody hears it come round.
 */
function runningWater() {
  const length = Math.round(WATER_LOOP_SECONDS * SR);
  const loop = new Float32Array(length);
  const rush = roundNoise(length, { lowpass: 1500, highpass: 260, seed: 2101 });
  const body = roundNoise(length, { lowpass: 520, highpass: 150, seed: 2111 });
  for (let i = 0; i < length; i++) {
    const turn = (i / length) * TAU;
    // It is never quite the same from one moment to the next: slow swells that fit the loop.
    loop[i] = rush[i] * (1 + 0.1 * Math.sin(2 * turn + 1) + 0.07 * Math.sin(5 * turn)) + body[i] * 0.8 * (1 + 0.12 * Math.sin(3 * turn + 2));
  }
  const rand = makeNoise(2131);
  const chance = () => (rand() + 1) / 2;
  for (let k = 0; k < 110; k++) {
    const freq = 420 + 900 * chance() ** 1.6;
    const rise = 1500 + 2500 * chance();
    tone(loop, { at: chance() * WATER_LOOP_SECONDS, dur: 0.07, freq: (t) => freq + rise * t, gain: 0.007 + 0.016 * chance(), attack: 0.006, decay: 0.018, wrap: true });
  }
  normalize(loop, 0.4);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

/**
 * The sea on a flat beach: a wave comes up slowly, turns over softly and runs
 * back through the sand, then a smaller one. Between them it never falls
 * quite silent, and no wave breaks with a crash.
 */
function shoreWaves() {
  const length = Math.round(SHORE_LOOP_SECONDS * SR);
  const loop = new Float32Array(length);
  // [when it is highest, how high, how long it takes to come up and to run back], in parts of the loop.
  const waves = [[0.3, 1, 0.2, 0.3], [0.8, 0.66, 0.19, 0.27]];
  const swell = (turn) =>
    waves.reduce((sum, [top, high, up, back]) => {
      // How far before or after the top of the wave, the short way round the loop.
      const off = ((turn - top + 1.5) % 1) - 0.5;
      const t = off < 0 ? 1 + off / up : 1 - off / back;
      return sum + (t > 0 ? high * t * t * (3 - 2 * t) : 0);
    }, 0);
  const foam = roundNoise(length, { lowpass: (turn) => 700 + 1100 * swell(turn), highpass: 320, seed: 2201 });
  const deep = roundNoise(length, { lowpass: 420, highpass: 130, seed: 2211 });
  for (let i = 0; i < length; i++) {
    const high = swell(i / length);
    loop[i] = foam[i] * (0.34 + 0.66 * high) + deep[i] * (0.5 + 0.5 * high);
  }
  normalize(loop, 0.45);
  return padLoop(loop, ENGINE_PAD_SECONDS);
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

function wavBytes(samples) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // PCM
  data.writeUInt16LE(1, 22); // mono
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return data;
}

/** Every sound there is, by the name of its file: what makes it, and how finely it is compressed (a smaller number is finer). */
export const JOBS = [
  ...Object.entries(sounds).map(([name, build]) => ({ name, build: () => fadeEdges(build()), quality: "5" })),
  { name: "music", build: music, quality: "6" },
  { name: "music-snow", build: snowMusic, quality: "6" },
  { name: "music-beach", build: beachMusic, quality: "6" },
  { name: "music-meadow", build: meadowMusic, quality: "6" },
  { name: "music-valley", build: valleyMusic, quality: "6" },
  { name: "music-savanna", build: savannaMusic, quality: "6" },
  { name: "music-jungle", build: jungleMusic, quality: "6" },
  { name: "music-moon", build: moonMusic, quality: "6" },
  { name: "music-reef", build: reefMusic, quality: "6" },
  { name: "music-peaks", build: peaksMusic, quality: "6" },
  { name: "music-canyon", build: canyonMusic, quality: "6" },
  { name: "music-town", build: townMusic, quality: "6" },
  { name: "music-harbour", build: harbourMusic, quality: "6" },
  { name: "music-garden", build: gardenMusic, quality: "6" },
  { name: "music-castle", build: castleMusic, quality: "6" },
  { name: "engine", build: engine, quality: "5" },
  { name: "music-railway", build: railwayMusic, quality: "6" },
  { name: "engine-steam", build: steamEngine, quality: "5" },
  { name: "music-city", build: cityMusic, quality: "6" },
  { name: "engine-hover", build: hoverEngine, quality: "5" },
  { name: "music-funfair", build: funfairMusic, quality: "6" },
  { name: "engine-ball", build: rollingBall, quality: "5" },
  { name: "music-airfield", build: airfieldMusic, quality: "6" },
  { name: "engine-plane", build: planeEngine, quality: "5" },
  { name: "music-sea", build: seaMusic, quality: "6" },
  { name: "music-party", build: partyMusic, quality: "6" },
  { name: "music-field", build: fieldMusic, quality: "6" },
  { name: "engine-feet", build: manyFeetRunning, quality: "5" },
  { name: "place-water", build: runningWater, quality: "6" },
  { name: "place-shore", build: shoreWaves, quality: "6" },
];

function main() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  } catch {
    console.error("ffmpeg is needed to compress the sounds. Install it and run this script again.");
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const only = process.argv.slice(2);
  const unknown = only.filter((name) => !JOBS.some((job) => job.name === name));
  if (unknown.length > 0) {
    console.error(`There is no sound called ${unknown.join(", ")}.`);
    process.exit(1);
  }
  let total = 0;
  const jobs = only.length > 0 ? JOBS.filter(({ name }) => only.includes(name)) : JOBS;
  const work = mkdtempSync(join(tmpdir(), "wonder-island-audio-"));
  try {
    for (const job of jobs) {
      const samples = job.build();
      const wav = join(work, `${job.name}.wav`);
      const mp3 = join(OUT_DIR, `${job.name}.mp3`);
      writeFileSync(wav, wavBytes(samples));
      execFileSync(
        "ffmpeg",
        ["-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-c:a", "libmp3lame", "-q:a", job.quality, mp3],
        { stdio: "inherit" },
      );
      const size = statSync(mp3).size;
      total += size;
      const seconds = (samples.length / SR).toFixed(2);
      console.log(`${job.name.padEnd(14)} ${seconds.padStart(6)} s  ${(size / 1024).toFixed(1).padStart(6)} KB`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`\n${jobs.length} files, ${(total / 1024).toFixed(0)} KB in ${OUT_DIR}`);
  console.log(
    `music loops after ${MUSIC_PAD_SECONDS} s of lead-in: ${MUSIC_LOOP_SECONDS} s (music), ${SNOW_LOOP_SECONDS} s (music-snow), ${BEACH_LOOP_SECONDS} s (music-beach), ${MEADOW_LOOP_SECONDS} s (music-meadow), ${VALLEY_LOOP_SECONDS} s (music-valley), ${SAVANNA_LOOP_SECONDS} s (music-savanna), ${JUNGLE_LOOP_SECONDS} s (music-jungle), ${MOON_LOOP_SECONDS} s (music-moon), ${REEF_LOOP_SECONDS} s (music-reef), ${PEAKS_LOOP_SECONDS} s (music-peaks), ${CANYON_LOOP_SECONDS} s (music-canyon), ${TOWN_LOOP_SECONDS} s (music-town), ${RAILWAY_LOOP_SECONDS} s (music-railway), ${HARBOUR_LOOP_SECONDS} s (music-harbour), ${GARDEN_LOOP_SECONDS} s (music-garden), ${CITY_LOOP_SECONDS} s (music-city), ${CASTLE_LOOP_SECONDS} s (music-castle), ${FUNFAIR_LOOP_SECONDS} s (music-funfair), ${AIRFIELD_LOOP_SECONDS} s (music-airfield), ${SEA_LOOP_SECONDS} s (music-sea), ${PARTY_LOOP_SECONDS} s (music-party), ${FIELD_LOOP_SECONDS} s (music-field)`,
  );
  console.log(`the engine loops after ${ENGINE_PAD_SECONDS} s of lead-in: ${ENGINE_LOOP_SECONDS} s, the many feet ${FEET_LOOP_SECONDS} s, running water ${WATER_LOOP_SECONDS} s and the shore ${SHORE_LOOP_SECONDS} s`);
}

// The tests take single sounds from here to measure them; then nothing is written.
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
