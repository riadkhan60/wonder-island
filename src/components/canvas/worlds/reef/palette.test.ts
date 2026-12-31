import { describe, expect, it } from "vitest";
import { hazeOf } from "../../lib/haze";
import { apart, blueness, lightness, strength } from "@/test/colours";
import { FISH_TINTS } from "@/game/world/reef/life";
import { FRIENDS } from "../../lib/palette";
import {
  ANEMONE_TINTS,
  BRAIN_TINTS,
  BRASS,
  BUBBLE,
  CORALS,
  DOORWAY,
  FISH,
  FISH_PARTS,
  FLAG_CHECKS,
  GROUND,
  HOOP,
  IRON,
  JELLIES,
  KELP,
  NURSERY_BED,
  PEARL_CLAM,
  RAY,
  SHELLS,
  SKY,
  STONE,
  SUB,
  SUNBEAM,
  TABLE_TINTS,
  TREASURE,
  VENT_ROCK,
  WATER,
  WHALE_SKIN,
  WRECK,
} from "./palette";

/** The kinds of sea floor a baby seahorse waits on to be found: open sand, and the floor of the kelp forest. */
const WAITING_FLOORS = ["sand", "sandLight", "sandDeep", "kelpFloor"] as const;
/** The rest of the reef's floor, which a baby only crosses at Milo's heels. */
const OTHER_FLOORS = ["trail", "ridge", "ridgeTop", "shade"] as const;

describe("the sea floor of Sparkle Reef", () => {
  it("is pale sand: lighter than anything that lies or stands on it", () => {
    for (const floor of ["sand", "sandLight", "sandDeep"] as const) {
      expect(lightness(GROUND[floor]), floor).toBeGreaterThan(0.88);
      // Sand, not snow: a little warm.
      expect(blueness(GROUND[floor]), floor).toBeLessThan(-0.02);
      expect(strength(GROUND[floor]), floor).toBeLessThan(0.09);
    }
  });

  it("shows its trails plainly: a child can tell trail from sand at a glance", () => {
    for (const floor of ["sand", "sandLight", "sandDeep"] as const) expect(apart(GROUND.trail, GROUND[floor]), floor).toBeGreaterThan(0.07);
    // A trail is still pale, so whoever walks on it shows up.
    expect(lightness(GROUND.trail)).toBeGreaterThan(0.84);
  });

  it("tells the coral ridge and the kelp forest from the open sand by their colour", () => {
    for (const floor of ["sand", "sandLight", "sandDeep", "trail"] as const) {
      expect(apart(GROUND.ridge, GROUND[floor]), floor).toBeGreaterThan(0.09);
      expect(apart(GROUND.kelpFloor, GROUND[floor]), floor).toBeGreaterThan(0.09);
    }
    expect(apart(GROUND.ridge, GROUND.kelpFloor)).toBeGreaterThan(0.12);
  });

  it("turns as blue as the water where it slopes down into the deep, so no edge shows", () => {
    expect(apart(GROUND.seaBed, WATER.deep)).toBeLessThan(0.05);
    expect(apart(GROUND.shallows, WATER.shallow)).toBeLessThan(0.08);
    // On the way down it is in between: bluer than sand, paler than the deep.
    expect(blueness(GROUND.shelf)).toBeGreaterThan(blueness(GROUND.sand));
    expect(lightness(GROUND.shelf)).toBeGreaterThan(lightness(GROUND.shallows));
    expect(lightness(GROUND.shelf)).toBeLessThan(lightness(GROUND.sand));
  });
});

describe("the water of Sparkle Reef", () => {
  it("is blue all round and has no white foam: there is no shore down here", () => {
    for (const part of ["shallow", "deep", "foam"] as const) {
      expect(blueness(WATER[part]), part).toBeGreaterThan(0.08);
      expect(lightness(WATER[part]), part).toBeLessThan(0.75);
    }
    expect(apart(WATER.foam, WATER.shallow)).toBeLessThan(0.03);
  });

  it("hides far-off things in the same blue the deep has", () => {
    expect(apart(hazeOf(SKY.horizon), WATER.deep)).toBeLessThan(0.03);
  });

  it("is light above, where the sun comes through, and deeper blue all round", () => {
    expect(lightness(SKY.top)).toBeGreaterThan(lightness(SKY.middle) + 0.08);
    expect(lightness(SKY.middle)).toBeGreaterThan(lightness(SKY.horizon) + 0.05);
    for (const part of ["top", "middle", "horizon"] as const) expect(blueness(SKY[part]), part).toBeGreaterThan(0.04);
    // Bright and friendly, never murky: even the deepest blue is a clear one.
    expect(lightness(SKY.horizon)).toBeGreaterThan(0.55);
    expect(strength(SKY.horizon)).toBeGreaterThan(0.1);
  });
});

describe("who lives on Sparkle Reef, against its floor and its water", () => {
  it.each(WAITING_FLOORS)("shows a baby seahorse on the %s from far away", (floor) => {
    // A baby is only a few pixels tall from where Milo first sees it.
    expect(apart(FRIENDS.seafoal.body, GROUND[floor])).toBeGreaterThan(0.2);
    expect(apart(FRIENDS.seafoal.shade, GROUND[floor])).toBeGreaterThan(0.2);
  });

  it.each(OTHER_FLOORS)("still shows a baby seahorse on the %s, close behind Milo", (floor) => {
    expect(apart(FRIENDS.seafoal.body, GROUND[floor])).toBeGreaterThan(0.14);
    expect(apart(FRIENDS.seafoal.shade, GROUND[floor])).toBeGreaterThan(0.14);
  });

  it("shows a baby seahorse in the open water too, more plainly still than on the sand", () => {
    for (const water of [SKY.horizon, SKY.middle, WATER.shallow, WATER.deep]) expect(apart(FRIENDS.seafoal.body, water), water).toBeGreaterThan(0.25);
  });

  it.each([
    ["Simon", FRIENDS.seahorse.body],
    ["Otis", FRIENDS.otter.fur],
    ["Opal", FRIENDS.octopus.skin],
    ["Della", FRIENDS.dolphin.skin],
    ["Polly", FRIENDS.pufferfish.body],
  ])("shows %s on the sand of the clearings", (_, colour) => {
    for (const floor of ["sand", "sandLight", "sandDeep", "trail"] as const) expect(apart(colour, GROUND[floor]), floor).toBeGreaterThan(0.12);
  });
});

describe("what grows on Sparkle Reef", () => {
  it("has corals in five colours a child would give five different names", () => {
    expect(CORALS.length).toBe(5);
    for (let a = 0; a < CORALS.length; a++) {
      for (let b = a + 1; b < CORALS.length; b++) expect(apart(CORALS[a], CORALS[b]), `${CORALS[a]} and ${CORALS[b]}`).toBeGreaterThan(0.13);
      // Bright against sand and water alike.
      expect(strength(CORALS[a]), CORALS[a]).toBeGreaterThan(0.1);
      expect(apart(CORALS[a], GROUND.sand), CORALS[a]).toBeGreaterThan(0.15);
      expect(apart(CORALS[a], SKY.horizon), CORALS[a]).toBeGreaterThan(0.15);
    }
  });

  it("has no coral in the red of a baby seahorse, so a baby is never taken for a coral", () => {
    for (const coral of CORALS) expect(apart(coral, FRIENDS.seafoal.body), coral).toBeGreaterThan(0.13);
  });

  it("has green kelp that stands out from the blue behind it", () => {
    for (const part of [KELP.blade, KELP.bladeLight, KELP.stalk]) {
      expect(apart(part, SKY.horizon), part).toBeGreaterThan(0.2);
      expect(apart(part, SKY.middle), part).toBeGreaterThan(0.2);
    }
  });

  it("has shells and starfish in four colours, and jellyfish in three, all plain to see", () => {
    expect(SHELLS.length).toBe(4);
    expect(JELLIES.length).toBe(3);
    for (const shell of SHELLS) expect(apart(shell, GROUND.sand), shell).toBeGreaterThan(0.12);
    for (const jelly of JELLIES) {
      expect(apart(jelly, SKY.middle), jelly).toBeGreaterThan(0.15);
      expect(apart(jelly, SKY.top), jelly).toBeGreaterThan(0.12);
    }
  });
});

describe("the landmarks of Sparkle Reef", () => {
  it("builds the sunken ship of warm old wood that stands out from the sand, with a paler deck to walk on", () => {
    for (const floor of ["sand", "sandLight", "sandDeep", "trail"] as const) expect(apart(WRECK.hull, GROUND[floor]), floor).toBeGreaterThan(0.25);
    expect(lightness(WRECK.deck)).toBeGreaterThan(lightness(WRECK.hull) + 0.08);
    expect(apart(WRECK.trim, WRECK.hull)).toBeGreaterThan(0.15);
    // The hole in its side is the darkest thing about it.
    expect(lightness(WRECK.hole)).toBeLessThan(lightness(WRECK.hullDark) - 0.1);
    // Its sail is pale cloth, plain against the blue behind it.
    expect(apart(WRECK.sail, SKY.middle)).toBeGreaterThan(0.25);
  });

  it("paints Milo's submarine sunshine yellow, with a door and round windows that show", () => {
    expect(apart(SUB.body, GROUND.sand)).toBeGreaterThan(0.15);
    expect(strength(SUB.body)).toBeGreaterThan(0.12);
    expect(apart(SUB.window, SUB.body)).toBeGreaterThan(0.25);
    expect(apart(SUB.door, SUB.body)).toBeGreaterThan(0.15);
    // The stripe round its middle is not the door, so the way in is plain to see.
    expect(apart(SUB.door, SUB.stripe)).toBeGreaterThan(0.1);
  });

  it("gives each of the four table corals a colour of its own, paler on top where Milo lands", () => {
    expect(TABLE_TINTS.length).toBe(4);
    for (let a = 0; a < TABLE_TINTS.length; a++) {
      for (let b = a + 1; b < TABLE_TINTS.length; b++) expect(apart(TABLE_TINTS[a].side, TABLE_TINTS[b].side)).toBeGreaterThan(0.13);
      expect(lightness(TABLE_TINTS[a].top)).toBeGreaterThan(lightness(TABLE_TINTS[a].side) + 0.05);
      expect(apart(TABLE_TINTS[a].side, GROUND.sand)).toBeGreaterThan(0.15);
    }
  });

  it("puts a pearl in the giant clam that is the palest thing on it, in a shell that stands out from the sand", () => {
    expect(apart(PEARL_CLAM.shell, GROUND.sand)).toBeGreaterThan(0.2);
    for (const part of [PEARL_CLAM.shell, PEARL_CLAM.inside, PEARL_CLAM.lip]) expect(lightness(PEARL_CLAM.pearl)).toBeGreaterThan(lightness(part));
    expect(apart(PEARL_CLAM.pearl, PEARL_CLAM.inside)).toBeGreaterThan(0.06);
  });

  it("shows the dark mouth of a bubble vent inside its rim of rock", () => {
    expect(lightness(VENT_ROCK.mouth)).toBeLessThan(lightness(VENT_ROCK.dark) - 0.2);
    expect(apart(VENT_ROCK.light, GROUND.sand)).toBeGreaterThan(0.1);
  });

  it("weaves the hoops in a green that shows against the water and the sand, with an orange float on top", () => {
    for (const part of [HOOP.weave, HOOP.weaveDark]) {
      expect(apart(part, SKY.middle), part).toBeGreaterThan(0.2);
      expect(apart(part, WATER.shallow), part).toBeGreaterThan(0.2);
      expect(apart(part, GROUND.sand), part).toBeGreaterThan(0.2);
    }
    expect(apart(HOOP.float, HOOP.weave)).toBeGreaterThan(0.2);
  });

  it("gives every brain coral and every giant anemone a colour of its own, none of them a baby seahorse's red", () => {
    expect(BRAIN_TINTS.length).toBe(4);
    expect(ANEMONE_TINTS.length).toBe(5);
    for (const colours of [BRAIN_TINTS, ANEMONE_TINTS]) {
      for (let a = 0; a < colours.length; a++) {
        for (let b = a + 1; b < colours.length; b++) expect(apart(colours[a], colours[b]), `${colours[a]} and ${colours[b]}`).toBeGreaterThan(0.1);
        expect(apart(colours[a], FRIENDS.seafoal.body), colours[a]).toBeGreaterThan(0.13);
        expect(apart(colours[a], GROUND.sand), colours[a]).toBeGreaterThan(0.12);
      }
    }
  });

  it("makes the old things lying about, the anchor, the chest, the helmet and the stones, each plain on the sand", () => {
    for (const colour of [IRON.iron, TREASURE.wood, TREASURE.band, BRASS.brass, STONE.mid]) expect(apart(colour, GROUND.sand), colour).toBeGreaterThan(0.15);
    expect(apart(BRASS.glass, BRASS.brass)).toBeGreaterThan(0.25);
    expect(apart(TREASURE.gold, TREASURE.wood)).toBeGreaterThan(0.25);
    // Opal's doorway is a dark hole in her pale stones.
    expect(lightness(DOORWAY)).toBeLessThan(lightness(STONE.dark) - 0.2);
  });

  it("flies Della's finish flag in plain checks", () => {
    expect(apart(FLAG_CHECKS.light, FLAG_CHECKS.dark)).toBeGreaterThan(0.5);
  });

  it("makes Simon's nursery a bed of soft green, with cradles that show on it, and babies that show in them", () => {
    expect(apart(NURSERY_BED.bed, GROUND.sand)).toBeGreaterThan(0.12);
    expect(apart(NURSERY_BED.cradle, NURSERY_BED.bed)).toBeGreaterThan(0.2);
    expect(apart(FRIENDS.seafoal.body, NURSERY_BED.cradle)).toBeGreaterThan(0.12);
  });
});

describe("the sea life of Sparkle Reef", () => {
  it("has little fish in a colour for every shoal, each bright against the blue and none a baby seahorse's red", () => {
    expect(FISH.length).toBe(FISH_TINTS);
    for (let a = 0; a < FISH.length; a++) {
      for (let b = a + 1; b < FISH.length; b++) expect(apart(FISH[a], FISH[b]), `${FISH[a]} and ${FISH[b]}`).toBeGreaterThan(0.12);
      for (const blue of [hazeOf(SKY.horizon), SKY.middle, SKY.top, WATER.shallow]) expect(apart(FISH[a], blue), FISH[a]).toBeGreaterThan(0.2);
      expect(apart(FISH[a], FRIENDS.seafoal.body), FISH[a]).toBeGreaterThan(0.15);
    }
    // A pale belly and dark eyes, whatever the colour of the fish.
    for (const colour of FISH) expect(lightness(FISH_PARTS.belly)).toBeGreaterThan(lightness(colour));
    expect(lightness(FISH_PARTS.eye)).toBeLessThan(0.35);
  });

  it("makes the rays and the whale dark above and pale below, so they show against the water from below and from the side", () => {
    for (const [back, belly] of [
      [RAY.back, RAY.belly],
      [WHALE_SKIN.back, WHALE_SKIN.belly],
    ]) {
      expect(lightness(back)).toBeLessThan(lightness(hazeOf(SKY.horizon)) - 0.1);
      expect(lightness(belly)).toBeGreaterThan(lightness(SKY.top));
    }
    expect(apart(RAY.spot, RAY.back)).toBeGreaterThan(0.2);
    expect(apart(WHALE_SKIN.groove, WHALE_SKIN.belly)).toBeGreaterThan(0.05);
  });

  it("makes bubbles a bright rim round a faint middle, and sunlight a soft warm white", () => {
    expect(lightness(BUBBLE.rim)).toBeGreaterThan(0.97);
    expect(blueness(BUBBLE.fill)).toBeGreaterThan(0);
    expect(lightness(SUNBEAM)).toBeGreaterThan(0.95);
    expect(blueness(SUNBEAM)).toBeLessThan(0);
  });
});

