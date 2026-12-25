/**
 * The tunes as they are written down in `scripts/generate-sounds.mjs`, which
 * makes the sound files: whatever plays a few notes of an island's own tune is
 * held against them here.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SCRIPT = readFileSync(join(process.cwd(), "scripts/generate-sounds.mjs"), "utf8");

export interface WrittenNote {
  /** How long it is, in beats. */
  beats: number;
  /** Which note, in semitones above the A in the middle of a piano; null for a rest. */
  pitch: number | null;
}

/** One stretch of the script: from a text, through others that follow it, to the end of the last of them. */
function stretch(from: string, ...to: string[]): string {
  const at = SCRIPT.indexOf(from);
  const end = to.reduce((so, next) => (so < 0 ? so : SCRIPT.indexOf(next, so) < 0 ? -1 : SCRIPT.indexOf(next, so) + next.length), at);
  if (end < 0) throw new Error(`Not in the script: ${[from, ...to].join(" ... ")}`);
  return SCRIPT.slice(at, end);
}

/** The melody of a tune, bar by bar: of the function in the script that makes it. */
export function melodyOf(tune: string): WrittenNote[][] {
  const body = stretch(`function ${tune}() {`, "const melody = [", "\n  ];").replace(/^function \w+\(\) \{/, "").replace(/buffer\([^)]*\)/g, "null");
  const names = [stretch("const note = ", ";"), stretch("const N = {", "\n};")].join("\n");
  const bars = new Function(`${names}\n${body}\nreturn melody;`)() as [number, number | null][][];
  return bars.map((bar) => bar.map(([beats, freq]) => ({ beats, pitch: freq ? Math.round(12 * Math.log2(freq / 440)) : null })));
}
