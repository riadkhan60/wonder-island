import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import { FLOAT_ABOVE } from "@/game/logic/family";
import { inPicture, isShown, shareOut, wayRound, WELCOME, welcomeSpots, type Stander, type TalkView } from "@/game/logic/homecoming";
import { MILO_TALKS, talkShot } from "@/game/logic/talkShot";
import { ALL_WORLDS } from "@/game/world/worlds";
import type { World } from "@/game/world/types";
import { getFriendModel, getLittleOneGeometry } from "../characters/friendParts";
import { talkerOf } from "./talkers";
import { floorForWelcome } from "./welcome";

const SCREENS = [
  { name: "a phone held sideways", wide: 844, high: 390, card: 0.42 },
  { name: "a phone held upright", wide: 390, high: 664, card: 0.38 },
  { name: "a laptop", wide: 1280, high: 720, card: 0.36 },
] as const;

/** The talk of a world's homecoming, with Milo come from `yaw` to so far before the grown-up, seen from the one side or the other. */
function talk(world: World, screen: (typeof SCREENS)[number], apart: number, yaw: number, side: 1 | -1) {
  const host = world.npc(world.mission.host);
  const milo = { x: host.x - Math.sin(yaw) * apart, y: host.y, z: host.z - Math.cos(yaw) * apart, wide: MILO_TALKS.side };
  const aspect = screen.wide / screen.high;
  const fov = THREE.MathUtils.degToRad(viewAngle(aspect));
  const shot = talkShot({ friend: talkerOf(host.species), apart, rise: 0, aspect, fov, card: screen.card });
  const middle = { x: milo.x + (host.x - milo.x) * shot.along, y: host.y + shot.up, z: milo.z + (host.z - milo.z) * shot.along };
  const at = orbit(middle, yaw + side * shot.side, shot.down, shot.far, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
  const view: TalkView = { ...at, fov, aspect, card: screen.card };
  const grownUp: Stander = { x: host.x, y: host.y, z: host.z, wide: getFriendModel(host.species).radius };
  return { view, grownUp, milo, host, spots: welcomeSpots(view, grownUp, milo, world.mission.littleOnes.length, floorForWelcome(world)) };
}

describe("the picture of a talk", () => {
  it("shows a point where the camera itself shows it", () => {
    const view: TalkView = { x: 3, y: 4, z: -2, lookX: -1, lookY: 1, lookZ: 5, fov: 0.9, aspect: 1.7, card: 0.4 };
    const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(view.fov), view.aspect, 0.1, 100);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(view.lookX, view.lookY, view.lookZ);
    camera.updateMatrixWorld(true);
    for (const [x, y, z] of [[0, 0, 4], [-3, 2, 6], [1, 1, 1]]) {
      const seen = new THREE.Vector3(x, y, z).project(camera);
      const { across, up } = inPicture(view, { x, y, z });
      expect(across).toBeCloseTo(seen.x, 4);
      expect(up).toBeCloseTo(seen.y, 4);
    }
  });
});

describe("who can be seen in it", () => {
  /** From a little above, over Milo and a grown-up who stand two meters apart on flat ground. */
  const view: TalkView = { x: -1.1, y: 1.6, z: 6, lookX: -1.1, lookY: 0.7, lookZ: 0, fov: 0.8, aspect: 16 / 9, card: 0.36 };
  const grownUp: Stander = { x: 0, y: 0, z: 0, wide: 0.5 };
  const milo: Stander = { x: -2.2, y: 0, z: 0, wide: 0.4 };
  const at = (x: number, z: number, y = 0) => ({ x, y, z });

  it("is nobody whose face is behind somebody else", () => {
    // Straight behind the grown-up, as the lens sees it, and then a step to the side.
    expect(isShown(view, at(0.22, -1.2), [])).toBe(true);
    expect(isShown(view, at(0.22, -1.2), [grownUp])).toBe(false);
    expect(isShown(view, at(1.42, -1.2), [grownUp])).toBe(true);
    // Before the grown-up it hides nobody's face but the grown-up's own.
    expect(isShown({ ...view, card: 0.3 }, at(0, 1), [grownUp])).toBe(true);
  });

  it("is nobody behind the card with the words, nor outside the picture", () => {
    expect(isShown({ ...view, card: 0 }, at(-1.1, 3.5), [])).toBe(true);
    expect(isShown(view, at(-1.1, 3.5), [])).toBe(false);
    expect(isShown(view, at(2.6, 0), [])).toBe(true);
    expect(isShown(view, at(3.4, 0), [])).toBe(false);
    expect(isShown(view, at(-7, 0), [])).toBe(false);
    expect(isShown(view, at(-1.1, 0, 3.5), [])).toBe(false);
  });

  it("is all of them, a good step apart and side by side, where there is room", () => {
    const spots = welcomeSpots(view, grownUp, milo, 3, () => 0);
    expect(spots).toHaveLength(3);
    spots.forEach((one, i) => {
      expect(Math.hypot(one.x - milo.x, one.z - milo.z)).toBeGreaterThan(1.1);
      for (const other of spots.slice(0, i)) {
        expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(0.7);
        const [a, b] = [one, other].map((spot) => {
          const { across, depth } = inPicture(view, spot);
          return across * depth * Math.tan(view.fov / 2) * view.aspect;
        });
        expect(Math.abs(a - b)).toBeGreaterThan(0.55);
      }
    });
  });

  it("does not stand up on something, nor down in a hole", () => {
    for (const other of [0.6, -0.6]) {
      const spots = welcomeSpots(view, grownUp, milo, 3, (x) => (x > 0 ? other : 0));
      expect(spots.length).toBeGreaterThan(0);
      for (const { x, y } of spots) expect([x <= 0, y]).toEqual([true, 0]);
    }
  });
});

describe("where a little one can stand", () => {
  it("is on the ground, never up on a deck or in the sea, and under the sea a little above its floor", () => {
    let [decks, sea, floats] = [0, 0, 0];
    for (const world of ALL_WORLDS) {
      const floor = floorForWelcome(world);
      for (let x = -120; x <= 120; x += 5) {
        for (let z = -120; z <= 120; z += 5) {
          const ground = world.groundHeight(x, z);
          const high = floor(x, z);
          if (world.swim) {
            expect(high! - ground).toBeGreaterThan(0.25);
            floats++;
          } else if (world.propHeight(x, z) > ground + 0.5) {
            expect(high, `${world.id} ${x} ${z}`).toBeNull();
            decks++;
          } else if (ground < world.config.seaLevel - 0.05) {
            expect(high, `${world.id} ${x} ${z}`).toBeNull();
            sea++;
          } else if (high !== null) expect(high - ground).toBeLessThan(0.2);
        }
      }
    }
    expect(Math.min(decks, sea, floats)).toBeGreaterThan(20);
  });
});

describe.each(ALL_WORLDS.map((world) => [world.id, world] as const))("the homecoming on %s", (_, world) => {
  const near = getFriendModel(world.npc(world.mission.host).species).radius + PLAYER.radius + 0.02;

  it.each(SCREENS)("shows every one of the little ones during the talk, on $name", (screen) => {
    const few: string[] = [];
    for (const apart of [near, (near + PLAYER.interactRadius) / 2, PLAYER.interactRadius * 0.98]) {
      for (let i = 0; i < 8; i++) {
        for (const side of [1, -1] as const) {
          const { view, spots, grownUp, milo } = talk(world, screen, apart, (i / 8) * Math.PI * 2, side);
          if (spots.length < world.mission.littleOnes.length) few.push(`${apart.toFixed(1)} ${i} ${side}: ${spots.length}`);
          spots.forEach((spot, k) => {
            expect(isShown(view, spot, [grownUp, milo])).toBe(true);
            // Nobody stands on Milo's toes, on another one's, or up on something.
            expect(Math.hypot(spot.x - milo.x, spot.z - milo.z)).toBeGreaterThan(1);
            for (const other of spots.slice(0, k)) expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThan(0.45);
            expect(Math.abs(spot.y - grownUp.y)).toBeLessThan(0.4);
          });
        }
      }
    }
    expect(few).toEqual([]);
  });

  it("knows how big they are", () => {
    const geometry = getLittleOneGeometry(world.mission.kind);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(max.y).toBeGreaterThan(WELCOME.face);
    expect((max.x - min.x) / 2).toBeLessThan(WELCOME.wide * 1.6);
    if (world.swim) expect(FLOAT_ABOVE).toBeGreaterThan(0);
  });
});

describe("who goes where", () => {
  it("each goes to a spot of its own", () => {
    const spots = [0, 1, 2].map((x) => ({ x, y: 0, z: 0 }));
    const shared = shareOut([{ x: 2.2, z: 0 }, { x: 2.1, z: 0 }, { x: 0, z: 1 }], spots);
    expect(new Set(shared).size).toBe(3);
    expect(shared[1]).toBe(spots[2]);
    expect(shareOut([{ x: 0, z: 0 }, { x: 1, z: 0 }], [spots[0]])).toEqual([spots[0], null]);
  });

  it("goes round whoever stands in the way, and is there in the end", () => {
    const who = { x: 0, z: 0 };
    for (let i = 0; i < 24; i++) {
      const round = (i / 24) * Math.PI * 2;
      const at = { x: -3, z: 0 };
      const to = { x: Math.cos(round) * 2, z: Math.sin(round) * 2 };
      const next = { x: 0, z: 0 };
      let nearest = Infinity;
      let steps = 0;
      while (Math.hypot(to.x - at.x, to.z - at.z) > 0.05 && steps++ < 400) {
        wayRound(at, to, who, 0.8, next);
        const far = Math.hypot(next.x - at.x, next.z - at.z);
        const step = Math.min(0.05, far);
        at.x += ((next.x - at.x) / far) * step;
        at.z += ((next.z - at.z) / far) * step;
        nearest = Math.min(nearest, Math.hypot(at.x, at.z));
      }
      expect(steps, `${i}`).toBeLessThan(200);
      expect(nearest, `${i}`).toBeGreaterThan(0.7);
    }
  });
});
