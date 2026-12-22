import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { COMPASS } from "../compass";
import { slopeDegrees } from "../heights";
import { bendAt } from "../track";
import { CIRCUIT_TRACK, lapAlong, roadDistance, roadNearest } from "./circuit";
import { CANYON } from "./index";
import {
  BALLOON,
  BARREL_ARC,
  BAY_POSTS,
  BAY_SIGNS,
  BREEZE,
  BRIDGES,
  CHIMES,
  FLAGS,
  GANTRY_POSTS,
  GARAGE_HOUSE,
  GEMS,
  GIANT_CACTUS,
  HAY_WALL,
  HOME,
  HOUSES,
  KITS,
  KIT_DEN,
  KIT_PLACES,
  MAILBOXES,
  MESAS,
  MUSIC_BOX,
  NPCS,
  POST,
  RAMP,
  ROCK_ARCH,
  SIGNPOST,
  STARS,
  STEPS,
  TYRE_BOUNCERS,
  TYRE_WALLS,
  buildClearZones,
  supportHeight,
} from "./layout";
import {
  CANYON_BANKS,
  CAR_PARK,
  CIRCUIT,
  DUNES,
  FRIEND_SPOTS,
  JUMP_STRIP,
  KART_BAY,
  MAILBOX_ROOM,
  OASIS,
  PAVED,
  PIT_LANE,
  PODIUM,
  POST_OFFICE,
  SKITTLE_LANE,
  SPAWN,
  TYRES,
  jumpLineX,
  jumpPadX,
} from "./sites";
import { BASE_HEIGHT, pathDistance, terrainHeight } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** The road and the strip beside it that is kept clear. */
const CLEAR = CIRCUIT.halfWidth + CIRCUIT.verge;
/** How far a spot is from the nearest paved site: 0 inside one. */
const pavedDistance = (p: Spot) =>
  Math.min(...PAVED.map((r) => Math.hypot(Math.max(r.west - p.x, 0, p.x - r.east), Math.max(r.north - p.z, 0, p.z - r.south))));
const star = (id: string) => STARS.find((s) => s.id === `canyon-star-${id}`)!;
const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);

/** Everything that stands on the ground and is hard to the touch, with how far it reaches. */
const STANDING = [
  POST,
  GARAGE_HOUSE,
  GIANT_CACTUS,
  ...HOUSES,
  ...MAILBOXES,
  ...GANTRY_POSTS,
  ...ROCK_ARCH.feet,
  ...MESAS,
  ...HAY_WALL,
  ...BAY_SIGNS,
  ...BAY_POSTS,
  ...TYRE_WALLS,
  { ...HOME },
  { x: KIT_DEN.x, z: KIT_DEN.z, radius: KIT_DEN.radius },
  ...STEPS,
  ...TYRE_BOUNCERS.map((t) => ({ x: t.x, z: t.z, radius: t.capRadius })),
];

describe("the eight houses of Turbo Canyon", () => {
  it("has one house for each point of the compass, clockwise from north", () => {
    expect(HOUSES.map((h) => h.point)).toEqual([...COMPASS]);
    expect(new Set(HOUSES.map((h) => h.id)).size).toBe(8);
  });

  it("stands each house exactly in its direction from the post office, a real drive away", () => {
    HOUSES.forEach((house, i) => {
      // Degrees clockwise from north, where north is -z.
      const bearing = (Math.atan2(house.x - POST.x, -(house.z - POST.z)) * 180) / Math.PI;
      expect(((bearing - i * 45 + 540) % 360) - 180, house.point).toBeCloseTo(0, 6);
      expect(apart(house, POST), house.point).toBeGreaterThan(30);
    });
  });

  it("turns every door towards the post office, with the mailbox beside it", () => {
    HOUSES.forEach((house, i) => {
      const towards = Math.atan2(POST.x - house.x, POST.z - house.z);
      expect(Math.cos(house.yaw - towards), house.point).toBeCloseTo(1, 6);
      const box = MAILBOXES[i];
      expect(box.point).toBe(house.point);
      // In front of the house, on the post office's side of it, and a step clear of its wall.
      expect(apart(box, POST), house.point).toBeLessThan(apart(house, POST));
      expect(apart(box, house) - house.radius, house.point).toBeGreaterThan(0.6);
      expect(apart(box, house), house.point).toBeLessThan(5);
    });
  });

  it("keeps room for a kart to pull up at every mailbox: no stack of tyres there, and nothing scattered", () => {
    const zones = buildClearZones();
    for (const box of MAILBOXES) {
      expect(
        zones.some((zone) => apart(zone, box) < 1e-6 && zone.radius >= MAILBOX_ROOM),
        box.point,
      ).toBe(true);
      for (const stack of TYRE_WALLS) expect(apart(stack, box), box.point).toBeGreaterThanOrEqual(MAILBOX_ROOM);
    }
  });

  it("leaves dry, open ground round every mailbox for a kart to stop on", () => {
    for (const box of MAILBOXES) {
      for (let a = 0; a < 8; a++) {
        const p = { x: box.x + Math.cos((a * Math.PI) / 4) * 3.5, z: box.z + Math.sin((a * Math.PI) / 4) * 3.5 };
        expect(terrainHeight(p.x, p.z), box.point).toBeGreaterThan(0.8);
      }
      // Never on the road or a game's ground, where it would be driven into.
      expect(roadDistance(box.x, box.z) - box.radius, box.point).toBeGreaterThan(CLEAR);
      expect(pavedDistance(box) - box.radius, box.point).toBeGreaterThan(0);
    }
  });
});

describe("the buildings and the things that stand round the circuit", () => {
  it("stands the post office in the middle of the island, its door to the south", () => {
    expect(POST.x).toBe(POST_OFFICE.x);
    expect(POST.z).toBe(POST_OFFICE.z);
    expect(Math.cos(POST.yaw)).toBeCloseTo(1, 6);
  });

  it("opens the garage onto the pit lane, with the kart waiting outside it on a clear lane", () => {
    // The door looks north, at the pit lane.
    expect(Math.cos(GARAGE_HOUSE.yaw)).toBeCloseTo(-1, 6);
    expect(pavedDistance(KART_BAY)).toBe(0);
    expect(apart(KART_BAY, GARAGE_HOUSE) - GARAGE_HOUSE.radius).toBeGreaterThan(1.5);
    // Pointing east along the lane, with nothing in the way to its far end.
    expect(Math.sin(KART_BAY.yaw)).toBeCloseTo(1, 6);
    for (let x = KART_BAY.x; x <= PIT_LANE.east; x += 0.5) {
      for (const thing of [...STANDING, ...NPCS.map((n) => ({ x: n.x, z: n.z, radius: 0.8 }))]) {
        expect(apart({ x, z: KART_BAY.z }, thing) - thing.radius, `at ${x}`).toBeGreaterThan(1.5);
      }
    }
  });

  it("keeps everything hard off the road, its verges and the games' ground", () => {
    const belongs = new Set<unknown>([...HAY_WALL, ...BAY_SIGNS]);
    for (const thing of STANDING) {
      const what = `something at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`;
      expect(roadDistance(thing.x, thing.z, 40) - thing.radius, what).toBeGreaterThanOrEqual(CLEAR);
      if (!belongs.has(thing)) expect(pavedDistance(thing) - thing.radius, what).toBeGreaterThan(0);
    }
  });

  it("stands everything on the ground", () => {
    for (const thing of [POST, GARAGE_HOUSE, GIANT_CACTUS, ...HOUSES, ...MAILBOXES, ...GANTRY_POSTS, ...ROCK_ARCH.feet, ...MESAS, ...HAY_WALL, ...BAY_SIGNS, ...BAY_POSTS, ...TYRE_WALLS]) {
      expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
    }
  });

  it("puts a post of the start gantry either side of the start line", () => {
    expect(GANTRY_POSTS).toHaveLength(2);
    for (const post of GANTRY_POSTS) {
      const along = lapAlong(post.x, post.z);
      expect(Math.min(along, CIRCUIT_TRACK.length - along)).toBeLessThan(0.5);
    }
    expect(Math.sign(GANTRY_POSTS[0].z - 46)).toBe(-Math.sign(GANTRY_POSTS[1].z - 46));
    // The trail over the track passes beside the gantry, not through a post.
    for (const post of GANTRY_POSTS) expect(pathDistance(post.x, post.z)).toBeGreaterThan(3);
  });

  it("spans the mouth of the canyon with a rock arch, a foot on each bank", () => {
    expect(ROCK_ARCH.feet).toHaveLength(2);
    const [inner, outer] = CANYON_BANKS;
    const eastEnd = Math.max(...inner.ridge.map((p) => p.x), ...outer.ridge.map((p) => p.x));
    // Where the straight through the canyon begins, at the east end of the banks.
    expect(Math.abs(ROCK_ARCH.x - eastEnd)).toBeLessThan(3);
    expect(roadDistance(ROCK_ARCH.x, ROCK_ARCH.z)).toBeLessThan(0.1);
    for (const foot of ROCK_ARCH.feet) expect(terrainHeight(foot.x, foot.z)).toBeGreaterThan(BASE_HEIGHT + 0.05);
    // High enough for a kart in the air to pass under, and for the camera behind it.
    expect(ROCK_ARCH.height).toBeGreaterThan(6);
    expect(apart(ROCK_ARCH.feet[0], ROCK_ARCH.feet[1])).toBeGreaterThan(2 * CLEAR + 2);
  });

  it("rings the island with tall mesas, out of the way of everything", () => {
    expect(MESAS.length).toBeGreaterThanOrEqual(5);
    const quarters = new Set(MESAS.map((m) => Math.floor(((Math.atan2(m.z, m.x) + Math.PI) / (Math.PI / 2)) % 4)));
    expect(quarters.size).toBe(4);
    for (const mesa of MESAS) {
      expect(Math.hypot(mesa.x, mesa.z) - mesa.radius, mesa.id).toBeGreaterThan(78);
      expect(mesa.height, mesa.id).toBeGreaterThan(10);
      for (const place of [...HOUSES, ...MAILBOXES, ...STARS, ...GEMS, ...KITS, ...FLAGS]) {
        expect(apart(mesa, place) - mesa.radius, mesa.id).toBeGreaterThan(4);
      }
    }
  });

  it("stacks tyres round the outside of the bends, and nowhere else", () => {
    expect(TYRE_WALLS.length).toBeGreaterThan(40);
    expect(TYRE_WALLS.length).toBeLessThan(160);
    for (const stack of TYRE_WALLS) {
      const along = lapAlong(stack.x, stack.z);
      const bend = bendAt(CIRCUIT_TRACK, along);
      const what = `the stack at ${stack.x.toFixed(1)}, ${stack.z.toFixed(1)}`;
      expect(Math.abs(bend), what).toBeGreaterThan(1 / 34);
      // A bend to the right has its outside on the left, where the side is negative.
      expect(Math.sign(roadNearest(stack.x, stack.z, 16)!.side), what).toBe(-Math.sign(bend));
      // No stack stands on its own.
      expect(TYRE_WALLS.some((other) => other !== stack && apart(other, stack) < 4.5), what).toBe(true);
      const near = roadDistance(stack.x, stack.z);
      expect(near - stack.radius, what).toBeGreaterThanOrEqual(CLEAR);
      expect(near, what).toBeLessThan(CLEAR + 1.5);
      // No stack blocks a trail, a mailbox or a house.
      expect(pathDistance(stack.x, stack.z), what).toBeGreaterThan(2.5);
      for (const box of MAILBOXES) expect(apart(stack, box), what).toBeGreaterThan(5);
    }
  });

  it("builds a wall of hay bales behind the skittles, and a numbered sign behind every parking bay", () => {
    for (const bale of HAY_WALL) expect(bale.x - bale.radius).toBeGreaterThanOrEqual(SKITTLE_LANE.east - 0.01);
    const zs = HAY_WALL.map((b) => b.z);
    expect(Math.min(...zs)).toBeLessThan(SKITTLE_LANE.z - SKITTLE_LANE.halfWidth + 1.5);
    expect(Math.max(...zs)).toBeGreaterThan(SKITTLE_LANE.z + SKITTLE_LANE.halfWidth - 1.5);
    expect(BAY_SIGNS.map((s) => s.bay)).toEqual([1, 2, 3, 4, 5]);
    BAY_SIGNS.forEach((sign, i) => {
      expect(sign.x).toBeCloseTo(CAR_PARK.x + (i - 2) * CAR_PARK.bayWidth, 6);
      expect(sign.z).toBeLessThan(CAR_PARK.back);
    });
  });

  it("closes the back of the parking bays with short posts: one on every line between two bays and one at each end, in a row with the signs", () => {
    expect(BAY_POSTS).toHaveLength(CAR_PARK.bays + 1);
    BAY_POSTS.forEach((post, i) => {
      expect(post.x).toBeCloseTo(CAR_PARK.x + (i - CAR_PARK.bays / 2) * CAR_PARK.bayWidth, 6);
      expect(post.z).toBeCloseTo(BAY_SIGNS[0].z, 6);
      expect(post.radius).toBeCloseTo(BAY_SIGNS[0].radius, 6);
    });
    // Along the row a post and a sign take turns, half a bay apart: Milo walks between them, and nothing much wider does.
    const row = [...BAY_POSTS, ...BAY_SIGNS].sort((a, b) => a.x - b.x);
    expect(row.map((thing) => BAY_POSTS.includes(thing))).toEqual(row.map((_, i) => i % 2 === 0));
    for (let i = 1; i < row.length; i++) {
      const gap = row[i].x - row[i - 1].x - row[i].radius - row[i - 1].radius;
      expect(gap, `gap ${i}`).toBeCloseTo(CAR_PARK.bayWidth / 2 - 2 * BAY_SIGNS[0].radius, 6);
      expect(gap, `gap ${i}`).toBeGreaterThan(2 * PLAYER.radius + 0.3);
      expect(gap, `gap ${i}`).toBeLessThan(1.4);
    }
  });
});

describe("things to climb, bounce on and jump off in Turbo Canyon", () => {
  it("builds a winners' podium of three blocks, first place in the middle and highest", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["canyon-podium-3", "canyon-podium-2", "canyon-podium-1"]);
    const [third, second, first] = STEPS;
    expect(first.x).toBe(PODIUM.x);
    expect(first.z).toBe(PODIUM.z);
    expect(first.height).toBeGreaterThan(second.height);
    expect(second.height).toBeGreaterThan(third.height);
    // Second and third stand right beside first, one on each side.
    for (const block of [second, third]) expect(apart(block, first) - block.radius - first.radius).toBeLessThan(0.15);
    expect(Math.sign(second.x - first.x)).toBe(-Math.sign(third.x - first.x));
    // Every hop a child might try is one Milo can make.
    expect(third.height).toBeLessThan(jumpHeight * 0.75);
    expect(second.height).toBeLessThan(jumpHeight * 0.75);
    expect(first.height - third.height).toBeLessThan(jumpHeight * 0.75);
    expect(supportHeight(first.x, first.z)).toBeCloseTo(first.y + first.height, 6);
  });

  it("lays a big tyre to bounce on at each of its two places, on level ground", () => {
    expect(TYRE_BOUNCERS).toHaveLength(TYRES.length);
    TYRE_BOUNCERS.forEach((tyre, i) => {
      expect(tyre.x).toBe(TYRES[i].x);
      expect(tyre.z).toBe(TYRES[i].z);
      expect(tyre.y).toBeCloseTo(BASE_HEIGHT, 6);
      expect(slopeDegrees(terrainHeight, tyre.x, tyre.z)).toBeLessThan(1);
    });
  });

  it("builds the jump ramp across the strip: level with the ground at its foot, and as high as it should be at its lip", () => {
    expect(BRIDGES).toEqual([RAMP]);
    expect(RAMP.width).toBeCloseTo(JUMP_STRIP.halfWidth * 2, 6);
    const foot = JUMP_STRIP.lip - JUMP_STRIP.rampLength;
    expect(supportHeight(foot + 0.01, JUMP_STRIP.z) - BASE_HEIGHT).toBeLessThan(0.1);
    expect(supportHeight(JUMP_STRIP.lip - 0.01, JUMP_STRIP.z) - BASE_HEIGHT).toBeGreaterThan(JUMP_STRIP.rampHeight - 0.02);
    expect(supportHeight(JUMP_STRIP.lip - 0.01, JUMP_STRIP.z) - BASE_HEIGHT).toBeLessThan(JUMP_STRIP.rampHeight + 0.1);
    // Past the lip, and before the foot, there is only the ground.
    expect(supportHeight(JUMP_STRIP.lip + 0.05, JUMP_STRIP.z)).toBeCloseTo(BASE_HEIGHT, 6);
    expect(supportHeight(foot - 0.05, JUMP_STRIP.z)).toBeCloseTo(BASE_HEIGHT, 6);
    // It rises steadily, so a kart goes up it without a bump.
    const half = supportHeight(JUMP_STRIP.lip - JUMP_STRIP.rampLength / 2, JUMP_STRIP.z + 2) - BASE_HEIGHT;
    expect(half).toBeGreaterThan(JUMP_STRIP.rampHeight * 0.4);
    expect(half).toBeLessThan(JUMP_STRIP.rampHeight * 0.65);
  });

  it("paints ten start lines behind the ramp, counted back from it in even steps, on level paved ground", () => {
    const lines = Array.from({ length: JUMP_STRIP.count }, (_, i) => jumpLineX(i + 1));
    expect(JUMP_STRIP.lip - lines[0]).toBeCloseTo(JUMP_STRIP.lineStart, 6);
    for (let i = 1; i < lines.length; i++) expect(lines[i - 1] - lines[i], `line ${i + 1}`).toBeCloseTo(JUMP_STRIP.lineGap, 6);
    // Far enough apart to see which line a kart stands on.
    expect(JUMP_STRIP.lineGap).toBeGreaterThan(1.9);
    // A kart on the first line is well clear of the foot of the ramp, and one on the last still has the strip behind it.
    expect(JUMP_STRIP.lip - JUMP_STRIP.rampLength - lines[0]).toBeGreaterThan(3);
    expect(lines[lines.length - 1] - JUMP_STRIP.west).toBeGreaterThan(4);
    for (const x of lines) {
      expect(supportHeight(x, JUMP_STRIP.z), `line at ${x}`).toBeCloseTo(BASE_HEIGHT, 6);
      expect(pavedDistance({ x, z: JUMP_STRIP.z }), `line at ${x}`).toBe(0);
    }
  });

  it("lays ten landing pads end to end past the ramp, on level paved ground, with room to roll out after the last", () => {
    const pads = Array.from({ length: JUMP_STRIP.count }, (_, i) => jumpPadX(i + 1));
    // The first begins a good jump past the lip, and each of the others where the one before ends.
    expect(pads[0] - JUMP_STRIP.padLength / 2 - JUMP_STRIP.lip).toBeCloseTo(JUMP_STRIP.padStart, 6);
    for (let i = 1; i < pads.length; i++) expect(pads[i] - pads[i - 1], `pad ${i + 1}`).toBeCloseTo(JUMP_STRIP.padLength, 6);
    expect(JUMP_STRIP.padStart).toBeGreaterThan(6);
    // A pad is longer than a kart, so there is no doubt which one it has come down on.
    expect(JUMP_STRIP.padLength).toBeGreaterThan(2);
    expect(JUMP_STRIP.east - (pads[pads.length - 1] + JUMP_STRIP.padLength / 2)).toBeGreaterThan(6);
    for (const x of pads) {
      expect(supportHeight(x, JUMP_STRIP.z), `pad at ${x}`).toBeCloseTo(BASE_HEIGHT, 6);
      expect(pavedDistance({ x, z: JUMP_STRIP.z }), `pad at ${x}`).toBe(0);
    }
  });
});

describe("the stars of Turbo Canyon", () => {
  it("puts four stars on the road, to be driven through", () => {
    for (const id of ["canyon", "arch", "s-bend", "east-straight"]) {
      const s = star(id);
      expect(roadDistance(s.x, s.z), id).toBeLessThan(0.5);
      // Low enough for Milo to pick up sitting in his kart.
      expect(s.y - terrainHeight(s.x, s.z), id).toBeLessThan(1.3);
    }
    expect(apart(star("arch"), ROCK_ARCH)).toBeLessThan(0.5);
    expect(Math.abs(star("canyon").x)).toBeLessThan(10);
  });

  it("hangs one star in the air past the jump ramp, for a kart that flies off it", () => {
    const s = star("jump");
    expect(s.ride).toBe("driving");
    expect(STARS.filter((other) => other.ride)).toEqual([s]);
    expect(Math.abs(s.z - JUMP_STRIP.z)).toBeLessThan(0.01);
    expect(s.x - JUMP_STRIP.lip).toBeGreaterThan(2);
    expect(s.x - JUMP_STRIP.lip).toBeLessThan(6);
    // Out of reach of a jump from the ground below it: the middle of Milo never gets close enough.
    expect(s.y - (BASE_HEIGHT + PLAYER.centerHeight + jumpHeight)).toBeGreaterThan(PLAYER.collectRadius);
    // A child who would rather not drive can still get it, with a running jump off the lip of the ramp.
    const lipTop = supportHeight(JUMP_STRIP.lip - 0.01, JUMP_STRIP.z);
    let nearest = Infinity;
    for (let t = 0; t < 1.2; t += 0.01) {
      const x = JUMP_STRIP.lip + PLAYER.runSpeed * t;
      const y = lipTop + PLAYER.centerHeight + PLAYER.jumpSpeed * t - (PLAYER.gravity * t * t) / 2;
      nearest = Math.min(nearest, Math.hypot(x - s.x, y - s.y));
    }
    expect(nearest).toBeLessThan(PLAYER.collectRadius * 0.95);
  });

  it("puts a star on each of the three dunes worth climbing, and one up on the canyon wall", () => {
    for (const [id, dune] of [["dune-east", "dune-south-east"], ["dune-west", "dune-south-west"], ["last-bend", "dune-last-bend"]] as const) {
      const top = DUNES.find((d) => d.id === dune)!;
      expect(apart(star(id), top), id).toBeLessThan(0.5);
    }
    const wall = star("wall");
    expect(terrainHeight(wall.x, wall.z)).toBeGreaterThan(BASE_HEIGHT + 3);
  });

  it("floats one star over the middle of the oasis pool, one in the hairpin and one in the ring of barrels", () => {
    expect(apart(star("oasis"), OASIS)).toBeLessThan(0.5);
    expect(terrainHeight(star("oasis").x, star("oasis").z)).toBeLessThan(0);
    // The hairpin goes all the way round its star.
    const hairpin = star("hairpin");
    expect(roadDistance(hairpin.x, hairpin.z, 30)).toBeGreaterThan(CLEAR + 2);
    expect(roadDistance(hairpin.x, hairpin.z, 30)).toBeLessThan(12);
    expect(apart(star("barrels"), BARREL_ARC)).toBeLessThan(0.5);
  });

  it("puts a star on top of the podium and one above each big tyre", () => {
    const first = STEPS[STEPS.length - 1];
    expect(apart(star("podium"), first)).toBeLessThan(0.1);
    expect(apart(star("tyre-village"), TYRE_BOUNCERS[0])).toBeLessThan(0.1);
    expect(apart(star("tyre-lane"), TYRE_BOUNCERS[1])).toBeLessThan(0.1);
  });

  it("keeps every star clear of anything hard, and every star on foot off the games' ground", () => {
    const onPurpose = new Set(["canyon-star-pads", "canyon-star-jump", "canyon-star-podium", "canyon-star-tyre-village", "canyon-star-tyre-lane"]);
    for (const s of STARS) {
      if (onPurpose.has(s.id)) continue;
      for (const thing of STANDING) expect(apart(s, thing) - thing.radius, s.id).toBeGreaterThan(1.2);
      expect(pavedDistance(s), s.id).toBeGreaterThan(1);
    }
    // The last landing pad has a star on it: a prize for the longest jump.
    const pads = star("pads");
    expect(pads.x).toBeCloseTo(jumpPadX(JUMP_STRIP.count), 6);
    expect(pads.z).toBeCloseTo(JUMP_STRIP.z, 6);
  });
});

describe("gems, kits, flags, barrels and friends in Turbo Canyon", () => {
  it("hides no gem on the road, on a game's ground or inside anything", () => {
    for (const gem of GEMS) {
      expect(roadDistance(gem.x, gem.z, 30), gem.id).toBeGreaterThan(CLEAR);
      expect(pavedDistance(gem), gem.id).toBeGreaterThan(0.5);
      for (const thing of STANDING) expect(apart(gem, thing) - thing.radius, gem.id).toBeGreaterThan(0.9);
    }
  });

  it("tucks each gem behind the thing its hint names", () => {
    const gem = (id: string) => GEMS.find((g) => g.id === `canyon-gem-${id}`)!;
    // Behind the caravan: further from where Milo starts than the caravan is.
    expect(apart(gem("caravan"), SPAWN)).toBeGreaterThan(apart(HOME, SPAWN) + HOME.radius);
    expect(apart(gem("caravan"), HOME) - HOME.radius).toBeLessThan(3);
    expect(apart(gem("garage"), GARAGE_HOUSE) - GARAGE_HOUSE.radius).toBeLessThan(3);
    // Behind the post office: on the north side, away from its door.
    expect(gem("post").z).toBeLessThan(POST.z - 2);
    expect(apart(gem("post"), POST) - POST.radius).toBeLessThan(3);
    expect(apart(gem("oasis"), OASIS)).toBeLessThan(OASIS.radius + OASIS.shore + 2);
    expect(terrainHeight(gem("oasis").x, gem("oasis").z)).toBeGreaterThan(0.8);
    expect(gem("hay").x).toBeGreaterThan(Math.max(...HAY_WALL.map((b) => b.x + b.radius)));
    expect(terrainHeight(gem("wall").x, gem("wall").z)).toBeGreaterThan(BASE_HEIGHT + 3);
    const west = HOUSES[COMPASS.indexOf("west")];
    expect(apart(gem("west"), POST)).toBeGreaterThan(apart(west, POST) + west.radius);
    expect(gem("jump").x).toBeLessThan(JUMP_STRIP.west);
  });

  it("hides the five kits far apart, never where a kart races or a game is played", () => {
    expect(KITS).toHaveLength(5);
    for (const [i, kit] of KITS.entries()) {
      expect(roadDistance(kit.x, kit.z, 30), kit.id).toBeGreaterThan(CLEAR + 2);
      expect(pavedDistance(kit), kit.id).toBeGreaterThan(2);
      for (const thing of STANDING) expect(apart(kit, thing) - thing.radius, kit.id).toBeGreaterThan(1);
      for (const other of KITS.slice(i + 1)) expect(apart(kit, other), `${kit.id} vs ${other.id}`).toBeGreaterThan(25);
    }
  });

  it("digs the kits' den beside Juno, with a place in it for each kit", () => {
    const juno = NPCS.find((n) => n.id === "juno")!;
    expect(apart(KIT_DEN, juno)).toBeGreaterThan(1.8);
    expect(apart(KIT_DEN, juno)).toBeLessThan(4);
    expect(KIT_PLACES).toHaveLength(KITS.length);
    for (const place of KIT_PLACES) {
      expect(apart(place, KIT_DEN)).toBeLessThan(KIT_DEN.radius);
      expect(terrainHeight(place.x, place.z)).toBeCloseTo(BASE_HEIGHT, 6);
    }
    expect(pathDistance(KIT_DEN.x, KIT_DEN.z) - KIT_DEN.radius).toBeGreaterThan(0.2);
  });

  it("blows one breeze over the whole island, so every flag flies the same way: out of the south-west, as on a shore", () => {
    expect(CANYON.job.breeze).toBe(BREEZE);
    // It blows towards (sin, cos): to the east, which is +x, and to the north, which is -z.
    expect(Math.sin(BREEZE)).toBeGreaterThan(0.5);
    expect(Math.cos(BREEZE)).toBeLessThan(-0.5);
    // No flag flies out over the road or over a painted game ground.
    for (const flag of FLAGS) {
      const end = { x: flag.x + Math.sin(BREEZE), z: flag.z + Math.cos(BREEZE) };
      expect(roadDistance(end.x, end.z, 30), flag.id).toBeGreaterThan(CLEAR);
      expect(pavedDistance(end), flag.id).toBeGreaterThan(0.5);
    }
  });

  it("plants every flag beside the circuit: near the road, never on it", () => {
    expect(FLAGS).toHaveLength(6);
    for (const flag of FLAGS) {
      const near = roadDistance(flag.x, flag.z, 30);
      expect(near, flag.id).toBeGreaterThan(CLEAR + 1.5);
      expect(near, flag.id).toBeLessThan(14);
      expect(pavedDistance(flag), flag.id).toBeGreaterThan(1.5);
    }
  });

  it("stands the barrels on an arc open to the east, where Milo comes from, lowest note on his left", () => {
    expect(CHIMES).toHaveLength(8);
    for (const barrel of CHIMES) {
      expect(apart(barrel, BARREL_ARC), barrel.id).toBeCloseTo(BARREL_ARC.radius, 6);
      expect(barrel.x, barrel.id).toBeLessThanOrEqual(BARREL_ARC.x + 0.001);
    }
    // Facing west, south is on the left.
    expect(CHIMES[0].z).toBeGreaterThan(CHIMES[7].z);
    expect(MUSIC_BOX.x).toBeGreaterThan(BARREL_ARC.x);
    expect(Math.sin(MUSIC_BOX.yaw)).toBeCloseTo(1, 6);
  });

  it("stands each friend at their place, looking at where Milo walks up", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["juno", "zola", "ozzie", "roxy", "humphrey", "daisy", "arlo"]);
    for (const npc of NPCS) {
      const spot = FRIEND_SPOTS[npc.id as keyof typeof FRIEND_SPOTS];
      expect(npc.x).toBe(spot.x);
      expect(npc.z).toBe(spot.z);
      expect(npc.stage).toBeUndefined();
      // Off the road and off every game's ground, out of the way of the karts.
      expect(roadDistance(npc.x, npc.z, 30), npc.id).toBeGreaterThan(CLEAR + 1);
      expect(pavedDistance(npc), npc.id).toBeGreaterThan(0.4);
      // A step along the way they face is nearer a trail than they are, or on one.
      const ahead = { x: npc.x + Math.sin(npc.yaw) * 2, z: npc.z + Math.cos(npc.yaw) * 2 };
      expect(pathDistance(ahead.x, ahead.z), npc.id).toBeLessThan(Math.max(1.2, pathDistance(npc.x, npc.z)));
    }
  });

  it("parks the caravan, the signpost and the balloon in the village, off the pit lane", () => {
    for (const place of [HOME, SIGNPOST, BALLOON]) {
      expect(place.y).toBeCloseTo(terrainHeight(place.x, place.z), 6);
      expect(place.z).toBeGreaterThan(PIT_LANE.south + 2);
    }
    // The caravan's door looks at where Milo starts.
    expect(Math.cos(HOME.yaw - Math.atan2(SPAWN.x - HOME.x, SPAWN.z - HOME.z))).toBeCloseTo(1, 6);
  });
});

describe("the ground kept clear of cacti and rocks in Turbo Canyon", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, margin = 0) => zones.some((zone) => apart(zone, p) + margin <= zone.radius);

  it("keeps the whole circuit clear, verges and all", () => {
    for (let along = 0; along < CIRCUIT_TRACK.length; along += 1.5) {
      const i = Math.min(CIRCUIT_TRACK.xs.length - 1, Math.round(along));
      expect(covered({ x: CIRCUIT_TRACK.xs[i], z: CIRCUIT_TRACK.zs[i] }, CLEAR), `at ${along}`).toBe(true);
    }
  });

  it("keeps every game's ground clear, and the pit lane", () => {
    for (const rect of PAVED) {
      for (let x = rect.west; x <= rect.east; x += 1) {
        for (let z = rect.north; z <= rect.south; z += 1) expect(covered({ x, z }, 1), `${x},${z}`).toBe(true);
      }
    }
  });

  it("keeps the start, every find and every building clear", () => {
    expect(covered(SPAWN, 5)).toBe(true);
    for (const s of STARS) expect(covered(s, 2), s.id).toBe(true);
    for (const g of GEMS) expect(covered(g, 1.5), g.id).toBe(true);
    for (const k of KITS) expect(covered(k, 2), k.id).toBe(true);
    for (const f of FLAGS) expect(covered(f, 3.5), f.id).toBe(true);
    for (const c of CHIMES) expect(covered(c, 1.5), c.id).toBe(true);
    for (const thing of STANDING) expect(covered(thing, thing.radius + 1), `something at ${thing.x}, ${thing.z}`).toBe(true);
    for (const npc of NPCS) expect(covered(npc, 3), npc.id).toBe(true);
    // The pool of the oasis and its shore.
    expect(covered(OASIS, OASIS.radius + 1)).toBe(true);
  });
});
