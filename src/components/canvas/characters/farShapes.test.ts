import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import type { LittleKind, Species } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { finish } from "../lib/background";
import { DETAIL_TOLERANCE, sightScale } from "../lib/detail";
import { MILO } from "../lib/palette";
import { simplifierReady } from "../lib/simplify";
import { FAR_DETAIL, farLevel, farSteps } from "./farShapes";
import { getFriendModel, getLittleOneGeometry, inOnePiece } from "./friendParts";

const SPECIES: Species[] = [...new Set(ALL_WORLDS.flatMap((world) => world.npcs.map((npc) => npc.species)))];
const KINDS: LittleKind[] = [...new Set(ALL_WORLDS.map((world) => world.mission.kind))];
/** How far each simpler shape may be from the model. */
const LEVELS = FAR_DETAIL.friend.slice(1);

const friends = new Map<Species, THREE.BufferGeometry[]>();
const littleOnes = new Map<LittleKind, THREE.BufferGeometry[]>();
beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
  finish(farSteps("friend", SPECIES.map((species) => [species, () => inOnePiece(getFriendModel(species))]), friends, true));
  finish(farSteps("littleOne", KINDS.map((kind) => [kind, () => getLittleOneGeometry(kind)]), littleOnes, true));
}, 60_000);

/** The view of a laptop, 720 pixels high, with the camera's usual lens, and that of a phone with a fine screen. */
const SIGHT = { scale: sightScale(720, 50), tolerance: DETAIL_TOLERANCE.high };

describe("friends and little ones as they are drawn from far off", () => {
  it("have a shape for every level after the first, each made of fewer triangles than the one before", () => {
    const faults: string[] = [];
    const wholes = [...SPECIES.map((who) => [who, triangles(inOnePiece(getFriendModel(who))), friends.get(who)!] as const), ...KINDS.map((who) => [who, triangles(getLittleOneGeometry(who)), littleOnes.get(who)!] as const)];
    for (const [who, whole, shapes] of wholes) {
      if (shapes.length !== LEVELS.length) faults.push(`${who} has ${shapes.length} shapes`);
      const counts = [whole, ...shapes.map(triangles)];
      counts.slice(1).forEach((count, i) => count < counts[i] || faults.push(`${who}: ${counts.join(", ")}`));
    }
    expect(faults).toEqual([]);
    // From across an island a friend is a quarter of what they are close up, and from its far end a sixth.
    const mean = (level: number) => SPECIES.reduce((sum, who) => sum + triangles(friends.get(who)![level]), 0) / SPECIES.length;
    const whole = SPECIES.reduce((sum, who) => sum + triangles(inOnePiece(getFriendModel(who))), 0) / SPECIES.length;
    expect(mean(1)).toBeLessThan(whole * 0.3);
    expect(mean(2)).toBeLessThan(whole / 5);
  });

  it("are as tall and as broad as they are close up, and stand where they do", () => {
    const faults: string[] = [];
    const check = (cast: "friend" | "littleOne", who: string, model: THREE.BufferGeometry, shapes: THREE.BufferGeometry[]) => {
      const own = bounds(corners(model));
      shapes.forEach((shape, i) => {
        const box = bounds(corners(shape));
        const out = Math.max(...(["min", "max"] as const).flatMap((end) => (["x", "y", "z"] as const).map((axis) => Math.abs(box[end][axis] - own[end][axis]))));
        const error = FAR_DETAIL[cast][i + 1];
        if (out > error * 2) faults.push(`${who} is out by ${out.toFixed(3)} at ${error}`);
      });
    };
    for (const who of SPECIES) check("friend", who, inOnePiece(getFriendModel(who)), friends.get(who)!);
    for (const who of KINDS) check("littleOne", who, getLittleOneGeometry(who), littleOnes.get(who)!);
    expect(faults).toEqual([]);
  });

  it("keep their colours and their two dark eyes", () => {
    const faults: string[] = [];
    for (const [who, shapes] of [...friends, ...littleOnes]) {
      shapes.slice(0, 2).forEach((shape, i) => {
        const eyes = paintedIn(shape, MILO.eye).filter((p) => p.z > 0);
        if (!eyes.some((p) => p.x > 0.02) || !eyes.some((p) => p.x < -0.02)) faults.push(`${who} has lost an eye at level ${i + 1}`);
      });
    }
    expect(faults).toEqual([]);
    // Every colour in a simpler shape is one that the friend is painted in.
    const [suki, own] = [friends.get("sugarglider")!, inOnePiece(getFriendModel("sugarglider"))];
    const colours = (geometry: THREE.BufferGeometry) => {
      const all = new Map<string, THREE.Color>();
      for (let i = 0; i < geometry.attributes.color.count; i++) {
        const colour = new THREE.Color().fromBufferAttribute(geometry.attributes.color, i);
        all.set(colour.getHexString(), colour);
      }
      return [...all.values()];
    };
    const painted = colours(own);
    for (const shape of suki) for (const colour of colours(shape)) expect(Math.min(...painted.map((other) => apart(colour, other)))).toBeLessThan(0.005);
  });

  it("carry only what they are drawn with", () => {
    for (const shapes of [...friends.values(), ...littleOnes.values()]) for (const shape of shapes) expect(Object.keys(shape.attributes).sort()).toEqual(["color", "normal", "position"]);
  });
});

describe("when a friend is drawn in one piece", () => {
  it("is from where their arms' sway and their blinking are too small to see, the further off the finer the screen", () => {
    expect(farLevel("friend", LEVELS.length, 19, SIGHT, 0)).toBe(0);
    expect(farLevel("friend", LEVELS.length, 26, SIGHT, 0)).toBe(1);
    expect(farLevel("friend", LEVELS.length, 60, SIGHT, 0)).toBe(2);
    expect(farLevel("friend", LEVELS.length, 140, SIGHT, 0)).toBe(3);
  });

  it("is never while Milo stands by them, however small the screen and low the quality", () => {
    // The camera is as far behind him as on an upright phone, and he a good three metres off: from there a friend talks and waves.
    const near = CAMERA.portraitDistance + 3.5;
    for (const size of [240, 360, 720, 1440]) for (const tolerance of Object.values(DETAIL_TOLERANCE)) for (const current of [0, 1, 3]) {
      expect(farLevel("friend", LEVELS.length, near, { scale: sightScale(size, 50), tolerance }, current), `${size} at ${tolerance} from ${current}`).toBe(0);
    }
    // A little one is always one piece, and may be simpler as soon as it does not show.
    expect(farLevel("littleOne", LEVELS.length, near, { scale: sightScale(360, 50), tolerance: DETAIL_TOLERANCE.low }, 0)).toBeGreaterThan(0);
  });

  it("does not come and go while the camera hangs about where it changes", () => {
    const small = { scale: sightScale(360, 50), tolerance: DETAIL_TOLERANCE.low };
    const from = (level: number) => { let d = 5; while (farLevel("friend", LEVELS.length, d, small, level) === 0) d += 0.05; return d; };
    expect(from(0) - from(1)).toBeGreaterThan(1);
  });

  it("is only once their shapes are ready, and as simple as those that are", () => {
    expect(farLevel("friend", 0, 500, SIGHT, 0)).toBe(0);
    expect(farLevel("friend", 1, 500, SIGHT, 0)).toBe(1);
    expect(farLevel("littleOne", 2, 500, SIGHT, 1)).toBe(2);
    expect(farLevel("friend", 1, 500, SIGHT, 3)).toBe(1);
  });
});

describe("getting the shapes ready", () => {
  it("is done a short step at a time, each friend's to be used as soon as they are made", () => {
    const made = new Map<Species, THREE.BufferGeometry[]>();
    const steps = farSteps("friend", (["goose", "yak"] as const).map((species) => [species, () => inOnePiece(getFriendModel(species))]), made, true);
    const seen: string[] = [];
    let count = 0;
    while (!steps.next().done) {
      count++;
      seen.push([...made].map(([who, shapes]) => `${who} ${shapes.length}`).join(", "));
    }
    // One step for each friend's shape as it is made, and one for every simpler one.
    expect(count).toBeGreaterThanOrEqual(2 * (LEVELS.length + 1));
    expect([...new Set(seen)]).toEqual(["", "goose 1", "goose 2", "goose 3", "goose 3, yak 1", "goose 3, yak 2", "goose 3, yak 3"]);
  });

  it("still gives one piece where the browser cannot make shapes simpler", () => {
    const made = new Map<Species, THREE.BufferGeometry[]>();
    finish(farSteps("friend", [["goose", () => inOnePiece(getFriendModel("goose"))]], made, false));
    expect(made.get("goose")).toHaveLength(1);
    expect(triangles(made.get("goose")![0])).toBe(triangles(inOnePiece(getFriendModel("goose"))));
  });

  it("leaves the friends' own models as they are", () => {
    const before = triangles(getFriendModel("yak").body);
    finish(farSteps("friend", [["yak", () => inOnePiece(getFriendModel("yak"))]], new Map(), true));
    expect(triangles(getFriendModel("yak").body)).toBe(before);
    expect(getLittleOneGeometry("glider").attributes.position.count).toBeGreaterThan(0);
  });
});
