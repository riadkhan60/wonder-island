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

describe.each(ALL_WORLDS.map((world) => [world.id, world] as const))("the homecoming on %s", (_, world) => {
  const near = getFriendModel(world.npc(world.mission.host).species).radius + PLAYER.radius + 0.02;

  it.each(SCREENS)("shows every one of the little ones during the talk, on $name", (screen) => {
    const few: string[] = [];
    for (const apart of [near, (near + PLAYER.interactRadius) / 2, PLAYER.interactRadius * 0.98]) {
      for (let i = 0; i < 8; i++) {
        for (const side of [1, -1] as const) {
          const { view, spots, grownUp, milo } = talk(world, screen, apart, (i / 8) * Math.PI * 2, side);
          if (spots.length < world.mission.littleOnes.length) few.push(`${apart.toFixed(1)} ${i} ${side}: ${spots.length}`);
          for (const spot of spots) expect(isShown(view, spot, [grownUp, milo])).toBe(true);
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
