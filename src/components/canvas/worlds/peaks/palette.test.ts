import { describe, expect, it } from "vitest";
import { apart, blueness, lightness, seen, strength } from "@/test/colours";
import { CLIMB } from "@/game/logic/abcClimb";
import { FLOWER_TINTS, TREE_TINTS } from "@/game/world/peaks/scenery";
import { FRIENDS, GEM_RAINBOW, MILO } from "../../lib/palette";
import {
  BAMBOO,
  BELL,
  BIRCH,
  CABLE,
  CHALET,
  CRYSTALS,
  FLAGS,
  FLOWERS,
  GROUND,
  HAY,
  HOLD,
  LAMB,
  LAMB_BELLS,
  MARMOT,
  NEEDLES,
  NEST,
  PENS,
  RACERS,
  ROCK,
  SKY,
  SNOW,
  WATER,
} from "./palette";

/** The ground a cub waits on to be found, far from Milo: the meadows, and the snow on top of the mountain. */
const WAITING_GROUNDS = ["grass", "grassLight", "grassDeep", "snow", "snowCool", "snowWarm"] as const;
/** The rest of the mountain's ground, which a cub only crosses at Milo's heels. */
const OTHER_GROUNDS = ["rock", "rockDark", "earth", "trodden", "run", "meadow"] as const;

describe("the ground of Breezy Peaks", () => {
  it("is fresh green grass below and white snow above, plain to tell apart from far away", () => {
    for (const grass of ["grass", "grassLight", "grassDeep"] as const) {
      for (const snow of ["snow", "snowCool", "snowWarm"] as const) expect(apart(GROUND[grass], GROUND[snow]), `${grass} and ${snow}`).toBeGreaterThan(0.2);
      // Green, and bright with it: a sunny meadow, not a dark wood.
      expect(strength(GROUND[grass]), grass).toBeGreaterThan(0.1);
      expect(lightness(GROUND[grass]), grass).toBeGreaterThan(0.7);
    }
  });

  it("keeps its snow a little off pure white, so the slopes keep their shape in the sun", () => {
    for (const snow of ["snow", "snowCool", "snowWarm"] as const) {
      expect(lightness(GROUND[snow]), snow).toBeGreaterThan(0.9);
      expect(lightness(GROUND[snow]), snow).toBeLessThan(0.995);
    }
    expect(blueness(GROUND.snowCool)).toBeGreaterThan(blueness(GROUND.snowWarm));
  });

  it("shows bare rock on the steep slopes, unlike both the grass and the snow", () => {
    for (const ground of ["grass", "grassLight", "snow", "snowCool"] as const) expect(apart(GROUND.rock, GROUND[ground]), ground).toBeGreaterThan(0.12);
    expect(lightness(GROUND.rockDark)).toBeLessThan(lightness(GROUND.rock));
  });

  it("shows its trails plainly: trodden earth on the grass, trodden snow up in the snow", () => {
    for (const grass of ["grass", "grassLight", "grassDeep"] as const) expect(apart(GROUND.earth, GROUND[grass]), grass).toBeGreaterThan(0.12);
    for (const snow of ["snow", "snowCool", "snowWarm"] as const) expect(apart(GROUND.trodden, GROUND[snow]), snow).toBeGreaterThan(0.05);
  });

  it("marks the sled run as packed snow, a shade bluer than the snowfield round it and far from the green below", () => {
    expect(blueness(GROUND.run)).toBeGreaterThan(blueness(GROUND.snow));
    expect(apart(GROUND.run, GROUND.snow)).toBeGreaterThan(0.03);
    for (const grass of ["grass", "grassLight", "grassDeep"] as const) expect(apart(GROUND.run, GROUND[grass]), grass).toBeGreaterThan(0.18);
  });

  it("lays a glittering lilac floor in the crystal grotto, and a lighter green in the lambs' meadow", () => {
    expect(apart(GROUND.grotto, GROUND.grass)).toBeGreaterThan(0.15);
    expect(apart(GROUND.grotto, GROUND.rock)).toBeGreaterThan(0.05);
    expect(apart(GROUND.meadow, GROUND.grass)).toBeGreaterThan(0.03);
    expect(apart(GROUND.meadow, GROUND.earth)).toBeGreaterThan(0.12);
  });

  it("turns as blue as the water where it goes down into the lake and the sea, so no edge shows", () => {
    expect(apart(GROUND.seaBed, WATER.deep)).toBeLessThan(0.08);
    expect(apart(GROUND.lakeBed, WATER.shallow)).toBeLessThan(0.12);
    expect(blueness(GROUND.lakeBed)).toBeGreaterThan(blueness(GROUND.shore));
  });
});

describe("the sky of Breezy Peaks", () => {
  it("is a deep mountain blue overhead, paling to the horizon, where far things melt into the haze", () => {
    expect(SKY.fog).toBe(SKY.horizon);
    expect(lightness(SKY.horizon)).toBeGreaterThan(lightness(SKY.middle));
    expect(lightness(SKY.middle)).toBeGreaterThan(lightness(SKY.top));
    expect(blueness(SKY.top)).toBeGreaterThan(0.1);
  });

  it("shows the white peak against the sky behind it", () => {
    // From the village the crest is seen against the middle of the sky.
    expect(apart(GROUND.snow, SKY.middle)).toBeGreaterThan(0.1);
    expect(apart(GROUND.snow, SKY.top)).toBeGreaterThan(0.2);
  });
});

describe("who lives on Breezy Peaks, against its ground", () => {
  it.each(WAITING_GROUNDS)("shows a red panda cub on the %s from far away", (ground) => {
    // A cub is only a few pixels tall from where Milo first sees it.
    expect(apart(FRIENDS.cub.fur, GROUND[ground])).toBeGreaterThan(0.2);
    expect(apart(FRIENDS.cub.shade, GROUND[ground])).toBeGreaterThan(0.2);
  });

  it.each(OTHER_GROUNDS)("still shows a red panda cub on the %s, close behind Milo", (ground) => {
    expect(apart(FRIENDS.cub.fur, GROUND[ground])).toBeGreaterThan(0.14);
    expect(apart(FRIENDS.cub.shade, GROUND[ground])).toBeGreaterThan(0.14);
  });

  it.each([
    ["Ruby", FRIENDS.redpanda.fur],
    ["Yuki's scarf", FRIENDS.snowleopard.scarf],
    ["Yuki's spots", FRIENDS.snowleopard.spot],
    ["Skye", FRIENDS.eagle.body],
    ["Gus's rope", FRIENDS.goat.rope],
    ["Lola's blanket", FRIENDS.llama.blanket],
  ])("shows %s on grass and on snow alike", (_, colour) => {
    for (const ground of ["grass", "grassLight", "snow", "earth", "run"] as const) expect(apart(colour, GROUND[ground]), ground).toBeGreaterThan(0.14);
  });

  it("gives each friend a signpost colour of their own", () => {
    const signs = [FRIENDS.redpanda.fur, FRIENDS.snowleopard.scarf, FRIENDS.eagle.body, FRIENDS.goat.coat, FRIENDS.llama.blanket];
    for (let a = 0; a < signs.length; a++) for (let b = a + 1; b < signs.length; b++) expect(apart(signs[a], signs[b]), `${signs[a]} and ${signs[b]}`).toBeGreaterThan(0.12);
  });

  it("makes the cubs a shade brighter than their mum, but still red pandas", () => {
    expect(lightness(FRIENDS.cub.fur)).toBeGreaterThan(lightness(FRIENDS.redpanda.fur));
    expect(apart(FRIENDS.cub.fur, FRIENDS.redpanda.fur)).toBeLessThan(0.12);
    expect(apart(FRIENDS.cub.face, FRIENDS.cub.fur)).toBeGreaterThan(0.2);
  });
});

describe("what grows on Breezy Peaks", () => {
  it("has a green for every tint of fir, spruce and birch, none of them the grass they stand on", () => {
    for (const kind of ["fir", "spruce", "birch"] as const) {
      expect(NEEDLES[kind].length, kind).toBe(TREE_TINTS);
      for (const green of NEEDLES[kind]) {
        for (const grass of ["grass", "grassLight"] as const) expect(apart(green, GROUND[grass]), `${kind} ${green} on ${grass}`).toBeGreaterThan(0.08);
        // Firs and spruces climb up into the snow; birches stay down on the meadows.
        if (kind !== "birch") expect(apart(green, GROUND.snow), green).toBeGreaterThan(0.3);
      }
    }
    // Firs and spruces are darker than the birches' leaves.
    expect(lightness(NEEDLES.spruce[0])).toBeLessThan(lightness(NEEDLES.birch[0]));
  });

  it("gives the birches white bark with dark marks", () => {
    expect(lightness(BIRCH.bark)).toBeGreaterThan(0.9);
    expect(lightness(BIRCH.mark)).toBeLessThan(0.45);
  });

  it("has wildflowers in five colours a child would give five names, each bright on the grass", () => {
    expect(FLOWERS.length).toBe(FLOWER_TINTS);
    for (let a = 0; a < FLOWERS.length; a++) {
      for (let b = a + 1; b < FLOWERS.length; b++) expect(apart(FLOWERS[a], FLOWERS[b]), `${FLOWERS[a]} and ${FLOWERS[b]}`).toBeGreaterThan(0.13);
      expect(apart(FLOWERS[a], GROUND.grass), FLOWERS[a]).toBeGreaterThan(0.15);
    }
  });

  it("grows bamboo in a fresher green than the firs, with darker rings round its canes", () => {
    expect(lightness(BAMBOO.cane)).toBeGreaterThan(lightness(NEEDLES.fir[0]));
    expect(apart(BAMBOO.ring, BAMBOO.cane)).toBeGreaterThan(0.06);
    expect(apart(BAMBOO.leaf, GROUND.grass)).toBeGreaterThan(0.06);
  });

  it("puts snow on the high branches as white as the snow on the ground, with a blue shade", () => {
    expect(apart(SNOW.cap, GROUND.snow)).toBeLessThan(0.05);
    expect(blueness(SNOW.shade)).toBeGreaterThan(blueness(SNOW.cap));
  });
});

describe("the landmarks of Breezy Peaks", () => {
  it("builds Milo's chalet of warm wood under a red roof, with a door and windows that show", () => {
    expect(apart(CHALET.wall, GROUND.grass)).toBeGreaterThan(0.15);
    expect(apart(CHALET.roof, CHALET.wall)).toBeGreaterThan(0.12);
    expect(apart(CHALET.roof, SKY.middle)).toBeGreaterThan(0.3);
    expect(apart(CHALET.door, CHALET.wall)).toBeGreaterThan(0.12);
    expect(apart(CHALET.window, CHALET.wall)).toBeGreaterThan(0.2);
    expect(apart(CHALET.shutter, CHALET.wall)).toBeGreaterThan(0.15);
  });

  it("makes the rocks a cool lilac grey, each shade between two, that shows on grass and snow", () => {
    for (const ground of ["grass", "snow"] as const) {
      expect(apart(ROCK.light, GROUND[ground]), ground).toBeGreaterThan(0.1);
      expect(apart(ROCK.dark, GROUND[ground]), ground).toBeGreaterThan(0.1);
    }
    expect(lightness(ROCK.dark)).toBeLessThan(lightness(ROCK.light));
  });

  it("rings the cowbells in gold on straps that show the colour of their note", () => {
    expect(apart(BELL.metal, BELL.mouth)).toBeGreaterThan(0.3);
    expect(lightness(BELL.strap)).toBeGreaterThan(0.95);
    // The strap is painted white and takes the colour of the bell's note.
    for (const note of GEM_RAINBOW) expect(apart(note, BELL.metal), note).toBeGreaterThan(0.06);
  });

  it("flies the run's flags in red and blue, plain on the snow", () => {
    for (const flag of [FLAGS.red, FLAGS.blue]) {
      expect(apart(flag, GROUND.snow), flag).toBeGreaterThan(0.25);
      expect(apart(flag, GROUND.run), flag).toBeGreaterThan(0.25);
    }
    expect(apart(FLAGS.red, FLAGS.blue)).toBeGreaterThan(0.3);
    expect(apart(FLAGS.checkLight, FLAGS.checkDark)).toBeGreaterThan(0.5);
  });

  it("hangs bright red cabins on the cable car, plain against the sky, the snow and the grass", () => {
    for (const behind of [SKY.middle, SKY.top, SKY.horizon, GROUND.snow, GROUND.grass]) expect(apart(CABLE.cabin, behind), behind).toBeGreaterThan(0.25);
    expect(apart(CABLE.window, CABLE.cabin)).toBeGreaterThan(0.3);
    expect(apart(CABLE.rope, SKY.middle)).toBeGreaterThan(0.3);
  });

  it("marks the two pens with blue and yellow, plain from the meadow and from each other", () => {
    expect(apart(PENS.blue, PENS.yellow)).toBeGreaterThan(0.3);
    for (const pen of [PENS.blue, PENS.yellow]) expect(apart(pen, GROUND.meadow), pen).toBeGreaterThan(0.12);
  });

  it("makes the hay golden, the nest twiggy brown and the grotto's crystals glow in four colours", () => {
    expect(apart(HAY.straw, GROUND.grass)).toBeGreaterThan(0.12);
    expect(apart(NEST.twig, GROUND.snow)).toBeGreaterThan(0.3);
    expect(CRYSTALS.length).toBe(4);
    for (let a = 0; a < CRYSTALS.length; a++) {
      for (let b = a + 1; b < CRYSTALS.length; b++) expect(apart(CRYSTALS[a], CRYSTALS[b])).toBeGreaterThan(0.1);
      expect(apart(CRYSTALS[a], ROCK.dark), CRYSTALS[a]).toBeGreaterThan(0.15);
    }
  });
});

describe("the lambs and the racers of Breezy Peaks", () => {
  it("gives the lambs creamy fleece that shows on the meadow, with soft taupe faces where dark eyes show", () => {
    expect(lightness(LAMB.wool)).toBeGreaterThan(0.93);
    for (const ground of ["meadow", "grass", "grassLight"] as const) expect(apart(LAMB.wool, GROUND[ground]), ground).toBeGreaterThan(0.2);
    expect(lightness(LAMB.woolShade)).toBeLessThan(lightness(LAMB.wool));
    // The face stands apart from the fleece round it, and the eyes stand out on the face.
    expect(apart(LAMB.face, LAMB.wool)).toBeGreaterThan(0.2);
    expect(lightness(LAMB.face) - lightness(MILO.eye)).toBeGreaterThan(0.3);
    expect(lightness(LAMB.hoof)).toBeLessThan(lightness(LAMB.face));
  });

  it("hangs each lamb's bell, collar and bow in the colour of its pen, plain on its fleece", () => {
    expect(LAMB_BELLS.blue.bell).toBe(PENS.blue);
    expect(LAMB_BELLS.yellow.bell).toBe(PENS.yellow);
    for (const bell of ["blue", "yellow"] as const) {
      expect(apart(LAMB_BELLS[bell].bell, LAMB.wool), bell).toBeGreaterThan(0.2);
      expect(apart(LAMB_BELLS[bell].bell, LAMB.face), bell).toBeGreaterThan(0.2);
      expect(lightness(LAMB_BELLS[bell].shade), bell).toBeLessThan(lightness(LAMB_BELLS[bell].bell));
    }
    expect(apart(LAMB_BELLS.blue.bell, LAMB_BELLS.yellow.bell)).toBeGreaterThan(0.3);
  });

  it("makes the marmots golden brown, plain on the snow of the run, with paler muzzles and white teeth", () => {
    expect(apart(MARMOT.fur, GROUND.run)).toBeGreaterThan(0.25);
    expect(lightness(MARMOT.furShade)).toBeLessThan(lightness(MARMOT.fur));
    expect(lightness(MARMOT.muzzle)).toBeGreaterThan(lightness(MARMOT.fur) + 0.15);
    expect(apart(MARMOT.teeth, MARMOT.muzzle)).toBeGreaterThan(0.05);
    expect(lightness(MARMOT.nose)).toBeLessThan(lightness(MARMOT.fur) - 0.2);
  });

  it("gives every racer a sled of their own colour, and each marmot a hat to match, plain on the run and from one another", () => {
    const racers = Object.keys(RACERS) as (keyof typeof RACERS)[];
    expect([...racers].sort()).toEqual(["barley", "bramble", "clover", "milo"]);
    for (const racer of racers) {
      expect(apart(RACERS[racer].color, GROUND.run), racer).toBeGreaterThan(0.2);
      expect(lightness(RACERS[racer].dark), racer).toBeLessThan(lightness(RACERS[racer].color));
    }
    for (const a of racers) for (const b of racers) if (a < b) expect(apart(RACERS[a].color, RACERS[b].color), `${a} and ${b}`).toBeGreaterThan(0.2);
    // Each rider shows on their own sled: a golden marmot, or white Milo.
    for (const marmot of ["barley", "bramble", "clover"] as const) expect(apart(RACERS[marmot].color, MARMOT.fur), marmot).toBeGreaterThan(0.15);
    expect(apart(RACERS.milo.color, MILO.fur)).toBeGreaterThan(0.25);
  });
});

/** Which way round the colour wheel a colour lies, in degrees, as the eye sees it: red near 25, yellow near 90, blue near 260. */
function hue(colour: string): number {
  const [, greenRed, blueYellow] = seen(colour);
  return ((Math.atan2(blueYellow, greenRed) * 180) / Math.PI + 360) % 360;
}

describe("the holds on Gus's climbing rock", () => {
  it("paints each row of holds its own colour of the rainbow, red at the foot of the rock to violet at the top, plain on the rock", () => {
    expect(HOLD.rows).toHaveLength(CLIMB.rows);
    HOLD.rows.forEach((colour, row) => {
      for (const rock of [ROCK.light, ROCK.dark]) expect(apart(colour, rock), `row ${row}`).toBeGreaterThan(0.12);
      if (row === 0) return;
      expect(hue(colour), `row ${row}`).toBeGreaterThan(hue(HOLD.rows[row - 1]));
      expect(apart(colour, HOLD.rows[row - 1]), `row ${row}`).toBeGreaterThan(0.1);
    });
  });

  it("gives every hold a pale face in its row's colour, which its dark letter stands out on", () => {
    expect(HOLD.faces).toHaveLength(CLIMB.rows);
    HOLD.faces.forEach((face, row) => {
      const rim = HOLD.rows[row];
      expect(lightness(face), `row ${row}`).toBeGreaterThan(0.9);
      expect(lightness(face) - lightness(rim), `row ${row}`).toBeGreaterThan(0.08);
      expect(apart(face, rim), `row ${row}`).toBeGreaterThan(0.15);
      expect(Math.abs(hue(face) - hue(rim)), `row ${row}`).toBeLessThan(15);
      expect(lightness(face) - lightness(HOLD.ink), `row ${row}`).toBeGreaterThan(0.5);
    });
  });

  it("lights up the face of each hold Milo has climbed in gold, plain beside the faces still to climb, its letter as clear as ever", () => {
    // Plain enough to pick out the gold path up the whole rock from the foot, as Milo slides down past it.
    for (const face of HOLD.faces) expect(apart(HOLD.lit, face), face).toBeGreaterThan(0.16);
    expect(strength(HOLD.lit)).toBeGreaterThan(0.17);
    expect(lightness(HOLD.lit) - lightness(HOLD.ink)).toBeGreaterThan(0.45);
  });
});
