import { describe, expect, it } from "vitest";
import { CHIMES, HOME, JOEY_BEDS, MUSIC_BOX, NPCS, SIGNPOST } from "./layout";
import { BORDER, COURTS, courtDistance, pavedDistance, yardDistance, YARDS } from "./paving";
import { BAY, BEAM_COURT, GAME_ROOMS, GEAR_BOARD, GLASS_GARDEN_SITE, HANGAR_SITE, HILL, LETTER_HOUSE_SITE, PARK_GEAR_SITE, PATHS, ROBOT_YARD, SORT_BELT, SORTING_SITE, SPAWN, SQUARE_SITE, TOWER_SITE } from "./sites";
import { TUBE_STOPS } from "./tube";

describe("what is paved in Cogwheel City", () => {
  it("is every street, the square, the two courts, and everywhere a child is asked to stand", () => {
    const paved: [string, number, number][] = [
      ...PATHS.flatMap(({ points }, i) => points.map((p) => [`street ${i}`, p.x, p.z] as [string, number, number])),
      ["the start", SPAWN.x, SPAWN.z],
      ["the square", SQUARE_SITE.x, SQUARE_SITE.z],
      ["before Gordon's board", GEAR_BOARD.x, GEAR_BOARD.z + 1.4],
      ["before the belt's gate", SORT_BELT.gate, SORT_BELT.z + 1.4],
      ["before the belt's far end", SORT_BELT.from, SORT_BELT.z + 1.4],
      ["beside the belt's gate, where Milo stands", SORT_BELT.gate - 3.5, SORT_BELT.z],
      ["the door of the Sorting House", SORTING_SITE.x - 2.75, SORTING_SITE.z + 3.9],
      ["behind the belt", SORT_BELT.from - 1, SORT_BELT.z - 2],
      ["the robots' yard", ROBOT_YARD.x, ROBOT_YARD.z],
      ["the light's court", BEAM_COURT.x, BEAM_COURT.z],
      ["the tower's door", TOWER_SITE.x, TOWER_SITE.z + TOWER_SITE.radius + 0.6],
      ["the music box", MUSIC_BOX.x, MUSIC_BOX.z],
      ...CHIMES.map((chime, i) => [`cog ${i}`, chime.x, chime.z] as [string, number, number]),
      ["the big flat gear", PARK_GEAR_SITE.x, PARK_GEAR_SITE.z],
      ["the front of the Letter House", LETTER_HOUSE_SITE.x + 3.4, LETTER_HOUSE_SITE.z],
      ["the foot of the letter tube", TUBE_STOPS.bottom.x, TUBE_STOPS.bottom.z],
      ...GAME_ROOMS.map((room) => [`the room for ${room.what}`, room.x, room.z] as [string, number, number]),
    ];
    for (const [what, x, z] of paved) expect(pavedDistance(x, z), what).toBeLessThan(0);
    // A child can walk over stones from the start to the round door of the Copper Pot, and from each yard to a street.
    for (let out = HOME.radius + 0.4; out < HOME.radius + 3; out += 0.2) {
      const [x, z] = [HOME.x + Math.sin(HOME.yaw) * out, HOME.z + Math.cos(HOME.yaw) * out];
      expect(pavedDistance(x, z), `${out.toFixed(1)} m out from the round door`).toBeLessThan(0);
    }
  });

  it("joins every yard to a street or to another yard, but for the two south of the race road: under the glass, and before the hangar", () => {
    const middle = (yard: (typeof YARDS)[number]) => ("radius" in yard ? yard : { x: (yard.west + yard.east) / 2, z: (yard.north + yard.south) / 2 });
    const alone = YARDS.filter((yard) => {
      const at = middle(yard);
      const reach = "radius" in yard ? yard.radius : Math.hypot(yard.east - yard.west, yard.south - yard.north) / 2;
      // Round its edge, and a little way out from it, something else is paved.
      for (let a = 0; a < 72; a++) {
        for (let out = 0; out < reach + 1; out += 0.25) {
          const [x, z] = [at.x + Math.cos((a * Math.PI) / 36) * out, at.z + Math.sin((a * Math.PI) / 36) * out];
          const edge = yardDistance(yard, x, z);
          if (edge < 0 || edge > 0.4) continue;
          const others = Math.min(courtDistance(x, z), ...YARDS.filter((other) => other !== yard).map((other) => yardDistance(other, x, z)));
          if (Math.min(others, pathOnly(x, z)) < 0) return false;
        }
      }
      return true;
    });
    expect(alone.map((yard) => [Math.round(middle(yard).x), Math.round(middle(yard).z)])).toEqual([
      [Math.round(GLASS_GARDEN_SITE.x), Math.round(GLASS_GARDEN_SITE.z)],
      [Math.round(HANGAR_SITE.x), 59],
    ]);
  });

  it("measures from the edge: less than nothing inside, and the plain distance outside, round a corner too", () => {
    expect(yardDistance({ x: 2, z: 3, radius: 1.5 }, 2, 3)).toBeCloseTo(-1.5);
    expect(yardDistance({ x: 2, z: 3, radius: 1.5 }, 6, 6)).toBeCloseTo(3.5);
    const yard = { west: -2, east: 4, north: 1, south: 9 };
    expect(yardDistance(yard, 0, 5)).toBeCloseTo(-2);
    expect(yardDistance(yard, 7, 5)).toBeCloseTo(3);
    expect(yardDistance(yard, 1, -1)).toBeCloseTo(2);
    expect(yardDistance(yard, 7, 13)).toBeCloseTo(5);
    expect(courtDistance(COURTS.light.x + COURTS.light.halfX + 2, COURTS.light.z)).toBeCloseTo(2);
    expect(COURTS.light.halfX).toBeCloseTo(BEAM_COURT.halfX + BORDER);
    expect(COURTS.robots.halfX * 2).toBeCloseTo(ROBOT_YARD.cols * ROBOT_YARD.tile + BORDER * 2);
  });

  it("leaves the parks green: the friends out on the grass, the hill, and most of the island", () => {
    expect(pavedDistance(HILL.x, HILL.z)).toBeGreaterThan(4);
    for (const bed of JOEY_BEDS) expect(Number.isFinite(pavedDistance(bed.x, bed.z))).toBe(true);
    expect(NPCS.filter((friend) => pavedDistance(friend.x, friend.z) > 0).length).toBeGreaterThan(3);
    expect(pavedDistance(SIGNPOST.x, SIGNPOST.z)).toBeGreaterThan(-0.4);
    expect(pavedDistance(BAY.x, BAY.z)).toBeGreaterThan(1);
    let stones = 0;
    let all = 0;
    for (let x = -60; x <= 60; x += 2) for (let z = -60; z <= 60; z += 2) {
      all += 1;
      if (pavedDistance(x, z) < 0) stones += 1;
    }
    expect(stones / all).toBeGreaterThan(0.1);
    expect(stones / all).toBeLessThan(0.3);
  });
});

/** How far a point is from the edge of the nearest street or of the square. */
function pathOnly(x: number, z: number): number {
  let best = Math.hypot(x - SQUARE_SITE.x, z - SQUARE_SITE.z) - SQUARE_SITE.radius;
  for (const { points, half } of PATHS) {
    const [a, b] = points;
    const along = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
    best = Math.min(best, Math.hypot(x - a.x - (b.x - a.x) * along, z - a.z - (b.z - a.z) * along) - half);
  }
  return best;
}
