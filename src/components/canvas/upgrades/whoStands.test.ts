/** Who has a soft spot at their feet: everybody who is there once, as big as what they stand on, and nobody who is not there, or who has a soft shadow already. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { ROAD_HALF } from "@/game/world/harbour/sites";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { friendView } from "../characters/friendView";
import { getFriendModel, getLittleOneGeometry, restingArm } from "../characters/friendParts";
import { REAL_SHADOWS } from "../worlds/canyon/field";
import { drivingView, type DrawnKart } from "../worlds/canyon/drivingView";
import { castleView } from "../worlds/castle/castleView";
import { newDrawnPony } from "../worlds/castle/riding";
import { cityView, type DrawnRacer } from "../worlds/city/cityView";
import { gardenView } from "../worlds/garden/gardenView";
import { actionView, type DrawnSled } from "../worlds/peaks/actionView";
import { townView } from "../worlds/town/townView";
import { ROAD_LIFT } from "../worlds/harbour/roads";
import { LAY } from "../worlds/railway/rails";
import { MAT_TOP } from "../world/playMat";
import { DARK, MOST, type FloorAt, type SpotSize } from "./softSpots";
import { floorOf, layEverybody, layMilo } from "./whoStands";

interface Laid {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: SpotSize;
  grown: number;
  /** How high the floor is there, as whoever is laid has it. */
  floor: number;
}
function laid(lay: (spots: { lay(floorAt: FloorAt, at: { x: number; y: number; z: number }, yaw: number, size: SpotSize, grown?: number): void }) => void): Laid[] {
  const list: Laid[] = [];
  lay({ lay: (floorAt, { x, y, z }, yaw, size, grown = 1) => list.push({ x, y, z, yaw, size, grown, floor: floorAt({ x, y, z }, { y: 0, level: false }).y }) });
  return list;
}
const everybody = (id: (typeof WORLD_IDS)[number]) => {
  const world = getWorld(id);
  return laid((spots) => layEverybody(spots, world, floorOf(world)));
};
const at = (list: readonly Laid[], place: { x: number; z: number }) => list.filter(({ x, z }) => Math.hypot(x - place.x, z - place.z) < 0.001);
const place = (x: number, y: number, z: number, yaw = 0) => ({ x, y, z, yaw, pitch: 0, roll: 0 });

const before = { view: { ...runtime.view }, yaw: runtime.player.yaw };
function clear(): void {
  Object.assign(runtime.view, before.view);
  runtime.player.yaw = before.yaw;
  runtime.carry = runtime.lifted = null;
  runtime.away = [];
  runtime.racing = false;
  runtime.littleOnes = [];
  friendView.clear();
  drivingView.karts = [];
  cityView.racers = [];
  castleView.shown = false;
  castleView.riders = null;
  townView.digger.shown = false;
  actionView.skye = actionView.sleds = null;
  actionView.lambs = [];
  useGameStore.setState({ activity: null, shimmer: null });
}
beforeEach(clear);
afterEach(clear);

describe("Milo", () => {
  const floor = floorOf(getWorld("forest"));
  const milo = () => laid((spots) => layMilo(spots, floor));

  it("has a soft spot where he is drawn, turned as he is", () => {
    Object.assign(runtime.view, { x: 1, y: 2.5, z: 3 });
    runtime.player.yaw = 0.7;
    expect(milo()).toMatchObject([{ x: 1, y: 2.5, z: 3, yaw: 0.7 }]);
    // Under his feet and a little round them, not as wide as his ears are tall.
    const { size } = milo()[0];
    expect(size.halfWidth + size.fade).toBeGreaterThan(0.4);
    expect(size.halfWidth + size.fade).toBeLessThan(0.65);
  });

  it("has none while something holds him up, and one where a game has him stand", () => {
    const carry = { ...runtime.view, yaw: 0, pitch: 0, roll: 0, steer: 0 };
    for (const pose of ["sit", "ride", "climb"] as const) {
      runtime.carry = { ...carry, pose } as never;
      expect(milo(), pose).toEqual([]);
    }
    runtime.carry = { ...carry, pose: "stand" } as never;
    expect(milo()).toHaveLength(1);
    // Whatever else is going on, it is the balloon that has him.
    runtime.carry = { ...carry, pose: "sit" } as never;
    runtime.lifted = { carry: { ...carry, pose: "stand" }, waits: runtime.view } as never;
    expect(milo()).toHaveLength(1);
  });
});

describe("the floor of an island", () => {
  const lies = (id: (typeof WORLD_IDS)[number], x: number, y: number, z: number) => floorOf(getWorld(id))({ x, y, z }, { y: 0, level: false });

  it("is the rug where one lies, up to its edge and a little further, so that no spot is hidden under it", () => {
    let rugs = 0;
    for (const id of WORLD_IDS) {
      for (const { id: who, stage } of getWorld(id).npcs) {
        if (!stage) continue;
        rugs++;
        const top = stage.y + MAT_TOP;
        for (const away of [0, 2, MAT_RADIUS - 0.1, MAT_RADIUS + 0.2]) {
          const { y } = lies(id, stage.x + away * 0.6, stage.y, stage.z - away * 0.8);
          expect(y, `${id} ${who} ${away}`).toBeGreaterThanOrEqual(top - 1e-6);
          expect(y, `${id} ${who} ${away}`).toBeLessThan(top + 0.1);
        }
        // Milo jumps over it, and high above it there is no rug but the ground's own.
        expect(lies(id, stage.x, stage.y + 2.5, stage.z).y).toBeCloseTo(top, 5);
      }
    }
    expect(rugs).toBeGreaterThan(20);
    const [olive] = getWorld("forest").npcs.filter(({ stage }) => stage);
    const [x, z] = [olive.stage!.x, olive.stage!.z + MAT_RADIUS + 0.6];
    expect(lies("forest", x, getWorld("forest").groundHeight(x, z), z).y).toBeCloseTo(getWorld("forest").groundHeight(x, z), 6);
  });
});

describe("the floor of Whistle Junction", () => {
  it("is what the tracks are laid with, where one goes over the ground, and nothing of it on the platforms beside them", () => {
    const railway = getWorld("railway");
    const lies = (x: number, y: number, z: number) => floorOf(railway)({ x, y, z }, { y: 0, level: false }).y;
    const ground = railway.groundHeight(0, 38);
    // Milo's way over the crossing, from his door to the station.
    expect(lies(0, ground, 38)).toBeGreaterThanOrEqual(ground + LAY.sleeper);
    expect(lies(0, ground + 1.4, 38)).toBeGreaterThanOrEqual(ground + LAY.sleeper);
    expect(lies(12, ground, 42)).toBeCloseTo(ground + LAY.sleeper, 5);
    expect(lies(12, ground, 25)).toBeCloseTo(railway.groundHeight(12, 25), 5);
  });
});

describe("the floor of Rainbow Harbour", () => {
  it("is the setts of the road, where Milo starts too, and the ground beside them", () => {
    const harbour = getWorld("harbour");
    const lies = (x: number, y: number, z: number) => floorOf(harbour)({ x, y, z }, { y: 0, level: false }).y;
    const { x, z } = harbour.spawn;
    const ground = harbour.groundHeight(x, z);
    expect(lies(x, ground, z)).toBeCloseTo(ground + ROAD_LIFT, 5);
    expect(lies(x + ROAD_HALF + 2, ground, z)).toBeCloseTo(harbour.groundHeight(x + ROAD_HALF + 2, z), 5);
    // A deck is no road.
    let decks = 0;
    for (let x = -50; x <= 50; x += 1.7) {
      for (let z = -50; z <= 50; z += 1.7) {
        const top = harbour.propHeight(x, z);
        if (top < harbour.groundHeight(x, z) + 0.3) continue;
        decks++;
        expect(lies(x, top, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeCloseTo(top, 2);
      }
    }
    expect(decks).toBeGreaterThan(20);
  });
});

describe("everybody on an island", () => {
  it.each(WORLD_IDS.map((id) => [id]))("has one each on %s: Milo, every friend and every little one", (id) => {
    const { npcs, mission } = getWorld(id);
    runtime.littleOnes = mission.littleOnes;
    // Milo first: whatever comes and goes behind him, his is never laid afresh for it.
    Object.assign(runtime.view, { x: 500, z: 500 });
    const list = everybody(id);
    expect(list).toHaveLength(1 + npcs.length + mission.littleOnes.length);
    expect(at(list, runtime.view)).toEqual([list[0]]);
    for (const one of [...npcs, ...mission.littleOnes]) expect(at(list, one), one.id).toHaveLength(1);
  });

  it("is turned as they are drawn, and hops with them", () => {
    const { npcs } = getWorld("forest");
    const dottie = npcs.find(({ id }) => id === "dottie")!;
    expect(at(everybody("forest"), dottie)[0].yaw).toBe(dottie.yaw);
    const low = at(everybody("forest"), dottie)[0].y;
    friendView.set("dottie", { yaw: 2.2, up: 0.3 });
    expect(at(everybody("forest"), dottie)[0].yaw).toBe(2.2);
    expect(at(everybody("forest"), dottie)[0].y).toBeCloseTo(low + 0.3, 6);
    // Olive turns round on her log, and the log stays as it is.
    friendView.set("olive", { yaw: 2.2, up: 0 });
    expect(at(everybody("forest"), npcs.find(({ id }) => id === "olive")!)[0].yaw).toBe(0);
  });

  it("covers what each of them stands on and little more", () => {
    for (const id of WORLD_IDS) {
      const { npcs, mission } = getWorld(id);
      const [little] = mission.littleOnes;
      runtime.littleOnes = [{ ...little, x: 900, z: 900 }];
      const list = everybody(id);
      const shapes = npcs.map((npc) => {
        const model = getFriendModel(npc.species);
        const arms = [-1, 1].map((side) => restingArm(model, side).translate(...model.rig[side < 0 ? "armLeft" : "armRight"]));
        return { who: npc.id, spot: at(list, npc)[0], parts: model.base ? [model.base] : [model.body, ...arms], most: model.radius };
      });
      shapes.push({ who: mission.kind as never, spot: at(list, { x: 900, z: 900 })[0], parts: [getLittleOneGeometry(mission.kind)], most: Infinity });
      for (const { who, spot, parts, most } of shapes) {
        const { halfWidth, halfLength, fade, ahead = 0 } = spot.size;
        const low = Math.min(...parts.map((part) => (part.computeBoundingBox(), part.boundingBox!.min.y)));
        let [wide, long, back] = [0, -Infinity, Infinity];
        for (const part of parts) {
          const position = part.getAttribute("position");
          for (let i = 0; i < position.count; i++) {
            if (position.getY(i) > low + 0.2) continue;
            wide = Math.max(wide, Math.abs(position.getX(i)));
            long = Math.max(long, position.getZ(i));
            back = Math.min(back, position.getZ(i));
          }
        }
        const [side, front, behind] = [halfWidth + fade, ahead + halfLength + fade, ahead - halfLength - fade];
        // A tail that is wider than all the rest of somebody may stick out of it.
        expect(side, `${id} ${who}`).toBeGreaterThan(Math.min(wide, most));
        expect(side, `${id} ${who}`).toBeLessThan(Math.min(wide, most) + 0.35);
        expect(front - behind, `${id} ${who}`).toBeGreaterThan(Math.min(long - back, 2 * most));
        expect(front - behind, `${id} ${who}`).toBeLessThan(long - back + 0.7);
      }
    }
  });

  it("is round, and never a slab with corners", () => {
    for (const id of WORLD_IDS) {
      const { npcs, mission } = getWorld(id);
      runtime.littleOnes = mission.littleOnes.slice(0, 1);
      for (const { size } of everybody(id).slice(0, 2 + npcs.length)) {
        // Where it is half as dark as in its middle: how round it goes about a corner, next to how wide it is there. A disc has 1.
        const bend = size.fade / 2;
        expect(bend / (Math.min(size.halfWidth, size.halfLength) + bend), id).toBeGreaterThan(0.64);
      }
    }
  });

  it("is none of those who are away in a game", () => {
    const { npcs } = getWorld("peaks");
    runtime.away = ["skye"];
    expect(at(everybody("peaks"), npcs.find(({ id }) => id === "skye")!)).toEqual([]);
    expect(everybody("peaks")).toHaveLength(npcs.length);
    runtime.racing = true;
    expect(everybody("peaks")).toHaveLength(1);
  });

  it("is none of the little ones who ride along somewhere", () => {
    runtime.littleOnes = [{ id: "a", x: 1, y: 2, z: 3, yaw: 0.5, hidden: true }, { id: "b", x: 4, y: 2, z: 6, yaw: 0.5, hidden: false }];
    const list = everybody("forest");
    expect(at(list, { x: 1, z: 3 })).toEqual([]);
    expect(at(list, { x: 4, z: 6 })).toMatchObject([{ yaw: 0.5 }]);
  });
});

describe("what is driven and ridden", () => {
  const more = (id: (typeof WORLD_IDS)[number]) => everybody(id).slice(1 + getWorld(id).npcs.length);

  it("has one in Turbo Canyon where the sun throws a shadow of a kart, for the others have a soft one already", () => {
    const kart = (driver: string, x: number, extra: Partial<DrawnKart> = {}) => ({ driver, place: place(x, 0, 60, 1.2), steer: 0, front: 0, rear: 0, size: 1, shadow: true, ...extra }) as DrawnKart;
    drivingView.karts = [kart("milo", 3), kart("a", 6, { shadow: false }), kart("b", 9, { size: 0 }), kart("c", 12, { size: 0.5 })];
    expect(more("canyon")).toMatchObject([{ x: 3, z: 60, yaw: 1.2, grown: 1 }, { x: 12, grown: 0.5 }]);
  });

  it("has one in Builder's Town, Cogwheel City, Storybook Castle and the garden", () => {
    townView.digger.shown = true;
    townView.digger.place = place(2, 1, 8, 0.4);
    expect(more("town")).toMatchObject([{ x: 2, z: 8, yaw: 0.4 }]);

    cityView.racers = [0, 1].map((i) => ({ driver: "milo", hover: { x: i, y: 1, z: 20 }, crouch: 0, place: place(i, 1.3, 20, 0.1) }) as unknown as DrawnRacer);
    expect(more("city")).toMatchObject([{ x: 0, y: 1, z: 20, yaw: 0.1 }, { x: 1 }]);

    // Not before she has been put where she is.
    castleView.shown = true;
    expect(more("castle")).toEqual([]);
    castleView.domino = { ...newDrawnPony(), at: { x: 5, y: 0, z: 7, yaw: 2 }, seen: true };
    castleView.riders = new Map([["leo", { ...newDrawnPony(), at: { x: 9, y: 0, z: 7, yaw: 1 }, seen: true }]]) as never;
    expect(more("castle")).toMatchObject([{ x: 5, z: 7, yaw: 2 }, { x: 9, z: 7, yaw: 1 }]);

    expect(more("garden")).toEqual([]);
    useGameStore.setState({ shimmer: { mode: "parked" } as never });
    gardenView.place = place(-3, 1.2, 4, 0.9);
    expect(more("garden")).toMatchObject([{ x: -3, y: 1.2, z: 4, yaw: 0.9 }]);
  });

  it("has one in Breezy Peaks: Skye while she flies Milo about, every sled and every lamb", () => {
    actionView.skye = { ...place(1, 30, 2, 0.3), spread: 1 };
    actionView.sleds = [{ rider: "milo", place: place(4, 9, 5), speed: 0, slide: 0 }] as unknown as DrawnSled[];
    actionView.lambs = [{ x: 7, z: 8, yaw: 1 }, { x: 9, z: 8, yaw: 1 }];
    const list = more("peaks");
    expect(list).toMatchObject([{ x: 1, y: 30, z: 2 }, { x: 4, y: 9, z: 5 }, { x: 7, z: 8, yaw: 1 }, { x: 9, z: 8 }]);
    // Skye's is far below her, on the mountain.
    expect(list[0].floor).toBeLessThan(25);
    for (const lamb of list.slice(2)) expect(lamb.y).toBeCloseTo(lamb.floor, 6);
  });

  it("has room for everybody at once, wherever that is", () => {
    // Milo's kart and the most racers that have a shadow of the sun's own beside everybody at home.
    const most = Math.max(...WORLD_IDS.map((id) => 1 + getWorld(id).npcs.length + getWorld(id).mission.littleOnes.length));
    expect(most + 1 + REAL_SHADOWS.stay).toBeLessThanOrEqual(MOST);
    expect(DARK.stands).toBeGreaterThan(0);
  });
});
