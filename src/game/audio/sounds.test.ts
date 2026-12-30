/**
 * What can be measured of the sounds themselves, on the samples the script
 * makes (the files are those samples packed as MP3): nobody listens here.
 */
import { describe, expect, it } from "vitest";
import { decibels, inTheMix, loud, loudest, peakOf, SAMPLE_RATE, samplesOf, startOf, TUNE_LEVEL } from "@/test/soundMeasure";
import { MUSIC_LOOPS, type MusicId } from "./audio";

const TUNES = Object.keys(MUSIC_LOOPS) as MusicId[];
/** A stretch of a sound, in milliseconds. */
const between = (name: string, from: number, to: number) => samplesOf(name).subarray(Math.round((from * SAMPLE_RATE) / 1000), Math.round((to * SAMPLE_RATE) / 1000));

describe("Milo's feet", () => {
  it("leave something to hear on a phone's little speaker: a landing ends every hop, and a bump is felt", () => {
    for (const id of ["land", "bonk"] as const) {
      expect(inTheMix(id, true), id).toBeGreaterThan(-34);
      expect(inTheMix(id, true), id).toBeLessThan(-27);
    }
  });

  it("stay in the background: a step is softer than the tune, and a landing softer than the jump before it", () => {
    expect(inTheMix("step", true)).toBeGreaterThan(-41);
    expect(inTheMix("step", true)).toBeLessThan(-36);
    expect(inTheMix("step")).toBeLessThan(-32);
    expect(inTheMix("land", true)).toBeLessThan(inTheMix("jump", true) - 5);
  });
});

describe("a book on its shelf and the tube that takes a parcel", () => {
  it("are heard at once: within the first three hundredths of a second", () => {
    for (const id of ["shelve", "tubeIn"]) expect(startOf(samplesOf(id), 20), id).toBeLessThan(30);
  });
});

describe("the tunes", () => {
  it("are all about as loud as each other, and none has a note that jumps out", () => {
    const levels = TUNES.map((id) => {
      const [from, long] = MUSIC_LOOPS[id];
      return { id, loud: Math.round((loud(between(id, from, from + long)) + decibels(TUNE_LEVEL)) * 10) / 10 };
    });
    expect(levels.filter(({ loud: level }) => level < -32.5 || level > -28.4)).toEqual([]);
    for (const id of TUNES) expect(decibels(peakOf(samplesOf(id)) * TUNE_LEVEL), id).toBeLessThan(-12);
  }, 120000);

  it("of the first and the third island are long, with an answer to the tune, and take a rest before it begins again", () => {
    for (const id of ["music", "music-beach"] as const) {
      const [from, long] = MUSIC_LOOPS[id];
      expect(long, id).toBeGreaterThan(36000);
      const bar = long / 16;
      const part = (first: number, last: number) => loud(between(id, from + first * bar, from + last * bar));
      // The answer is softer than the tune, and the rest softer than the answer; but it is never silent.
      expect(part(8, 14), id).toBeLessThan(part(0, 8) - 0.5);
      // The last note of the answer rings on into the rest.
      expect(part(14.5, 16), id).toBeLessThan(part(8, 14) - 3);
      expect(part(14.5, 16), id).toBeGreaterThan(part(0, 8) - 16);
    }
  });

  it("go on without a seam where the first and the third island's begin again: what follows the loop is what it began with", () => {
    for (const id of ["music", "music-beach"] as const) {
      const [from, long] = MUSIC_LOOPS[id];
      const samples = samplesOf(id);
      const [start, end] = [from, from + long].map((ms) => Math.round((ms * SAMPLE_RATE) / 1000));
      expect(samples.length, id).toBe(Math.round(((from * 2 + long) * SAMPLE_RATE) / 1000));
      let furthest = 0;
      for (let i = -20000; i < 20000; i++) furthest = Math.max(furthest, Math.abs(samples[start + i] - samples[end + i]));
      expect(furthest, id).toBeLessThan(0.0001);
    }
  });
});

describe("the places' water", () => {
  it("goes round without a seam, and swells without a start", () => {
    for (const [id, long] of [["place-water", 3840], ["place-shore", 7680]] as const) {
      const samples = samplesOf(id);
      const [start, end] = [250, 250 + long].map((ms) => Math.round((ms * SAMPLE_RATE) / 1000));
      let furthest = 0;
      for (let i = -5000; i < 5000; i++) furthest = Math.max(furthest, Math.abs(samples[start + i] - samples[end + i]));
      expect(furthest, id).toBeLessThan(0.0001);
      // No tenth of a second is much louder than the one before it.
      const steps = Array.from({ length: Math.floor(long / 100) }, (_, i) => loudest(between(id, i * 100, i * 100 + 100), 100));
      for (let i = 1; i < steps.length; i++) expect(steps[i] - steps[i - 1], `${id} at ${i * 100} ms`).toBeLessThan(4);
    }
  });
});
