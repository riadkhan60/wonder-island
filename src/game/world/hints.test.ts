import { describe, expect, it } from "vitest";
import { npcDialog } from "@/game/logic/dialogs";
import { createProgress } from "@/game/logic/progression";
import { ALL_WORLDS } from "./worlds";
import type { World } from "./types";

/**
 * Where things are, as a child is told: by their friends, and in the sticker
 * book. The game shows no compass, so a hint names what can be seen from the
 * way there: a thing and its color, or who stands beside it.
 */

const COMPASS = /\b(north|south|east|west)/i;
/** As much as fits on three lines of the narrowest bubble, and is said in one breath. */
const LONGEST = 90;
/** Two friends at the ends of an island are further apart than this: whoever is named in a hint should be of help. */
const NEAR_A_FRIEND = 64;
/** And who is said to be near is just a few hops away. */
const NEAR = 25;

interface Hint { what: string; id: string; hint: string; x: number; z: number }

/** What the friend says of the first little one still out, when all the others have been found. */
function hidingHint(world: World, id: string): string {
  const { host, littleOnes } = world.mission;
  const progress = createProgress();
  progress[world.id] = { ...progress[world.id], mission: "active", found: littleOnes.map((little) => little.id).filter((other) => other !== id) };
  const { lines } = npcDialog(host, progress);
  return lines[lines.length - 1];
}

function hintsOf(world: World): Hint[] {
  const { mission, stars, hunt, job, music } = world;
  return [
    ...mission.littleOnes.map(({ id, x, z }) => ({ what: "little one", id, hint: hidingHint(world, id), x, z })),
    ...stars.map(({ id, hint, x, z }) => ({ what: "star", id, hint, x, z })),
    ...(hunt?.items ?? []).map(({ id, hint, x, z }) => ({ what: "gem", id, hint, x, z })),
    ...job.spots.map(({ id, hint, x, z }) => ({ what: "job", id, hint, x, z })),
    { what: "music box", id: "music", hint: music.hint, x: music.x, z: music.z },
  ];
}

describe.each(ALL_WORLDS.map((world) => [world.name, world] as const))("the hints of %s", (_name, world) => {
  const hints = hintsOf(world);
  const wrong = (is: (hint: Hint) => boolean) => hints.filter(is).map(({ id, hint }) => `${id}: ${hint}`);

  it("say what can be seen, never a point of the compass", () => {
    expect(wrong(({ hint }) => COMPASS.test(hint))).toEqual([]);
  });

  it("are each about one place only", () => {
    expect(wrong(({ hint }) => hints.filter((other) => other.hint === hint).length > 1)).toEqual([]);
  });

  it("are short enough to say in one breath", () => {
    expect(wrong(({ hint }) => hint.length > LONGEST)).toEqual([]);
  });

  it("call each little one by name", () => {
    for (const { id, name } of world.mission.littleOnes) expect(hidingHint(world, id), id).toMatch(new RegExp(`^${name} `));
  });

  it("name a friend only where that friend is near, and nearer than most", () => {
    const named = hints.flatMap(({ id, hint: whole, x, z }) => {
      // Whom he flies with waits somewhere else.
      const hint = whole.replace(/Fly with \w+!/, "");
      const far = world.npcs.map((npc) => Math.hypot(npc.x - x, npc.z - z));
      return world.npcs.flatMap((npc, i) => {
        const word = npc.name.split(" ")[0];
        if (!new RegExp(`\\b${word}\\b`).test(hint)) return [];
        const nearer = far.filter((d) => d < far[i]).length;
        const most = new RegExp(`\\bnear (\\w+ and )?${word}\\b`).test(hint) ? NEAR : NEAR_A_FRIEND;
        return far[i] <= most && nearer <= 1 ? [] : [`${id}: ${whole} (${word} is ${Math.round(far[i])} away)`];
      });
    });
    expect(named).toEqual([]);
  });
});
