import { describe, expect, it } from "vitest";
import { CACTUS_TINTS, TUFT_TINTS } from "@/game/world/canyon/scenery";
import { HOUSES } from "@/game/world/canyon/sites";
import { COMPASS } from "@/game/world/compass";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart, blueness, lightness, seen, strength } from "@/test/colours";
import { MUSIC_BOX_COLOURS, MUSIC_GOLD } from "../../lib/palette";
import { ADOBE, CACTUS, CARAVAN, DEN, GAME_PIECES, GROUND, HOUSE_COLOURS, JACKRABBIT, KART_TRIM, KARTS, LIGHT, MEERKAT, PALM, POST_PAINT, ROAD, ROCKS, SKY, STRATA, TORTOISE, TRACK, TUFTS, WATER, WORKSHOP } from "./palette";

const SANDS = ["sand", "sandLight", "sandDeep"] as const;

describe("the ground of Turbo Canyon", () => {
  it("is warm red sand: bright, strong in colour and nowhere near blue", () => {
    for (const sand of SANDS) {
      expect(lightness(GROUND[sand]), sand).toBeGreaterThan(0.7);
      expect(strength(GROUND[sand]), sand).toBeGreaterThan(0.09);
      expect(blueness(GROUND[sand]), sand).toBeLessThan(-0.08);
    }
    expect(lightness(GROUND.sandLight)).toBeGreaterThan(lightness(GROUND.sand));
    expect(lightness(GROUND.sandDeep)).toBeLessThan(lightness(GROUND.sand));
    // Patches, not stripes: the three sands are near enough to belong together.
    expect(apart(GROUND.sandLight, GROUND.sandDeep)).toBeLessThan(0.12);
  });

  it("shows the road from far away: dark and cool on the warm sand", () => {
    for (const sand of SANDS) expect(apart(GROUND.tarmac, GROUND[sand]), sand).toBeGreaterThan(0.24);
    expect(lightness(GROUND.tarmac)).toBeLessThan(0.56);
    expect(strength(GROUND.tarmac)).toBeLessThan(0.05);
  });

  it("shows its trails plainly: pale packed sand on the red desert", () => {
    for (const sand of SANDS) expect(apart(GROUND.trail, GROUND[sand]), sand).toBeGreaterThan(0.09);
    expect(lightness(GROUND.trail)).toBeGreaterThan(0.88);
    expect(apart(GROUND.trail, GROUND.tarmac)).toBeGreaterThan(0.3);
  });

  it("builds the canyon's banks of red rock, darker than any sand, in two shades", () => {
    for (const rock of ["rock", "rockDark"] as const) {
      for (const sand of SANDS) {
        expect(apart(GROUND[rock], GROUND[sand]), `${rock} and ${sand}`).toBeGreaterThan(0.11);
        expect(lightness(GROUND[rock]), rock).toBeLessThan(lightness(GROUND[sand]) - 0.08);
      }
      expect(apart(GROUND[rock], GROUND.tarmac), rock).toBeGreaterThan(0.12);
    }
    expect(apart(GROUND.rock, GROUND.rockDark)).toBeGreaterThan(0.06);
    expect(lightness(GROUND.rockDark)).toBeLessThan(lightness(GROUND.rock));
  });

  it("shades the sand in a deeper, cooler sand that is neither rock nor road", () => {
    expect(lightness(GROUND.sandShade)).toBeLessThan(lightness(GROUND.sandDeep) - 0.04);
    expect(blueness(GROUND.sandShade)).toBeGreaterThan(blueness(GROUND.sand));
    for (const other of ["rock", "rockDark", "tarmac"] as const) expect(apart(GROUND.sandShade, GROUND[other]), other).toBeGreaterThan(0.07);
  });

  it("grows green round the oasis, plain on the sand, over a turquoise pool", () => {
    for (const sand of SANDS) expect(apart(GROUND.oasis, GROUND[sand]), sand).toBeGreaterThan(0.14);
    expect(apart(GROUND.poolBed, GROUND.oasis)).toBeGreaterThan(0.1);
    expect(blueness(GROUND.poolBed)).toBeGreaterThan(0);
    expect(apart(GROUND.poolBed, WATER.shallow)).toBeLessThan(0.1);
  });

  it("pales to a beach by the sea, and turns as blue as the water where it goes under, so no edge shows", () => {
    for (const sand of SANDS) expect(lightness(GROUND.shore)).toBeGreaterThan(lightness(GROUND[sand]) + 0.08);
    expect(lightness(GROUND.wetShore)).toBeLessThan(lightness(GROUND.shore));
    expect(apart(GROUND.seaBed, WATER.deep)).toBeLessThan(0.06);
  });
});

describe("the sky of Turbo Canyon", () => {
  it("is a deep desert blue overhead, paling to a warm haze at the horizon, where far things melt away", () => {
    expect(lightness(SKY.top)).toBeLessThan(lightness(SKY.middle));
    expect(lightness(SKY.middle)).toBeLessThan(lightness(SKY.horizon));
    expect(blueness(SKY.top)).toBeGreaterThan(0.12);
    // Warm, not blue, low down: the heat of the desert.
    expect(blueness(SKY.horizon)).toBeLessThan(0);
    expect(SKY.fog).toBe(SKY.horizon);
  });

  it("shows the red rock of the mesas and the sand of the dunes against it", () => {
    for (const sky of [SKY.middle, SKY.horizon]) {
      for (const ground of ["rock", "rockDark", "sand", "sandDeep"] as const) expect(apart(GROUND[ground], sky), `${ground} on ${sky}`).toBeGreaterThan(0.15);
    }
  });

  it("lights the desert with a warm sun, a blue sky above and red sand throwing warmth back up", () => {
    expect(blueness(LIGHT.sun)).toBeLessThan(0);
    expect(lightness(LIGHT.sun)).toBeGreaterThan(0.93);
    expect(blueness(LIGHT.skyBounce)).toBeGreaterThan(0);
    expect(blueness(LIGHT.groundBounce)).toBeLessThan(-0.04);
  });
});

describe("the paint on the roads of Turbo Canyon", () => {
  it("is laid on the same tarmac as the ground under it, so no seam shows where the two meet", () => {
    expect(ROAD.tarmac).toBe(GROUND.tarmac);
  });

  it("draws its lines in white and its kerbs in red and white, plain on the tarmac", () => {
    expect(apart(ROAD.line, ROAD.tarmac)).toBeGreaterThan(0.4);
    expect(lightness(ROAD.line)).toBeGreaterThan(0.95);
    expect(apart(ROAD.kerbRed, ROAD.tarmac)).toBeGreaterThan(0.18);
    expect(strength(ROAD.kerbRed)).toBeGreaterThan(0.15);
    expect(apart(ROAD.kerbRed, ROAD.kerbWhite)).toBeGreaterThan(0.35);
    expect(apart(ROAD.kerbWhite, ROAD.tarmac)).toBeGreaterThan(0.4);
    // A kerb shows against the sand beside the road, too.
    for (const sand of SANDS) expect(apart(ROAD.kerbRed, GROUND[sand]), sand).toBeGreaterThan(0.15);
  });

  it("dashes the middle of the road in yellow, not to be taken for the white of an edge", () => {
    expect(apart(ROAD.dash, ROAD.line)).toBeGreaterThan(0.1);
    expect(apart(ROAD.dash, ROAD.tarmac)).toBeGreaterThan(0.35);
    expect(blueness(ROAD.dash)).toBeLessThan(-0.08);
  });

  it("chequers the start line in white and a dark that shows on the tarmac", () => {
    expect(lightness(ROAD.dark)).toBeLessThan(0.35);
    expect(apart(ROAD.dark, ROAD.tarmac)).toBeGreaterThan(0.18);
    expect(apart(ROAD.dark, ROAD.line)).toBeGreaterThan(0.6);
  });

  it("paves the pit lane paler than the racing road, and nothing like the sand", () => {
    expect(lightness(ROAD.pit)).toBeGreaterThan(lightness(ROAD.tarmac) + 0.08);
    expect(apart(ROAD.pit, ROAD.tarmac)).toBeGreaterThan(0.1);
    expect(strength(ROAD.pit)).toBeLessThan(0.05);
    for (const sand of SANDS) expect(apart(ROAD.pit, GROUND[sand]), sand).toBeGreaterThan(0.15);
    // Lines still show on it.
    expect(apart(ROAD.line, ROAD.pit)).toBeGreaterThan(0.25);
  });

  it("marks the parking bays in yellow, on the tarmac of the car park and on the paler pit lane", () => {
    expect(apart(ROAD.bay, ROAD.tarmac)).toBeGreaterThan(0.35);
    expect(apart(ROAD.bay, ROAD.pit)).toBeGreaterThan(0.2);
    expect(blueness(ROAD.bay)).toBeLessThan(-0.08);
  });

  it("gives each of the ten landing pads a colour of its own, plain on the tarmac and bright enough for dark numbers", () => {
    expect(ROAD.pads).toHaveLength(10);
    ROAD.pads.forEach((pad, i) => {
      expect(apart(pad, ROAD.tarmac), `pad ${i + 1} on the tarmac`).toBeGreaterThan(0.2);
      expect(apart(pad, ROAD.dark), `a number on pad ${i + 1}`).toBeGreaterThan(0.4);
      expect(lightness(pad), `pad ${i + 1}`).toBeGreaterThan(0.66);
      expect(strength(pad), `pad ${i + 1}`).toBeGreaterThan(0.1);
      // The white lines along the strip's sides show beside every pad.
      expect(apart(pad, ROAD.line), `the line beside pad ${i + 1}`).toBeGreaterThan(0.14);
      for (let j = i + 1; j < ROAD.pads.length; j++) expect(apart(pad, ROAD.pads[j]), `pads ${i + 1} and ${j + 1}`).toBeGreaterThan(0.08);
    });
  });
});

/** How red rather than green a colour is: below 0 for greens. */
const redness = (colour: string) => seen(colour)[1];

/** Every two of a list of colours. */
function pairs(colours: readonly string[]): [string, string][] {
  return colours.flatMap((a, i) => colours.slice(i + 1).map((b): [string, string] => [a, b]));
}

describe("what grows and lies on the sand of Turbo Canyon", () => {
  it("grows its cacti in three greens, each plain on every sand, on the red rock and beside the road", () => {
    expect(CACTUS.greens).toHaveLength(CACTUS_TINTS);
    for (const green of CACTUS.greens) {
      expect(redness(green), green).toBeLessThan(-0.07);
      for (const sand of SANDS) expect(apart(green, GROUND[sand]), `${green} on ${sand}`).toBeGreaterThan(0.16);
      for (const rock of ["rock", "rockDark"] as const) expect(apart(green, GROUND[rock]), `${green} on ${rock}`).toBeGreaterThan(0.18);
      expect(apart(green, GROUND.tarmac), `${green} by the road`).toBeGreaterThan(0.12);
    }
    // Three greens that are plainly not the same, and yet belong together.
    for (const [a, b] of pairs(CACTUS.greens)) {
      expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.05);
      expect(apart(a, b), `${a} and ${b}`).toBeLessThan(0.16);
    }
  });

  it("puts bright flowers on them in colours no cactus is, each with a middle that shows, and red fruit on the prickly pears", () => {
    expect(CACTUS.flowers.length).toBeGreaterThanOrEqual(3);
    for (const flower of CACTUS.flowers) {
      expect(lightness(flower), flower).toBeGreaterThan(0.7);
      for (const green of CACTUS.greens) expect(apart(flower, green), `${flower} on ${green}`).toBeGreaterThan(0.2);
      expect(apart(CACTUS.flowerEye, flower), `the middle of ${flower}`).toBeGreaterThan(0.14);
    }
    for (const [a, b] of pairs(CACTUS.flowers)) expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.12);
    for (const green of CACTUS.greens) expect(apart(CACTUS.fruit, green), `fruit on ${green}`).toBeGreaterThan(0.25);
    expect(redness(CACTUS.fruit)).toBeGreaterThan(0.12);
  });

  it("scatters boulders of red rock, each a red between two, plain on every sand and never taken for the road", () => {
    for (const rock of [ROCKS.light, ROCKS.dark]) {
      expect(redness(rock), rock).toBeGreaterThan(0.06);
      for (const sand of SANDS) expect(apart(rock, GROUND[sand]), `${rock} on ${sand}`).toBeGreaterThan(0.1);
      expect(apart(rock, GROUND.tarmac), `${rock} by the road`).toBeGreaterThan(0.1);
    }
    expect(apart(ROCKS.light, ROCKS.dark)).toBeGreaterThan(0.1);
    expect(lightness(ROCKS.dark)).toBeLessThan(lightness(ROCKS.light));
  });

  it("dries its grass to three colours of straw, paler than the sand and with none of its red", () => {
    expect(TUFTS).toHaveLength(TUFT_TINTS);
    for (const tuft of TUFTS) {
      for (const sand of SANDS) expect(apart(tuft, GROUND[sand]), `${tuft} on ${sand}`).toBeGreaterThan(0.085);
      expect(lightness(tuft), tuft).toBeGreaterThan(lightness(GROUND.sand));
      expect(redness(tuft), tuft).toBeLessThan(0.01);
    }
    for (const [a, b] of pairs(TUFTS)) expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.04);
  });

  it("shades the oasis with palms: brown trunks, green leaves that show against the sky and over the grass, and orange dates among them", () => {
    for (const sand of SANDS) expect(apart(PALM.trunk, GROUND[sand]), sand).toBeGreaterThan(0.1);
    expect(lightness(PALM.trunkDark)).toBeLessThan(lightness(PALM.trunk) - 0.08);
    expect(apart(PALM.leaf, PALM.leafShade)).toBeGreaterThan(0.08);
    expect(lightness(PALM.leafShade)).toBeLessThan(lightness(PALM.leaf));
    for (const leaf of [PALM.leaf, PALM.leafShade]) {
      expect(redness(leaf), leaf).toBeLessThan(-0.09);
      for (const sky of [SKY.top, SKY.middle]) expect(apart(leaf, sky), `${leaf} on ${sky}`).toBeGreaterThan(0.2);
      expect(apart(PALM.dates, leaf), `dates on ${leaf}`).toBeGreaterThan(0.18);
    }
    expect(apart(PALM.leafShade, GROUND.oasis)).toBeGreaterThan(0.12);
  });

  it("builds its crags of the same red rock as the canyon's banks, with one pale layer of sandstone", () => {
    expect(STRATA.rock).toBe(GROUND.rock);
    expect(STRATA.rockDark).toBe(GROUND.rockDark);
    expect(apart(STRATA.pale, STRATA.rock)).toBeGreaterThan(0.15);
    expect(lightness(STRATA.pale)).toBeGreaterThan(lightness(STRATA.rock) + 0.1);
    // Warm, like bleached sand: not white.
    expect(blueness(STRATA.pale)).toBeLessThan(-0.05);
    expect(lightness(STRATA.pale)).toBeLessThan(0.9);
    for (const sky of [SKY.top, SKY.middle]) expect(apart(STRATA.pale, sky), sky).toBeGreaterThan(0.15);
  });
});

describe("the village of Turbo Canyon", () => {
  const roofs = COMPASS.map((point) => HOUSE_COLOURS[point]);

  it("gives each of the eight houses a colour of its own, plain on every sand and never taken for another's", () => {
    expect(new Set(roofs).size).toBe(COMPASS.length);
    for (const point of COMPASS) {
      for (const sand of SANDS) expect(apart(HOUSE_COLOURS[point], GROUND[sand]), `${point} on ${sand}`).toBeGreaterThan(0.14);
      // Strong colours, not greys: a child names each one at a glance.
      expect(strength(HOUSE_COLOURS[point]), point).toBeGreaterThan(0.07);
    }
    for (const [a, b] of pairs(roofs)) expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.15);
    // Houses next to each other round the island are the easiest to mix up: their colours are further apart still.
    COMPASS.forEach((point, i) => {
      const next = COMPASS[(i + 1) % COMPASS.length];
      expect(apart(HOUSE_COLOURS[point], HOUSE_COLOURS[next]), `${point} and ${next}`).toBeGreaterThan(0.2);
    });
  });

  it("paints the roofs the hints speak of in the colors they are called by", () => {
    const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const [red, pink, brown, blue, blueGreen] = (["north", "south-west", "east", "west", "north-east"] as const).map((point) => channels(HOUSE_COLOURS[point]));
    expect(red[0]).toBeGreaterThan(2 * Math.max(red[1], red[2]));
    expect(pink[0]).toBeGreaterThan(pink[2]);
    expect(pink[2]).toBeGreaterThan(pink[1] + 60);
    expect(Math.max(...brown)).toBeLessThan(140);
    expect(brown[0]).toBeGreaterThan(brown[1]);
    expect(brown[1]).toBeGreaterThan(brown[2]);
    expect(blue[2]).toBeGreaterThan(blue[1] + 60);
    expect(Math.abs(blueGreen[1] - blueGreen[2])).toBeLessThan(20);
    // What is said of them, and where: the house a hint names is the one nearest to what it is about.
    const { stars, hunt } = getWorld("canyon");
    const said = [...stars, ...(hunt?.items ?? [])].filter(({ hint }) => /roof/.test(hint));
    const words = { blue: "west", "blue-green": "north-east" } as const;
    expect(said.length).toBeGreaterThan(0);
    for (const { id, hint, x, z } of said) {
      const [nearest] = [...COMPASS].sort((a, b) => Math.hypot(HOUSES[a].x - x, HOUSES[a].z - z) - Math.hypot(HOUSES[b].x - x, HOUSES[b].z - z));
      const word = /with the ([a-z-]+) roof/.exec(hint)?.[1] as keyof typeof words;
      expect(words[word], id).toBe(nearest);
    }
  });

  it("builds every house of cream adobe, lighter than any sand, its foot dusted with sand, on a pale terrace", () => {
    for (const sand of SANDS) {
      expect(lightness(ADOBE.wall), sand).toBeGreaterThan(lightness(GROUND[sand]) + 0.12);
      expect(apart(ADOBE.wall, GROUND[sand]), sand).toBeGreaterThan(0.15);
      expect(apart(ADOBE.terrace, GROUND[sand]), `terrace on ${sand}`).toBeGreaterThan(0.1);
    }
    // Warm, not white.
    expect(blueness(ADOBE.wall)).toBeLessThan(-0.02);
    expect(lightness(ADOBE.base)).toBeLessThan(lightness(ADOBE.wall) - 0.1);
    expect(lightness(ADOBE.base)).toBeGreaterThan(lightness(GROUND.sandDeep));
    expect(lightness(ADOBE.terrace)).toBeLessThan(lightness(ADOBE.wall));
    // Every roof, door and shutter shows on the wall it belongs to.
    for (const point of COMPASS) expect(apart(HOUSE_COLOURS[point], ADOBE.wall), point).toBeGreaterThan(0.14);
  });

  it("writes in dark letters on pale plaques, and darkens its windows and open doorways", () => {
    expect(apart(ADOBE.letter, ADOBE.plaque)).toBeGreaterThan(0.6);
    // A plaque shows on every roof it lies on.
    for (const point of COMPASS) expect(apart(ADOBE.plaque, HOUSE_COLOURS[point]), point).toBeGreaterThan(0.14);
    expect(lightness(ADOBE.glass)).toBeLessThan(lightness(ADOBE.wall) - 0.4);
    expect(blueness(ADOBE.glass)).toBeGreaterThan(0.04);
    expect(lightness(ADOBE.inside)).toBeLessThan(0.4);
    expect(apart(ADOBE.wood, ADOBE.wall)).toBeGreaterThan(0.3);
    expect(lightness(ADOBE.woodDark)).toBeLessThan(lightness(ADOBE.wood) - 0.08);
  });

  it("marks the post office with a red sign and a red-and-white awning, and tops it with a dark vane tipped in gold", () => {
    expect(redness(POST_PAINT.sign)).toBeGreaterThan(0.12);
    expect(apart(POST_PAINT.sign, ADOBE.wall)).toBeGreaterThan(0.3);
    expect(apart(POST_PAINT.lettering, POST_PAINT.sign)).toBeGreaterThan(0.35);
    expect(POST_PAINT.awning).toHaveLength(2);
    expect(apart(POST_PAINT.awning[0], POST_PAINT.awning[1])).toBeGreaterThan(0.35);
    for (const sky of [SKY.top, SKY.middle, SKY.horizon]) expect(apart(POST_PAINT.vane, sky), sky).toBeGreaterThan(0.19);
    expect(apart(POST_PAINT.vaneTip, POST_PAINT.vane)).toBeGreaterThan(0.35);
  });

  it("builds the garage of pale blocks under a tin roof, with a yellow sign in dark letters", () => {
    for (const sand of SANDS) expect(apart(WORKSHOP.wall, GROUND[sand]), sand).toBeGreaterThan(0.12);
    // Not adobe: cooler and greyer than the houses.
    expect(blueness(WORKSHOP.wall)).toBeGreaterThan(blueness(ADOBE.wall));
    expect(strength(WORKSHOP.roof)).toBeLessThan(0.07);
    expect(blueness(WORKSHOP.roof)).toBeGreaterThan(0.02);
    expect(apart(WORKSHOP.roof, WORKSHOP.wall)).toBeGreaterThan(0.15);
    expect(apart(WORKSHOP.sign, WORKSHOP.wall)).toBeGreaterThan(0.12);
    expect(apart(ADOBE.letter, WORKSHOP.sign)).toBeGreaterThan(0.5);
    expect(lightness(WORKSHOP.shutter)).toBeGreaterThan(lightness(ADOBE.inside) + 0.3);
  });

  it("paints Milo's caravan cream with a turquoise stripe and a red door", () => {
    for (const sand of SANDS) expect(apart(CARAVAN.body, GROUND[sand]), sand).toBeGreaterThan(0.15);
    expect(apart(CARAVAN.stripe, CARAVAN.body)).toBeGreaterThan(0.2);
    expect(blueness(CARAVAN.stripe)).toBeGreaterThan(0);
    expect(redness(CARAVAN.stripe)).toBeLessThan(-0.05);
    expect(redness(CARAVAN.door)).toBeGreaterThan(0.12);
    expect(apart(CARAVAN.door, CARAVAN.body)).toBeGreaterThan(0.3);
    expect(apart(CARAVAN.door, CARAVAN.stripe)).toBeGreaterThan(0.2);
  });

  it("digs the kits' den in pale sand that shows on the desert, with a dark burrow", () => {
    for (const sand of SANDS) expect(apart(DEN.sand, GROUND[sand]), sand).toBeGreaterThan(0.085);
    expect(lightness(DEN.mound)).toBeLessThan(lightness(DEN.sand));
    expect(apart(DEN.mound, DEN.sand)).toBeGreaterThan(0.05);
    expect(lightness(DEN.burrow)).toBeLessThan(0.4);
  });
});

describe("the furniture of the track", () => {
  it("stripes its posts in the red and white of the kerbs, on grey metal that shows against the sky", () => {
    expect(TRACK.red).toBe(ROAD.kerbRed);
    expect(TRACK.white).toBe(ROAD.kerbWhite);
    for (const sky of [SKY.top, SKY.middle]) expect(apart(TRACK.metal, sky), sky).toBeGreaterThan(0.12);
    expect(lightness(TRACK.metalDark)).toBeLessThan(lightness(TRACK.metal) - 0.1);
    expect(strength(TRACK.metal)).toBeLessThan(0.05);
  });

  it("writes START in pale letters on a red banner", () => {
    expect(redness(TRACK.banner)).toBeGreaterThan(0.12);
    expect(apart(TRACK.lettering, TRACK.banner)).toBeGreaterThan(0.35);
    for (const sky of [SKY.top, SKY.middle]) expect(apart(TRACK.banner, sky), sky).toBeGreaterThan(0.25);
  });

  it("stacks dark tyres that show on the sand and beside the road", () => {
    for (const sand of SANDS) expect(apart(TRACK.rubber, GROUND[sand]), sand).toBeGreaterThan(0.35);
    expect(apart(TRACK.rubber, GROUND.tarmac)).toBeGreaterThan(0.15);
    expect(lightness(TRACK.rubber)).toBeLessThan(0.4);
    expect(apart(TRACK.rubberLight, TRACK.rubber)).toBeGreaterThan(0.08);
    expect(lightness(TRACK.rubberLight)).toBeGreaterThan(lightness(TRACK.rubber));
    // The painted tyres of a stack: red on one, white on the next.
    expect(TRACK.tyrePaints).toEqual([TRACK.red, TRACK.white]);
    for (const paint of TRACK.tyrePaints) expect(apart(paint, TRACK.rubber), paint).toBeGreaterThan(0.3);
  });

  it("bales its hay in gold, plain on every sand, bound in red twine", () => {
    for (const sand of SANDS) expect(apart(TRACK.straw, GROUND[sand]), sand).toBeGreaterThan(0.1);
    expect(lightness(TRACK.strawDark)).toBeLessThan(lightness(TRACK.straw) - 0.08);
    expect(blueness(TRACK.straw)).toBeLessThan(-0.1);
    expect(apart(TRACK.twine, TRACK.straw)).toBeGreaterThan(0.3);
  });

  it("puts a pale board with a blue rim behind every parking bay, for dark numbers", () => {
    expect(apart(ROAD.dark, TRACK.board)).toBeGreaterThan(0.6);
    expect(blueness(TRACK.boardRim)).toBeGreaterThan(0.1);
    expect(apart(TRACK.boardRim, TRACK.board)).toBeGreaterThan(0.35);
    for (const sand of SANDS) expect(apart(TRACK.boardRim, GROUND[sand]), sand).toBeGreaterThan(0.25);
  });

  it("casts the podium in gold, silver and bronze: three plainly different metals, none the colour of the sand", () => {
    const metals = [TRACK.gold, TRACK.silver, TRACK.bronze];
    for (const [a, b] of pairs(metals)) expect(apart(a, b), `${a} and ${b}`).toBeGreaterThan(0.15);
    for (const metal of metals) for (const sand of SANDS) expect(apart(metal, GROUND[sand]), `${metal} on ${sand}`).toBeGreaterThan(0.1);
    expect(blueness(TRACK.gold)).toBeLessThan(-0.12);
    expect(strength(TRACK.silver)).toBeLessThan(0.04);
    expect(lightness(TRACK.bronze)).toBeLessThan(lightness(TRACK.gold) - 0.2);
    // Dark numerals show on all three.
    for (const metal of metals) expect(apart(ROAD.dark, metal), metal).toBeGreaterThan(0.3);
  });

  it("paints the ramp yellow with dark arrows, and stretches a turquoise skin over each big tyre", () => {
    expect(apart(TRACK.ramp, GROUND.tarmac)).toBeGreaterThan(0.35);
    expect(apart(ROAD.dark, TRACK.ramp)).toBeGreaterThan(0.5);
    expect(apart(TRACK.skin, TRACK.rubber)).toBeGreaterThan(0.35);
    for (const sand of SANDS) expect(apart(TRACK.skin, GROUND[sand]), sand).toBeGreaterThan(0.18);
    expect(apart(TRACK.skinMark, TRACK.skin)).toBeGreaterThan(0.2);
  });
});

describe("the canyon's music box", () => {
  const [bottom, top] = MUSIC_BOX_COLOURS.canyon;

  it("is a racing blue no other world's box could be taken for", () => {
    expect(blueness(top)).toBeGreaterThan(0.1);
    expect(blueness(bottom)).toBeGreaterThan(0.1);
    for (const id of WORLD_IDS) if (id !== "canyon") expect(apart(top, MUSIC_BOX_COLOURS[id][1]), id).toBeGreaterThan(0.12);
    // Deeper below, lighter above, like every other box.
    expect(lightness(bottom)).toBeLessThan(lightness(top));
  });

  it("shows plainly on the sand it stands on, and its gold shows on it", () => {
    for (const sand of [GROUND.sand, GROUND.sandLight, GROUND.sandDeep, GROUND.trail]) {
      expect(apart(top, sand)).toBeGreaterThan(0.3);
      expect(apart(bottom, sand)).toBeGreaterThan(0.3);
    }
    for (const gold of [MUSIC_GOLD.light, MUSIC_GOLD.dark]) {
      expect(apart(top, gold)).toBeGreaterThan(0.3);
      expect(apart(bottom, gold)).toBeGreaterThan(0.3);
    }
  });
});

describe("the karts and the racers", () => {
  const DRIVERS = ["milo", "skip", "pepper", "monty"] as const;

  it("paints each kart in its own driver's colour: plain on the road and on the sand, and far from every other kart's", () => {
    expect(Object.keys(KARTS).sort()).toEqual([...DRIVERS].sort());
    for (const driver of DRIVERS) {
      const { color, dark } = KARTS[driver];
      expect(apart(color, GROUND.tarmac), driver).toBeGreaterThan(0.24);
      for (const sand of SANDS) expect(apart(color, GROUND[sand]), `${driver} on ${sand}`).toBeGreaterThan(0.12);
      expect(strength(color), driver).toBeGreaterThan(0.15);
      for (const other of DRIVERS) if (other !== driver) expect(apart(color, KARTS[other].color), `${driver} and ${other}`).toBeGreaterThan(0.15);
      // Its trim is the same colour, a shade darker.
      expect(lightness(dark), driver).toBeLessThan(lightness(color) - 0.04);
      expect(apart(color, dark), driver).toBeLessThan(0.16);
    }
  });

  it("rolls every kart on dark tyres and trims it in cream, which show against any kart's colour", () => {
    expect(lightness(KART_TRIM.tyre)).toBeLessThan(0.35);
    expect(apart(KART_TRIM.tyre, GROUND.tarmac)).toBeGreaterThan(0.08);
    for (const driver of DRIVERS) {
      expect(apart(KART_TRIM.cream, KARTS[driver].color), driver).toBeGreaterThan(0.2);
      expect(apart(KART_TRIM.seat, KARTS[driver].color), driver).toBeGreaterThan(0.2);
    }
  });

  it("dresses each racer in a coat of its own that is plainly not the colour of its kart or its helmet", () => {
    const coats = { skip: JACKRABBIT.fur, pepper: MEERKAT.fur, monty: TORTOISE.skin } as const;
    for (const racer of ["skip", "pepper", "monty"] as const) {
      expect(apart(coats[racer], KARTS[racer].color), racer).toBeGreaterThan(0.15);
      expect(apart(coats[racer], KARTS[racer].dark), racer).toBeGreaterThan(0.15);
    }
    // Skip's ears are dark at their tips, Pepper has dark patches round her eyes, and Monty's shell is in plates, light and dark.
    expect(apart(JACKRABBIT.earTip, JACKRABBIT.fur)).toBeGreaterThan(0.3);
    expect(apart(MEERKAT.patch, MEERKAT.fur)).toBeGreaterThan(0.3);
    expect(apart(TORTOISE.shell, TORTOISE.shellDark)).toBeGreaterThan(0.1);
    expect(apart(TORTOISE.shell, TORTOISE.skin)).toBeGreaterThan(0.12);
  });
});

describe("the pieces of the driving games", () => {
  const { board, boardRim, ink, triedBoard, triedInk, litBoard } = GAME_PIECES;

  it("writes every number dark on a pale board with a blue rim, the way the bay signs are", () => {
    expect(board).toBe(TRACK.board);
    expect(boardRim).toBe(TRACK.boardRim);
    expect(apart(ink, board)).toBeGreaterThan(0.6);
    expect(lightness(ink)).toBeLessThan(0.3);
  });

  it("fades a number already tried, board and number both, so it still reads but plainly stands back", () => {
    expect(apart(triedInk, triedBoard)).toBeGreaterThan(0.25);
    expect(lightness(triedInk)).toBeGreaterThan(lightness(ink) + 0.25);
    expect(apart(triedBoard, board)).toBeGreaterThan(0.08);
    expect(lightness(triedBoard)).toBeLessThan(lightness(board));
    // Grey, not a colour of its own: nothing about it says "wrong".
    expect(strength(triedBoard)).toBeLessThan(0.05);
    expect(strength(triedInk)).toBeLessThan(0.06);
  });

  it("lights the right number up in gold, which the dark number still shows plainly on", () => {
    expect(apart(litBoard, board)).toBeGreaterThan(0.15);
    expect(strength(litBoard)).toBeGreaterThan(0.15);
    expect(lightness(litBoard)).toBeGreaterThan(0.8);
    expect(apart(ink, litBoard)).toBeGreaterThan(0.55);
    expect(apart(litBoard, triedBoard)).toBeGreaterThan(0.15);
  });

  it("stands the gates up in a strong colour banded with cream, plain against the road, the sand and the sky", () => {
    const { gate, gateBand } = GAME_PIECES;
    expect(strength(gate)).toBeGreaterThan(0.12);
    for (const ground of [GROUND.tarmac, GROUND.sand, GROUND.sandLight, GROUND.sandDeep]) expect(apart(gate, ground), ground).toBeGreaterThan(0.2);
    for (const sky of [SKY.middle, SKY.horizon]) expect(apart(gate, sky), sky).toBeGreaterThan(0.2);
    expect(gateBand).toBe(TRACK.white);
    expect(apart(gate, gateBand)).toBeGreaterThan(0.3);
    // And not the colour of anybody's kart, nor of the board's rim.
    for (const driver of ["milo", "skip", "pepper", "monty"] as const) expect(apart(gate, KARTS[driver].color), driver).toBeGreaterThan(0.12);
    expect(apart(gate, boardRim)).toBeGreaterThan(0.12);
  });

  it("makes the skittles white with red bands, bright on the dark paving of their lane", () => {
    const { skittle, skittleBand } = GAME_PIECES;
    expect(lightness(skittle)).toBeGreaterThan(0.9);
    expect(apart(skittle, GROUND.tarmac)).toBeGreaterThan(0.4);
    expect(apart(skittleBand, skittle)).toBeGreaterThan(0.3);
    expect(strength(skittleBand)).toBeGreaterThan(0.15);
  });

  it("wraps Humphrey's parcels in brown paper tied with red string, plain on every kart", () => {
    const { paper, paperDark, string } = GAME_PIECES;
    for (const driver of ["milo", "skip", "pepper", "monty"] as const) expect(apart(paper, KARTS[driver].color), driver).toBeGreaterThan(0.15);
    expect(apart(paper, KART_TRIM.seat)).toBeGreaterThan(0.25);
    expect(lightness(paperDark)).toBeLessThan(lightness(paper));
    expect(apart(paper, paperDark)).toBeLessThan(0.15);
    expect(apart(string, paper)).toBeGreaterThan(0.15);
  });
});
