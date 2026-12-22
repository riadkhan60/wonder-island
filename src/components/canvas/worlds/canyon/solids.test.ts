import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import {
  BALLOON,
  BAY_POSTS,
  BAY_SIGNS,
  CHIMES,
  FLAGS,
  GANTRY_POSTS,
  GARAGE_HOUSE,
  GEMS,
  GIANT_CACTUS,
  HAY_WALL,
  HOME,
  HOUSES,
  KIT_DEN,
  KIT_PLACES,
  KITS,
  MAILBOXES,
  MESAS,
  MUSIC_BOX,
  NPCS,
  POST,
  ROCK_ARCH,
  SIGNPOST,
  STARS,
  TYRE_WALLS,
} from "@/game/world/canyon/layout";
import { roadSpot } from "@/game/world/canyon/circuit";
import { CIRCUIT, KART_BAY, PIT_LANE, SPAWN } from "@/game/world/canyon/sites";
import { CACTUS_SIZE, CRAG_SIZE, getScenery, PALM_SIZE } from "@/game/world/canyon/scenery";
import { terrainHeight } from "@/game/world/canyon/terrain";
import { BAY_BOARD, BAY_POST_SIZE, buildGantry, GANTRY_PLACE, GANTRY_SIZE, HAY_BALE, TYRE_STACK } from "./furniture";
import { buildCaravan, buildKitDen, buildRockArch, CARAVAN_SIZE, DEN_SIZE, GARAGE_SIZE, HOUSE_SIZE, MAILBOX_SIZE, POST_SIZE } from "./landmarks";
import { DEN, CARAVAN } from "./palette";
import { buildScenerySolids, buildSolids, DEN_PLACE, FOOT, type Solid } from "./solids";

const solids = buildSolids();
const scenery = buildScenerySolids();
const everything = [...solids, ...scenery];
const of = (name: string) => solids.filter((solid) => solid.of === name);
const top = (solid: Solid) => solid.y + solid.half;
const bottom = (solid: Solid) => solid.y - solid.half;

/** How high Milo's head gets when he jumps from the ground: nothing he can walk up to may end lower than this, or he would jump into it. */
const HEAD = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity) + 2 * (PLAYER.halfHeight + PLAYER.radius);

/** Whether a point of the world is inside a solid. */
function inside(solid: Solid, x: number, y: number, z: number): boolean {
  if (Math.abs(y - solid.y) > solid.half) return false;
  if (solid.shape === "drum") return Math.hypot(x - solid.x, z - solid.z) <= solid.radius;
  const dx = x - solid.x;
  const dz = z - solid.z;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const along = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.abs(across) <= solid.halfWide && Math.abs(along) <= solid.halfDeep;
}

const stops = (x: number, y: number, z: number) => everything.some((solid) => inside(solid, x, y, z));

interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A point given in a landmark's own frame (across it, up, and out the way it looks), as a point of the world. */
function from(place: Place, across: number, up: number, out: number): [number, number, number] {
  const sin = Math.sin(place.yaw);
  const cos = Math.cos(place.yaw);
  return [place.x + across * cos + out * sin, place.y + up, place.z - across * sin + out * cos];
}

/** Points round the edge of a solid's patch of ground, and its middle. */
function patch(solid: Solid): { x: number; z: number }[] {
  const points = [{ x: solid.x, z: solid.z }];
  if (solid.shape === "drum") {
    for (let k = 0; k < 12; k++) points.push({ x: solid.x + Math.cos((k / 12) * Math.PI * 2) * solid.radius, z: solid.z + Math.sin((k / 12) * Math.PI * 2) * solid.radius });
  } else {
    for (const [across, out] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const [x, , z] = from(solid, across * solid.halfWide, 0, out * solid.halfDeep);
      points.push({ x, z });
    }
  }
  return points;
}

/** Where Milo can stand: free at the height of his middle, and all round him. */
function free(x: number, z: number, room = PLAYER.radius + 0.05): boolean {
  const y = terrainHeight(x, z) + PLAYER.radius + PLAYER.halfHeight;
  if (stops(x, y, z)) return false;
  for (let k = 0; k < 8; k++) if (stops(x + Math.cos((k / 8) * Math.PI * 2) * room, y, z + Math.sin((k / 8) * Math.PI * 2) * room)) return false;
  return true;
}

/** Every corner of a model once it stands at its place in the world. */
function standing(model: THREE.BufferGeometry, place: Place): THREE.Vector3[] {
  const flat = model.index ? model.toNonIndexed() : model;
  const matrix = new THREE.Matrix4().makeRotationY(place.yaw).setPosition(place.x, place.y, place.z);
  const positions = flat.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(matrix));
}

/** The corners of a model painted in one colour, once it stands at its place. */
function paintedAt(model: THREE.BufferGeometry, place: Place, hex: string): THREE.Vector3[] {
  const flat = model.index ? model.toNonIndexed() : model;
  const wanted = new THREE.Color(hex);
  const colours = flat.attributes.color;
  return standing(flat, place).filter((_, i) => Math.abs(colours.getX(i) - wanted.r) + Math.abs(colours.getY(i) - wanted.g) + Math.abs(colours.getZ(i) - wanted.b) < 1e-4);
}

const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

/** The round of ground the map gives each thing that stands on it, by the name its solids carry. */
const ROUNDS: Record<string, { x: number; z: number; radius: number }> = {
  "post-office": POST,
  garage: GARAGE_HOUSE,
  caravan: HOME,
  den: KIT_DEN,
  "giant-cactus": GIANT_CACTUS,
  ...Object.fromEntries(HOUSES.map((house) => [house.id, house])),
  ...Object.fromEntries(MAILBOXES.map((box) => [`mailbox-${box.point}`, box])),
  ...Object.fromEntries(GANTRY_POSTS.map((post, i) => [`gantry-post-${i}`, post])),
  ...Object.fromEntries(HAY_WALL.map((bale, i) => [`hay-bale-${i}`, bale])),
  ...Object.fromEntries(BAY_SIGNS.map((sign) => [`bay-sign-${sign.bay}`, sign])),
  ...Object.fromEntries(BAY_POSTS.map((post, i) => [`bay-post-${i}`, post])),
  ...Object.fromEntries(TYRE_WALLS.map((stack, i) => [`tyre-stack-${i}`, stack])),
  ...Object.fromEntries(ROCK_ARCH.feet.map((foot, i) => [`arch-leg-${i}`, foot])),
  ...Object.fromEntries(MESAS.map((mesa) => [mesa.id, mesa])),
};

describe("what stops Milo among the canyon's landmarks", () => {
  it("makes something solid of everything that stands on the map, and of nothing else", () => {
    expect([...new Set(solids.map((solid) => solid.of))].sort()).toEqual(Object.keys(ROUNDS).sort());
  });

  it("keeps every solid on the round of ground the map gives its landmark, which the map keeps clear of everything else", () => {
    for (const solid of solids) {
      const round = ROUNDS[solid.of];
      for (const point of patch(solid)) expect(Math.hypot(point.x - round.x, point.z - round.z), solid.of).toBeLessThanOrEqual(round.radius + 0.01);
    }
  });

  it("sets every solid into the ground all round, so Milo never slips under one on a slope", () => {
    for (const solid of everything) {
      for (const point of patch(solid)) expect(bottom(solid), solid.of).toBeLessThanOrEqual(terrainHeight(point.x, point.z) - 0.1);
      expect(top(solid), solid.of).toBeGreaterThan(terrainHeight(solid.x, solid.z) + 0.05);
    }
    expect(FOOT).toBeGreaterThanOrEqual(0.2);
  });

  it("leaves free every place a child must be able to stand: where Milo starts, the friends, the stars, gems, kits, flags, barrels and the rest", () => {
    expect(free(SPAWN.x, SPAWN.z)).toBe(true);
    expect(free(KART_BAY.x, KART_BAY.z, 1)).toBe(true);
    for (const star of STARS) expect(free(star.x, star.z), star.id).toBe(true);
    for (const gem of GEMS) expect(free(gem.x, gem.z), gem.id).toBe(true);
    for (const kit of KITS) expect(free(kit.x, kit.z), kit.id).toBe(true);
    for (const flag of FLAGS) expect(free(flag.x, flag.z), flag.id).toBe(true);
    for (const barrel of CHIMES) expect(free(barrel.x, barrel.z), barrel.id).toBe(true);
    for (const friend of NPCS) expect(free(friend.x, friend.z), friend.id).toBe(true);
    for (const thing of [MUSIC_BOX, SIGNPOST, BALLOON]) expect(free(thing.x, thing.z)).toBe(true);
    // The kits curl up on their den, round the mound in the middle of it.
    for (const place of KIT_PLACES) expect(free(place.x, place.z, 0.3)).toBe(true);
  });

  it("leaves the whole road free, and the pit lane: Milo may walk wherever a kart drives", () => {
    for (let along = 0; along < 460; along += 3) {
      for (const side of [-CIRCUIT.halfWidth, 0, CIRCUIT.halfWidth]) {
        const spot = roadSpot(along, side);
        expect(free(spot.x, spot.z), `${along} along, ${side} aside`).toBe(true);
      }
    }
    for (let x = PIT_LANE.west + 1; x < PIT_LANE.east; x += 3) expect(free(x, (PIT_LANE.north + PIT_LANE.south) / 2), `pit lane at ${x}`).toBe(true);
  });
});

describe("the solid walls of the village", () => {
  it("stop Milo at every wall of every house, and let him walk all round on its terrace", () => {
    const { terrace, step, half, wall } = HOUSE_SIZE;
    for (const house of HOUSES) {
      const [round, walls] = [of(house.id).filter((solid) => solid.shape === "drum"), of(house.id).filter((solid) => solid.shape === "block")];
      expect(round).toHaveLength(1);
      expect(walls).toHaveLength(1);
      // The terrace is a low step up: as wide as it is drawn, and exactly as high.
      expect(round[0].shape === "drum" && round[0].radius).toBeCloseTo(terrace, 6);
      expect(top(round[0])).toBeCloseTo(house.y + step, 6);
      expect(top(walls[0])).toBeGreaterThanOrEqual(house.y + step + wall - 0.01);
      for (const [across, out] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.95, 0.95], [-0.95, 0.95], [0.95, -0.95], [-0.95, -0.95]]) {
        // Just inside the wall he is stopped, from the terrace up to as high as the wall; a step out from it he is free.
        for (const up of [step + 0.1, 1, step + wall - 0.1]) expect(stops(...from(house, across * (half - 0.03), up, out * (half - 0.03))), house.id).toBe(true);
        expect(stops(...from(house, across * (half + 0.45), step + PLAYER.radius + PLAYER.halfHeight, out * (half + 0.45))), house.id).toBe(false);
      }
      // He walks on the terrace, not through it.
      expect(stops(...from(house, 0, step - 0.03, half + 0.4))).toBe(true);
    }
  });

  it("stop him at every mailbox's post, as high as the box on top of it", () => {
    for (const box of MAILBOXES) {
      const [post] = of(`mailbox-${box.point}`);
      expect(of(`mailbox-${box.point}`)).toHaveLength(1);
      expect(post.shape === "drum" && post.radius).toBeGreaterThanOrEqual(0.15);
      expect(post.shape === "drum" && post.radius).toBeLessThanOrEqual(box.radius);
      expect(top(post)).toBeCloseTo(box.y + MAILBOX_SIZE.height, 6);
      // A kart, or Milo, pulls up right in front of it.
      const [x, , z] = from(box, 0, 0, 0.3 + PLAYER.radius + 0.1);
      expect(free(x, z, 0.05)).toBe(true);
    }
  });

  it("stop him at the walls of the post office, up past its parapet, with its terrace to walk on", () => {
    const { terrace, step, half, wall } = POST_SIZE;
    const round = of("post-office").find((solid) => solid.shape === "drum")!;
    expect(of("post-office")).toHaveLength(2);
    expect(round.shape === "drum" && round.radius).toBeCloseTo(terrace, 6);
    expect(top(round)).toBeCloseTo(POST.y + step, 6);
    for (const [across, out] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.95, 0.95], [-0.95, -0.95]]) {
      for (const up of [step + 0.1, 1.5, step + wall]) expect(stops(...from(POST, across * (half - 0.03), up, out * (half - 0.03)))).toBe(true);
      expect(stops(...from(POST, across * (half + 0.45), step + PLAYER.radius + PLAYER.halfHeight, out * (half + 0.45)))).toBe(false);
    }
  });

  it("stop him at the garage: its walls and its dark doorway, the tool chest, the oil drum and the tyre against the wall", () => {
    const { apron, step, halfWidth, halfDepth, wall } = GARAGE_SIZE;
    const round = of("garage").find((solid) => solid.shape === "drum" && solid.radius > 2)!;
    expect(round.shape === "drum" && round.radius).toBeCloseTo(apron, 6);
    expect(top(round)).toBeCloseTo(GARAGE_HOUSE.y + step, 6);
    // The doorway looks north, onto the pit lane.
    const [, , doorZ] = from(GARAGE_HOUSE, 0, 0, halfDepth);
    expect(doorZ).toBeLessThan(GARAGE_HOUSE.z - 1);
    for (const [across, out] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.95, 0.95], [-0.95, -0.95]]) {
      for (const up of [step + 0.1, 1.5, step + wall - 0.1]) expect(stops(...from(GARAGE_HOUSE, across * (halfWidth - 0.03), up, out * (halfDepth - 0.03)))).toBe(true);
    }
    // In front of the doorway: the chest and the drum on its left as he looks at it, the tyre on its right, and room to stand between them.
    expect(stops(...from(GARAGE_HOUSE, -1, step + 0.4, halfDepth + 0.3))).toBe(true);
    expect(stops(...from(GARAGE_HOUSE, -1.8, step + 0.4, halfDepth + 0.27))).toBe(true);
    expect(stops(...from(GARAGE_HOUSE, 1.8, step + 0.3, halfDepth + 0.2))).toBe(true);
    expect(stops(...from(GARAGE_HOUSE, 0.4, step + 0.6, halfDepth + 0.5))).toBe(false);
    // None of them is taller than it is drawn: he can hop onto the chest.
    expect(stops(...from(GARAGE_HOUSE, -1, step + 0.95, halfDepth + 0.3))).toBe(false);
    // And none of them stands further out onto the apron than it is drawn.
    expect(stops(...from(GARAGE_HOUSE, -1, step + 0.4, halfDepth + 0.55))).toBe(false);
    expect(stops(...from(GARAGE_HOUSE, -1.8, step + 0.4, halfDepth + 0.62))).toBe(false);
    expect(stops(...from(GARAGE_HOUSE, 1.8, step + 0.3, halfDepth + 0.62))).toBe(false);
  });
});

describe("Milo's solid caravan", () => {
  const { halfLength, halfWidth, top: roof } = CARAVAN_SIZE;

  it("turns its door towards where Milo starts", () => {
    const door = middleOf(paintedAt(buildCaravan(), HOME, CARAVAN.door));
    const ahead = { x: Math.sin(HOME.yaw), z: Math.cos(HOME.yaw) };
    expect((door.x - HOME.x) * ahead.x + (door.z - HOME.z) * ahead.z).toBeGreaterThan(halfWidth - 0.05);
    expect(Math.hypot(door.x - SPAWN.x, door.z - SPAWN.z)).toBeLessThan(Math.hypot(HOME.x - SPAWN.x, HOME.z - SPAWN.z));
  });

  it("stops him at its body all the way to the sand, at its tow bar, its step, the poles of its awning and its potted cactus", () => {
    for (const [across, out] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.9, 0.9], [-0.9, -0.9]]) {
      for (const up of [0.1, 1, roof - 0.2]) expect(stops(...from(HOME, across * (halfLength - 0.25), up, out * (halfWidth - 0.05)))).toBe(true);
    }
    // The tow bar at one end, with its little wheel.
    expect(stops(...from(HOME, 2.3, 0.3, 0))).toBe(true);
    // The step under the door, low enough to walk up.
    expect(stops(...from(HOME, -0.7, 0.2, halfWidth + 0.2))).toBe(true);
    expect(stops(...from(HOME, -0.7, 0.5, halfWidth + 0.2))).toBe(false);
    // The two poles, and the pot.
    for (const side of [-1, 1]) expect(stops(...from(HOME, side * 1.2, 1, 1.97))).toBe(true);
    expect(stops(...from(HOME, -1.45, 0.3, 1.3))).toBe(true);
  });

  it("makes its step, its poles and its pot no bigger than they are drawn", () => {
    // The step is one stride deep.
    expect(stops(...from(HOME, -0.7, 0.2, halfWidth + 0.5))).toBe(false);
    // A pole is thin: a hand's width from it, all round, there is nothing.
    for (const side of [-1, 1]) {
      for (const [across, out] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) expect(stops(...from(HOME, side * 1.2 + across, 1, 1.97 + out))).toBe(false);
    }
    // The pot is a small one.
    for (const [across, out] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) expect(stops(...from(HOME, -1.45 + across, 0.3, 1.3 + out))).toBe(false);
  });

  it("lets him walk under its awning, up to its door", () => {
    for (const across of [-0.7, 0, 0.6]) expect(stops(...from(HOME, across, 0.75, 1.5))).toBe(false);
    expect(stops(...from(HOME, 0.3, 0.75, halfWidth + PLAYER.radius + 0.1))).toBe(false);
  });
});

describe("the solid things beside the track", () => {
  it("stands the gantry's two posts on the two places the map gives them, solid from the sand to the beam", () => {
    const feet = standing(buildGantry(), GANTRY_PLACE).filter((corner) => corner.y < GANTRY_PLACE.y + 1);
    GANTRY_POSTS.forEach((post, i) => {
      // The model's posts are where the map says...
      expect(feet.some((corner) => Math.hypot(corner.x - post.x, corner.z - post.z) < post.radius + 0.01), `post ${i}`).toBe(true);
      // ...and so is what stops Milo.
      const [drum] = of(`gantry-post-${i}`);
      expect(of(`gantry-post-${i}`)).toHaveLength(1);
      expect(Math.hypot(drum.x - post.x, drum.z - post.z)).toBeLessThan(1e-6);
      expect(drum.shape === "drum" && drum.radius).toBeCloseTo(GANTRY_SIZE.post, 6);
      expect(top(drum)).toBeGreaterThan(post.y + HEAD);
    });
    for (const corner of feet) expect(GANTRY_POSTS.some((post) => Math.hypot(corner.x - post.x, corner.z - post.z) < post.radius + 0.01)).toBe(true);
  });

  it("stops him at every hay bale behind the skittles, each a block as long, as deep and as high as its bale, to hop onto", () => {
    HAY_WALL.forEach((bale, i) => {
      const [block] = of(`hay-bale-${i}`);
      expect(of(`hay-bale-${i}`)).toHaveLength(1);
      expect(block.shape).toBe("block");
      expect(top(block)).toBeCloseTo(bale.y + HAY_BALE.height, 6);
      // Its length lies along the wall, across the end of the lane.
      for (const along of [-1, 0, 1]) expect(stops(...from(bale, along * (HAY_BALE.length / 2 - 0.05), 0.5, 0))).toBe(true);
      for (const side of [-1, 1]) {
        expect(stops(...from(bale, 0, 0.5, side * (HAY_BALE.depth / 2 - 0.03)))).toBe(true);
        expect(stops(...from(bale, 0, 0.5, side * (HAY_BALE.depth / 2 + 0.1)))).toBe(false);
      }
    });
    // The wall has no gap a child could slip through: between two bales there is less room than the width of Milo's foot.
    const first = HAY_WALL[0];
    const last = HAY_WALL[HAY_WALL.length - 1];
    for (let k = 0; k <= 200; k++) {
      const z = first.z + ((last.z - first.z) * k) / 200;
      expect([-0.08, 0, 0.08].some((aside) => stops(first.x, first.y + 0.5, z + aside)), `at ${z.toFixed(2)}`).toBe(true);
    }
  });

  it("stops him at the post of every bay's sign and at every post between two bays", () => {
    for (const sign of BAY_SIGNS) {
      const [post] = of(`bay-sign-${sign.bay}`);
      expect(of(`bay-sign-${sign.bay}`)).toHaveLength(1);
      expect(post.shape === "drum" && post.radius).toBeGreaterThanOrEqual(0.1);
      expect(top(post)).toBeGreaterThan(sign.y + BAY_BOARD.middle);
    }
    BAY_POSTS.forEach((spot, i) => {
      const [post] = of(`bay-post-${i}`);
      expect(of(`bay-post-${i}`)).toHaveLength(1);
      expect(post.shape === "drum" && post.radius).toBeCloseTo(BAY_POST_SIZE.radius, 6);
      expect(top(post)).toBeCloseTo(spot.y + BAY_POST_SIZE.height, 6);
    });
  });

  it("stops him at every stack of tyres, as wide and as high as the stack, to hop onto", () => {
    expect(solids.filter((solid) => solid.of.startsWith("tyre-stack-"))).toHaveLength(TYRE_WALLS.length);
    TYRE_WALLS.forEach((stack, i) => {
      const [drum] = of(`tyre-stack-${i}`);
      expect(Math.hypot(drum.x - stack.x, drum.z - stack.z)).toBeLessThan(1e-6);
      expect(drum.shape === "drum" && drum.radius).toBeCloseTo(TYRE_STACK.radius, 6);
      expect(top(drum)).toBeCloseTo(stack.y + TYRE_STACK.height, 6);
    });
  });
});

describe("the solid rocks", () => {
  it("stands the arch's two legs on the two feet the map gives it, across the road", () => {
    const low = standing(buildRockArch(), ROCK_ARCH).filter((corner) => corner.y < ROCK_ARCH.y + 2);
    const onFoot = (corner: THREE.Vector3, foot: { x: number; z: number; radius: number }) => Math.hypot(corner.x - foot.x, corner.z - foot.z) < foot.radius + 0.35;
    ROCK_ARCH.feet.forEach((foot, i) => {
      // The rock of each leg stands all round the middle of its foot.
      const leg = low.filter((corner) => onFoot(corner, foot));
      expect(leg.length, `foot ${i}`).toBeGreaterThan(0);
      const middle = middleOf(leg);
      expect(Math.hypot(middle.x - foot.x, middle.z - foot.z), `foot ${i}`).toBeLessThan(0.35);
    });
    // Up to there, all of the rock is on its two feet: none of it is on the road.
    for (const corner of low) expect(ROCK_ARCH.feet.some((foot) => onFoot(corner, foot))).toBe(true);
  });

  it("stops Milo at each leg of the arch, from the foot of the bank to over his head, and leaves the road under it open", () => {
    ROCK_ARCH.feet.forEach((foot, i) => {
      const [leg] = of(`arch-leg-${i}`);
      expect(of(`arch-leg-${i}`)).toHaveLength(1);
      expect(Math.hypot(leg.x - foot.x, leg.z - foot.z)).toBeLessThan(1e-6);
      expect(leg.shape === "drum" && leg.radius).toBeGreaterThan(1.3);
      // He may come at it from the top of the bank beside it as well as from the road.
      expect(top(leg)).toBeGreaterThan(foot.y + 1.5 + HEAD);
    });
    for (const aside of [-CIRCUIT.halfWidth - CIRCUIT.verge, -3, 0, 3, CIRCUIT.halfWidth + CIRCUIT.verge]) {
      for (const up of [0.5, 2, 4, 6]) expect(stops(...from(ROCK_ARCH, aside, up, 0)), `${aside} aside, ${up} up`).toBe(false);
    }
  });

  it("stops him at every mesa: nearly as wide as its foot, and as tall as the rock", () => {
    for (const mesa of MESAS) {
      const [drum] = of(mesa.id);
      expect(of(mesa.id)).toHaveLength(1);
      expect(Math.hypot(drum.x - mesa.x, drum.z - mesa.z)).toBeLessThan(1e-6);
      // Its foot is uneven: between the nearest and the furthest its edge comes.
      expect(drum.shape === "drum" && drum.radius).toBeGreaterThanOrEqual(mesa.radius * 0.86);
      expect(drum.shape === "drum" && drum.radius).toBeLessThanOrEqual(mesa.radius);
      expect(top(drum)).toBeGreaterThan(mesa.y + Math.min(mesa.height, 8));
    }
  });

  it("stops him at the mound in the middle of the kits' den, and lets him walk on the sand round it", () => {
    const mound = of("den");
    expect(mound.length).toBeGreaterThan(0);
    for (const solid of mound) expect(top(solid)).toBeLessThanOrEqual(DEN_PLACE.y + DEN_SIZE.top + 1e-6);
    expect(stops(DEN_PLACE.x, DEN_PLACE.y + 0.3, DEN_PLACE.z)).toBe(true);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      expect(stops(DEN_PLACE.x + Math.cos(angle) * (DEN_SIZE.mound - 0.1), DEN_PLACE.y + 0.2, DEN_PLACE.z + Math.sin(angle) * (DEN_SIZE.mound - 0.1))).toBe(true);
      expect(stops(DEN_PLACE.x + Math.cos(angle) * 1.2, DEN_PLACE.y + 0.3, DEN_PLACE.z + Math.sin(angle) * 1.2)).toBe(false);
    }
  });

  it("turns the den's burrow the way Juno looks, towards whoever comes to see her", () => {
    const juno = NPCS.find((friend) => friend.id === "juno")!;
    expect(DEN_PLACE.x).toBe(KIT_DEN.x);
    expect(DEN_PLACE.z).toBe(KIT_DEN.z);
    expect(DEN_PLACE.y).toBeCloseTo(terrainHeight(KIT_DEN.x, KIT_DEN.z), 6);
    expect(DEN_PLACE.yaw).toBe(juno.yaw);
    const mouth = middleOf(paintedAt(buildKitDen(), DEN_PLACE, DEN.burrow));
    expect((mouth.x - DEN_PLACE.x) * Math.sin(juno.yaw) + (mouth.z - DEN_PLACE.z) * Math.cos(juno.yaw)).toBeGreaterThan(0.4);
  });

  it("stops him at the trunk of the giant cactus, as wide as it is drawn and taller than he can jump", () => {
    const [trunk] = of("giant-cactus");
    expect(of("giant-cactus")).toHaveLength(1);
    expect(Math.hypot(trunk.x - GIANT_CACTUS.x, trunk.z - GIANT_CACTUS.z)).toBeLessThan(1e-6);
    expect(trunk.shape === "drum" && trunk.radius).toBeGreaterThan(GIANT_CACTUS.radius * 0.85);
    expect(top(trunk)).toBeGreaterThan(GIANT_CACTUS.y + HEAD);
  });
});

describe("what stops Milo among the canyon's cacti, palms and crags", () => {
  const { cacti, palms, crags } = getScenery();
  const named = (prefix: string, i: number) => scenery.find((solid) => solid.of === `${prefix}-${i}`)!;

  it("makes a post of every cactus, palm and crag, and of nothing else: boulders are domes of their own, and pebbles and grass are not solid", () => {
    const names = [...cacti.map((_, i) => `cactus-${i}`), ...palms.map((_, i) => `palm-${i}`), ...crags.map((_, i) => `crag-${i}`)];
    expect(scenery.map((solid) => solid.of).sort()).toEqual(names.sort());
    for (const solid of scenery) expect(solid.shape, solid.of).toBe("drum");
  });

  it("stands each post where its cactus or palm stands, as wide as its trunk: the round that stops a kart there", () => {
    cacti.forEach((cactus, i) => {
      const post = named("cactus", i);
      expect([post.x, post.z]).toEqual([cactus.x, cactus.z]);
      expect(post.shape === "drum" && post.radius).toBeCloseTo(CACTUS_SIZE[cactus.kind].trunk * cactus.scale, 9);
    });
    palms.forEach((palm, i) => {
      const post = named("palm", i);
      expect([post.x, post.z]).toEqual([palm.x, palm.z]);
      expect(post.shape === "drum" && post.radius).toBeCloseTo(PALM_SIZE.trunk * palm.scale, 9);
    });
  });

  it("makes each crag's post as wide as the rock is at Milo's middle, which is a little less than at its foot", () => {
    crags.forEach((crag, i) => {
      const post = named("crag", i);
      expect([post.x, post.z]).toEqual([crag.x, crag.z]);
      const radius = post.shape === "drum" ? post.radius : 0;
      expect(radius).toBeGreaterThanOrEqual(0.85 * CRAG_SIZE.reach * crag.scale);
      expect(radius).toBeLessThanOrEqual(0.95 * CRAG_SIZE.reach * crag.scale);
    });
  });

  it("reaches as high as each is drawn, so Milo can hop onto a low cactus and never stands on air", () => {
    cacti.forEach((cactus, i) => expect(top(named("cactus", i)), `cactus ${i}`).toBeCloseTo(cactus.y + CACTUS_SIZE[cactus.kind].height * cactus.scale, 6));
    palms.forEach((palm, i) => expect(top(named("palm", i)), `palm ${i}`).toBeCloseTo(palm.y + PALM_SIZE.height * palm.scale, 6));
    crags.forEach((crag, i) => expect(top(named("crag", i)), `crag ${i}`).toBeCloseTo(crag.y + CRAG_SIZE.height * crag.scale * crag.squash, 6));
    // The crags stand along the tops of the banks as walls, too tall to jump over.
    for (const [i, crag] of crags.entries()) expect(top(named("crag", i)) - crag.y, `crag ${i}`).toBeGreaterThan(HEAD);
  });
});
