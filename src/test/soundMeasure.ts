/**
 * The game's sounds as numbers: the very samples that `scripts/generate-sounds.mjs`
 * makes before they are packed into files, and how loud they are. Nobody can
 * listen while the tests run, so what can be measured is measured here.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { AudioManager, SFX_IDS, type AudioBrowser, type Player, type SfxId } from "@/game/audio/audio";

export const SAMPLE_RATE = 44100;

interface Job {
  name: string;
  build: () => Float32Array;
}

const script = (await import(/* @vite-ignore */ pathToFileURL(join(process.cwd(), "scripts/generate-sounds.mjs")).href)) as { JOBS: readonly Job[] };
const made = new Map<string, Float32Array>();

/** The names of all sounds the script makes. */
export const MADE: readonly string[] = script.JOBS.map(({ name }) => name);

/** A sound as the script makes it. Each is made only once. */
export function samplesOf(name: string): Float32Array {
  const ready = made.get(name);
  if (ready) return ready;
  const job = script.JOBS.find((one) => one.name === name);
  if (!job) throw new Error(`The script makes no sound called ${name}`);
  const samples = job.build();
  made.set(name, samples);
  return samples;
}

type Filter = readonly [b0: number, b1: number, b2: number, a1: number, a2: number];

function filtered(samples: ArrayLike<number>, [b0, b1, b2, a1, a2]: Filter): Float64Array {
  const out = new Float64Array(samples.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    out[i] = y;
  }
  return out;
}

/** Lets through what lies above so many hertz, and less and less of what lies below: twice as low, a quarter as strong. */
export function above(samples: ArrayLike<number>, hertz: number): Float64Array {
  const k = Math.tan((Math.PI * hertz) / SAMPLE_RATE);
  const n = 1 + Math.SQRT2 * k + k * k;
  return filtered(samples, [1 / n, -2 / n, 1 / n, (2 * (k * k - 1)) / n, (1 - Math.SQRT2 * k + k * k) / n]);
}

/** A sound as an ear weighs it, after ITU-R BS.1770: the high notes a little stronger, the lowest left out. */
export function asHeard(samples: ArrayLike<number>): Float64Array {
  let k = Math.tan((Math.PI * 1681.974450955533) / SAMPLE_RATE);
  const [q, high] = [0.7071752369554196, 10 ** (3.999843853973347 / 20)];
  const band = high ** 0.4996667741545416;
  const n = 1 + k / q + k * k;
  const shelf: Filter = [(high + (band * k) / q + k * k) / n, (2 * (k * k - high)) / n, (high - (band * k) / q + k * k) / n, (2 * (k * k - 1)) / n, (1 - k / q + k * k) / n];
  k = Math.tan((Math.PI * 38.13547087602444) / SAMPLE_RATE);
  const low = 0.5003270373238773;
  const m = 1 + k / low + k * k;
  return filtered(filtered(samples, shelf), [1, -2, 1, (2 * (k * k - 1)) / m, (1 - k / low + k * k) / m]);
}

const loudness = (meanSquare: number): number => (meanSquare <= 1e-12 ? -120 : -0.691 + 10 * Math.log10(meanSquare));

/** How loud a sound is from beginning to end, in LUFS (0 is as loud as can be, and 10 less is heard as half as loud). */
export function loud(samples: ArrayLike<number>): number {
  const heard = asHeard(samples);
  let sum = 0;
  for (const value of heard) sum += value * value;
  return loudness(sum / heard.length);
}

/** How loud its loudest stretch of so many milliseconds is; without all that a phone's little speaker cannot play, if asked. */
export function loudest(samples: ArrayLike<number>, ms: number, onPhone = false): number {
  const heard = asHeard(onPhone ? above(samples, 500) : samples);
  const long = Math.min(heard.length, Math.round((SAMPLE_RATE * ms) / 1000));
  let sum = 0;
  let most = 0;
  for (let i = 0; i < heard.length; i++) {
    sum += heard[i] * heard[i];
    if (i >= long) sum -= heard[i - long] * heard[i - long];
    if (i >= long - 1) most = Math.max(most, sum / long);
  }
  return loudness(most);
}

/** The highest point of a sound, from 0 to 1. */
export function peakOf(samples: ArrayLike<number>): number {
  let most = 0;
  for (let i = 0; i < samples.length; i++) most = Math.max(most, Math.abs(samples[i]));
  return most;
}

/** How much louder or softer a factor makes a sound, in decibels. */
export const decibels = (factor: number): number => 20 * Math.log10(factor);

/** From when on a sound can be heard, in milliseconds: when it first comes within so many decibels of its own highest point. */
export function startOf(samples: ArrayLike<number>, within: number): number {
  const enough = peakOf(samples) * 10 ** (-within / 20);
  let i = 0;
  while (i < samples.length && Math.abs(samples[i]) < enough) i++;
  return (i * 1000) / SAMPLE_RATE;
}

/** What each effect is made softer by as it is played, with the volumes as they are at first: asked of the very thing that plays them. */
const volumes: ReadonlyMap<string, number> = (() => {
  const heard = new Map<string, number>();
  const browser: AudioBrowser = {
    read: () => Promise.resolve(null),
    mute: () => {},
    createPlayer: (name) => {
      const player: Partial<Player> = { play: () => 1, state: () => "loaded" };
      const volume = (value: number) => void heard.set(name, value);
      return new Proxy(player as Player, { get: (does, what: keyof Player) => does[what] ?? (what === "volume" ? volume : () => {}) });
    },
  };
  const audio = new AudioManager(browser);
  audio.embed(Object.fromEntries(SFX_IDS.map((id) => [id, id])));
  audio.load();
  for (const id of SFX_IDS) audio.play(id);
  return heard;
})();

/** How loud an effect is where the game plays it, at its loudest tenth of a second: all of it, or what a phone's little speaker plays of it. */
export const inTheMix = (id: SfxId, onPhone = false): number => loudest(samplesOf(id), 100, onPhone) + decibels(volumes.get(id)!);

/** How loud a tune is where the game plays it, from beginning to end, and its highest point: half as loud as can be by the settings, and the tunes' place in the mix. */
export const TUNE_LEVEL = 0.5 * 0.55;
