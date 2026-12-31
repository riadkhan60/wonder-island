import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { HEARD_EVERYWHERE, SFX_IDS, SOUND_NAMES } from "./audio";
import { JOB_SOUNDS, nearbySounds } from "./nearby";
import { soundFile } from "./soundFiles";
import { GREETINGS } from "./voices";

const AUDIO = join(process.cwd(), "src/game/audio");

const sourceOf = (file: string) => readFileSync(join(AUDIO, file), "utf8");

/** What stands in the director between two lines, the first of them included. */
function told(from: string, to: string): string {
  const source = sourceOf("director.ts");
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`the director has no "${start < 0 ? from : to}"`);
  return source.slice(start, end);
}

/** The effects that an island's games play: the first thing between the brackets of each sound, or the two it chooses from. */
function asked(source: string): string[] {
  const plain = [...source.matchAll(/\[\s*"(\w+)"/g)].map(([, id]) => id);
  const chosen = [...source.matchAll(/\[[^[\]"]*(?:"\w+"[^[\]"?]*)?\?\s*"(\w+)"\s*:\s*"(\w+)"/g)].flatMap(([, one, other]) => [one, other]);
  return [...new Set([...plain, ...chosen])].filter((id) => (SFX_IDS as readonly string[]).includes(id));
}

describe("the sounds of an island, which are asked for before those of the others", () => {
  it.each(WORLD_IDS)("%s: how its friends say hello, and what its helping job sounds like", (world) => {
    const { npcs, job } = getWorld(world);
    const near = nearbySounds(world);
    expect(near).toEqual(expect.arrayContaining(npcs.map(({ species }) => GREETINGS[species])));
    expect(near).toContain(JOB_SOUNDS[job.kind]);
  });

  it.each(["town", "railway", "harbour", "city", "castle", "funfair", "airfield"] as const)("%s: whatever its own games sound like", (world) => {
    const ids = asked(sourceOf(`${world}Sounds.ts`));
    expect(ids.length).toBeGreaterThan(8);
    const known = [...HEARD_EVERYWHERE, ...nearbySounds(world)];
    expect(ids.filter((id) => !(known as readonly string[]).includes(id))).toEqual([]);
  });

  // The director itself knows how these three sound.
  it.each([
    ["peaks", [told('case "racing": {', 'case "laps": {')], 12],
    ["canyon", [told('case "laps": {', 'case "steaming":'), told("function knock(", "\n}\n"), told("function kartSounds(", "\n}\n")], 14],
    ["garden", [told("function gardenSounds(", "\n}\n"), told("function shimmerSounds(", "\n}\n"), '["liftwings"], ["foldwings"]'], 14],
  ] as const)("%s: and what its own games and its ride sound like", (world, sources, most) => {
    const ids = [...new Set(sources.flatMap((source) => asked(source)))];
    expect(ids.length).toBeGreaterThanOrEqual(most);
    const known = [...HEARD_EVERYWHERE, ...nearbySounds(world)];
    expect(ids.filter((id) => !(known as readonly string[]).includes(id))).toEqual([]);
  });

  it("the last chapter's, and the field's: whatever is heard there", () => {
    const known = [...HEARD_EVERYWHERE, ...nearbySounds("sea"), ...nearbySounds("party"), ...nearbySounds("field")] as readonly string[];
    for (const file of ["chapterSounds.ts", "fieldSounds.ts"]) expect(asked(sourceOf(file)).filter((id) => !known.includes(id)), file).toEqual([]);
  });

  it("name no sound twice, none that is heard everywhere, and each of them has a file", () => {
    for (const place of [...WORLD_IDS, "sea", "party", "field"] as const) {
      const near = nearbySounds(place);
      expect(new Set(near).size, place).toBe(near.length);
      expect(near.filter((id) => (HEARD_EVERYWHERE as readonly string[]).includes(id)), place).toEqual([]);
      for (const id of near) expect(SOUND_NAMES.includes(id) && existsSync(join(process.cwd(), "public", soundFile(id))), id).toBe(true);
    }
  });

  // A line of 1.6 megabits a second brings 200 kilobytes a second.
  it("are here within two and a half seconds on a slow line, with those that are heard everywhere", () => {
    const weight = (ids: readonly string[]) => ids.reduce((sum, id) => sum + statSync(join(process.cwd(), "public", soundFile(id))).size, 0);
    for (const place of [...WORLD_IDS, "sea", "party", "field"] as const) expect(weight([...HEARD_EVERYWHERE, ...nearbySounds(place)]) / 200_000, place).toBeLessThan(2.5);
  });
});
