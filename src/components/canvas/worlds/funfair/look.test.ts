import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GOLF_SITE, LAKE, PATHS, RUN_BOWL, SPAWN } from "@/game/world/funfair/sites";
import { LANTERN_POLES } from "@/game/world/funfair/layout";
import { nearestOnRun, RUN_TRACK, runHalf, SHORT_TRACK } from "@/game/world/funfair/run";
import { pathDistance, terrainHeight } from "@/game/world/funfair/terrain";
import { SUN } from "@/game/world/light";
import { poseAt } from "@/game/world/track";
import { apart, blueness, lightness } from "@/test/colours";
import { STAR } from "../../lib/palette";
import { MEADOW_LOOK } from "../meadow/look";
import type { WorldLook } from "../types";
import { FUNFAIR_LOOK } from "./look";
import { EDGES, GROUND, LINING, SHORT_WAY, SKY, WATER } from "./palette";
import { lanternLight } from "./pools";

function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  FUNFAIR_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: 0, shade });
  return color;
}

/** The light that falls on something that faces a way: the sun's and the sky's together, as the lamps of a world make it. */
function lightOn(look: WorldLook, facing: THREE.Vector3): THREE.Color {
  const { sun, sunStrength, skyBounce, groundBounce, bounceStrength } = look.light;
  const towards = Math.max(0, facing.dot(new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize()));
  const sky = new THREE.Color(groundBounce).lerp(new THREE.Color(skyBounce), 0.5 + 0.5 * facing.y).multiplyScalar(bounceStrength);
  return sky.add(new THREE.Color(sun).multiplyScalar(sunStrength * towards)).multiplyScalar(1 / Math.PI);
}
const bright = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

describe("the light at Lantern Fair", () => {
  it("is as bright as the meadow's by day, on the ground, on a friend's face, and in the shade", () => {
    for (const facing of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.8, 0, -0.6), new THREE.Vector3(1, 0, 0)]) {
      expect(bright(lightOn(FUNFAIR_LOOK, facing))).toBeGreaterThan(bright(lightOn(MEADOW_LOOK, facing)) * 0.97);
    }
  });

  it("colours nothing: white things stay all but white", () => {
    for (const facing of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]) {
      const { r, g, b } = lightOn(FUNFAIR_LOOK, facing);
      expect(Math.max(r, g, b) / Math.min(r, g, b)).toBeLessThan(1.35);
    }
  });

  it("comes with a sky that is violet above and peach at its foot, where the far sea melts into it", () => {
    expect(blueness(SKY.top)).toBeGreaterThan(0.08);
    expect(blueness(SKY.horizon)).toBeLessThan(-0.04);
    expect(lightness(SKY.top)).toBeLessThan(lightness(SKY.middle));
    expect(lightness(SKY.middle)).toBeLessThan(lightness(SKY.horizon));
    expect(apart(WATER.deep, GROUND.grass)).toBeGreaterThan(0.12);
  });
});

describe("the paint on the ground of Lantern Fair", () => {
  it("lays golden sand down the middle of every path, plain to see on the grass", () => {
    let looked = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (const t of [0.25, 0.5, 0.75]) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          const run = nearestOnRun(x, z);
          if (terrainHeight(x, z) < 1.2 || (run && run.distance < runHalf(run.way, run.along) + 1.4)) continue;
          looked++;
          expect(Math.min(apart(painted(x, z), GROUND.path), apart(painted(x, z), GROUND.litPath)), `${x}, ${z}`).toBeLessThan(0.05);
          // The grass beside it, wherever it is not trodden as well, in the same light: right under a lantern both are golden, and the path's own border parts them.
          const light = lanternLight(x, z);
          for (const green of [GROUND.grass, GROUND.grassDeep, GROUND.hill]) expect(apart(painted(x, z), new THREE.Color(green).lerp(new THREE.Color(GROUND.litGrass), light * 0.9))).toBeGreaterThan(light > 0.5 ? 0.05 : 0.075);
        }
      }
    }
    expect(looked).toBeGreaterThan(30);
  });

  it("lays a pool of warm light under every lantern pole that stands on the grass, and none far from any", () => {
    let pools = 0;
    for (const post of LANTERN_POLES) {
      const run = nearestOnRun(post.x, post.z);
      if (run && run.distance < runHalf(run.way, run.along) + 2) continue;
      if (pathDistance(post.x, post.z) < 1.6) continue;
      pools++;
      expect(apart(painted(post.x, post.z), GROUND.grassDeep), `${post.x}, ${post.z}`).toBeGreaterThan(0.09);
      expect(lightness(painted(post.x, post.z))).toBeGreaterThan(lightness(GROUND.grass) + 0.03);
    }
    expect(pools).toBeGreaterThan(8);
  });

  it("paints the ground under the lining of the run like the lining, and leaves the short way green", () => {
    for (let along = 0; along < RUN_TRACK.length; along += 7) {
      const spot = poseAt(RUN_TRACK, along);
      expect(Math.min(...LINING.floor.map((tone) => apart(painted(spot.x, spot.z), tone))), `${along}`).toBeLessThan(0.05);
    }
    for (let along = 22; along < SHORT_TRACK.length - 26; along += 6) {
      const spot = poseAt(SHORT_TRACK, along);
      expect(Math.min(apart(painted(spot.x, spot.z), SHORT_WAY.mown), apart(painted(spot.x, spot.z), SHORT_WAY.mownDeep)), `${along}`).toBeLessThan(0.06);
    }
  });

  it("shades the grass a deeper green under what grows, puts sand by the sea and a blue bed under the lake", () => {
    expect(lightness(painted(-20, 26, 0.6))).toBeLessThan(lightness(painted(-20, 26)));
    expect(apart(painted(LAKE.x + 5, LAKE.z), GROUND.lakeBed)).toBeLessThan(0.06);
    expect(FUNFAIR_LOOK.shadeSpots().length).toBeGreaterThan(80);
  });
});

describe("the colours of the marble run", () => {
  it("shows the run on the grass, its edges on the run and on the grass, and each stretch's edge from the next's", () => {
    for (const tone of [...LINING.floor, ...LINING.side]) {
      for (const green of [GROUND.grass, GROUND.grassDeep, GROUND.hill, GROUND.trodden]) expect(apart(tone, green)).toBeGreaterThan(0.12);
    }
    EDGES.forEach((edge, i) => {
      for (const tone of LINING.side) expect(apart(edge, tone), edge).toBeGreaterThan(0.12);
      for (const green of [GROUND.grass, GROUND.grassDeep, GROUND.trodden]) expect(apart(edge, green), edge).toBeGreaterThan(0.12);
      expect(apart(edge, LINING.cream), edge).toBeGreaterThan(0.2);
      expect(apart(edge, EDGES[(i + 1) % EDGES.length]), edge).toBeGreaterThan(0.12);
    });
  });

  it("lets a star be seen on it, and an arrow, and the start line", () => {
    for (const tone of LINING.floor) {
      expect(apart(STAR.body, tone)).toBeGreaterThan(0.15);
      expect(apart(LINING.dark, tone)).toBeGreaterThan(0.3);
    }
    for (const tone of LINING.side) expect(apart(LINING.arrow, tone)).toBeGreaterThan(0.12);
  });

  it("keeps where Milo lands, the golf green and the bowl out of any deep colour", () => {
    for (const [x, z] of [[SPAWN.x, SPAWN.z], [GOLF_SITE.x + 7, GOLF_SITE.z], [RUN_BOWL.x, RUN_BOWL.z]]) expect(lightness(painted(x, z))).toBeGreaterThan(0.66);
  });
});
