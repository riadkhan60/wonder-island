import { describe, expect, it } from "vitest";
import { apart, blueness, lightness, seen, strength } from "@/test/colours";
import { WORLD_IDS } from "@/game/world/types";
import { FRIEND_SIGNS, FRIENDS, MILO, MUSIC_BOX_COLOURS, MUSIC_GOLD } from "../../lib/palette";
import { KARTS } from "../canyon/palette";
import {
  BARRIER,
  BASIN,
  BLOCKS,
  BRICKS,
  BRICKWORK,
  BUSHES,
  CABIN,
  CONCRETE,
  CONE,
  DECK,
  DIGGER,
  DITCHES,
  GROUND,
  LEAVES,
  LIGHT,
  LORRY,
  MACHINE,
  PADDING,
  PIPES,
  PIPEWORK,
  PLAN,
  PLANKS,
  ROAD,
  ROCKS,
  ROD,
  ROLL,
  SANDS,
  SCAFFOLD,
  SHED,
  SIGNS,
  SITE,
  SKY,
  STEEL,
  STICKS,
  TIMBER,
  TUFTS,
  WATER,
  WEIGH,
} from "./palette";

const GRASSES = ["grass", "grassDeep", "grassShade"] as const;
const DIRTS = ["dirt", "dirtDark"] as const;
const SITE_COLOURS = [SITE.yellow, SITE.orange, SITE.brick];

/** How green rather than red a colour is: above 0 for greens. */
const greenness = (colour: string) => -seen(colour)[1];

describe("the builders' colours of Builder's Town", () => {
  it("keeps the three site colours apart from each other and from the grass", () => {
    SITE_COLOURS.forEach((colour, i) => {
      for (const other of SITE_COLOURS.slice(i + 1)) expect(apart(colour, other), `${colour} and ${other}`).toBeGreaterThan(0.12);
      for (const grass of GRASSES) expect(apart(colour, GROUND[grass]), `${colour} on ${grass}`).toBeGreaterThan(0.12);
    });
    // Strong, bright colours, like real safety paint.
    for (const colour of SITE_COLOURS) expect(strength(colour), colour).toBeGreaterThan(0.12);
  });

  it("keeps Milo's red apart from the brick red", () => {
    // His scarf, and his kart in the Cup: a child finds Milo by them, even in front of a brick wall.
    for (const red of [MILO.scarf, KARTS.milo.color]) expect(apart(red, SITE.brick), red).toBeGreaterThan(0.14);
  });

  it("shows the builders' colours on the dirt of the yards and the sand of the hill", () => {
    for (const colour of SITE_COLOURS) {
      for (const dirt of DIRTS) expect(apart(colour, GROUND[dirt]), `${colour} on ${dirt}`).toBeGreaterThan(0.11);
      expect(apart(colour, GROUND.sand), `${colour} on the sand`).toBeGreaterThan(0.12);
    }
  });

  it("builds in concrete, timber and steel blue, each plainly its own", () => {
    const materials = [CONCRETE.light, TIMBER.light, STEEL.light];
    materials.forEach((colour, i) => {
      for (const other of materials.slice(i + 1)) expect(apart(colour, other), `${colour} and ${other}`).toBeGreaterThan(0.1);
    });
    // Each has a darker shade of itself for the sides away from the sun.
    for (const { light, dark } of [CONCRETE, TIMBER, STEEL]) {
      expect(lightness(dark), light).toBeLessThan(lightness(light) - 0.03);
      expect(apart(dark, light), light).toBeLessThan(0.13);
    }
    expect(blueness(STEEL.light)).toBeGreaterThan(0.08);
    expect(strength(CONCRETE.light)).toBeLessThan(0.03);
  });
});

describe("the ground of Builder's Town", () => {
  it("grows its grass green, deeper and greener away from the work, in shades near enough to belong together", () => {
    for (const grass of ["grass", "grassDeep"] as const) {
      expect(greenness(GROUND[grass]), grass).toBeGreaterThan(0.09);
      expect(strength(GROUND[grass]), grass).toBeGreaterThan(0.12);
    }
    expect(lightness(GROUND.grassDeep)).toBeLessThan(lightness(GROUND.grass) - 0.03);
    expect(greenness(GROUND.grassDeep)).toBeGreaterThan(greenness(GROUND.grass));
    expect(apart(GROUND.grass, GROUND.grassDeep)).toBeLessThan(0.08);
  });

  it("shades the grass a deeper, cooler green", () => {
    expect(lightness(GROUND.grassShade)).toBeLessThan(lightness(GROUND.grassDeep) - 0.04);
    expect(blueness(GROUND.grassShade)).toBeGreaterThan(blueness(GROUND.grass));
    expect(greenness(GROUND.grassShade)).toBeGreaterThan(0.05);
  });

  it("paves the streets and the square pale, plain on the grass and nothing like the dirt", () => {
    for (const grass of GRASSES) {
      expect(apart(GROUND.paving, GROUND[grass]), grass).toBeGreaterThan(0.15);
      expect(lightness(GROUND.paving)).toBeGreaterThan(lightness(GROUND[grass]) + 0.08);
    }
    expect(strength(GROUND.paving)).toBeLessThan(0.04);
    for (const dirt of DIRTS) expect(apart(GROUND.paving, GROUND[dirt]), dirt).toBeGreaterThan(0.18);
  });

  it("packs the quarry and the yards in brown earth, plain on the grass, in two shades that belong together", () => {
    for (const dirt of DIRTS) {
      // Plain beside the sunlit grass at the edge of every yard; nothing like the shade under a tree, either.
      for (const grass of ["grass", "grassDeep"] as const) expect(apart(GROUND[dirt], GROUND[grass]), `${dirt} and ${grass}`).toBeGreaterThan(0.14);
      expect(apart(GROUND[dirt], GROUND.grassShade), `${dirt} and the shade`).toBeGreaterThan(0.1);
      expect(blueness(GROUND[dirt]), dirt).toBeLessThan(-0.03);
      expect(greenness(GROUND[dirt]), dirt).toBeLessThan(0);
    }
    expect(lightness(GROUND.dirtDark)).toBeLessThan(lightness(GROUND.dirt) - 0.02);
    expect(apart(GROUND.dirt, GROUND.dirtDark)).toBeLessThan(0.07);
  });

  it("heaps the sand hill in pale sand, and beats the footpaths in earth, both plain on the grass", () => {
    for (const grass of GRASSES) {
      expect(apart(GROUND.sand, GROUND[grass]), `sand and ${grass}`).toBeGreaterThan(0.14);
      expect(apart(GROUND.path, GROUND[grass]), `path and ${grass}`).toBeGreaterThan(0.12);
    }
    expect(lightness(GROUND.sand)).toBeGreaterThan(lightness(GROUND.dirt) + 0.15);
    expect(apart(GROUND.path, GROUND.dirt)).toBeGreaterThan(0.1);
  });

  it("browns to mud at the pond and the stream, pales to a beach by the sea, and turns as blue as the water where it goes under", () => {
    for (const grass of GRASSES) expect(apart(GROUND.bank, GROUND[grass]), grass).toBeGreaterThan(0.1);
    expect(lightness(GROUND.shore)).toBeGreaterThan(lightness(GROUND.grass) + 0.08);
    expect(lightness(GROUND.wetShore)).toBeLessThan(lightness(GROUND.shore));
    expect(apart(GROUND.seaBed, WATER.deep)).toBeLessThan(0.06);
    // The pond's bed is a cool blue-green, not the sea's deep blue.
    expect(greenness(GROUND.pondBed)).toBeGreaterThan(0.03);
    expect(blueness(GROUND.pondBed)).toBeGreaterThan(-0.03);
  });
});

describe("the sky of Builder's Town", () => {
  it("is a soft blue overhead, paling to the horizon, where far things melt away", () => {
    expect(lightness(SKY.top)).toBeLessThan(lightness(SKY.middle));
    expect(lightness(SKY.middle)).toBeLessThan(lightness(SKY.horizon));
    expect(blueness(SKY.top)).toBeGreaterThan(0.08);
    expect(blueness(SKY.horizon)).toBeGreaterThan(-0.01);
  });

  it("shows the crane's yellow, the brick and the grass against it", () => {
    for (const sky of [SKY.middle, SKY.horizon]) {
      for (const colour of [...SITE_COLOURS, GROUND.grass, GROUND.grassDeep]) expect(apart(colour, sky), `${colour} on ${sky}`).toBeGreaterThan(0.15);
    }
  });

  it("lights the town with a warm sun, a blue sky above and green grass throwing a little green back up", () => {
    expect(blueness(LIGHT.sun)).toBeLessThan(0);
    expect(lightness(LIGHT.sun)).toBeGreaterThan(0.93);
    expect(blueness(LIGHT.skyBounce)).toBeGreaterThan(0);
    expect(greenness(LIGHT.groundBounce)).toBeGreaterThan(0.03);
  });
});

describe("the streets of Builder's Town", () => {
  it("lays the streets in a cool grey tarmac, plain beside the grass, the paving and the earth", () => {
    for (const grass of GRASSES) expect(apart(ROAD.tarmac, GROUND[grass]), grass).toBeGreaterThan(0.12);
    expect(apart(ROAD.tarmac, ROAD.paving)).toBeGreaterThan(0.15);
    for (const dirt of DIRTS) expect(apart(ROAD.tarmac, GROUND[dirt]), dirt).toBeGreaterThan(0.08);
    expect(blueness(ROAD.tarmac)).toBeGreaterThan(0.015);
    expect(strength(ROAD.tarmac)).toBeLessThan(0.05);
  });

  it("edges the tarmac with concrete kerbs and a white line that a child sees on a small screen", () => {
    expect(apart(ROAD.line, ROAD.tarmac)).toBeGreaterThan(0.25);
    expect(apart(ROAD.kerb, ROAD.tarmac)).toBeGreaterThan(0.12);
    expect(apart(ROAD.line, ROAD.kerb)).toBeGreaterThan(0.1);
    for (const grass of GRASSES) expect(apart(ROAD.kerb, GROUND[grass]), grass).toBeGreaterThan(0.12);
    expect(ROAD.kerb).toBe(CONCRETE.light);
  });

  it("paves the square in pale slabs, with joints between them that show without shouting", () => {
    expect(ROAD.paving).toBe(GROUND.paving);
    expect(apart(ROAD.joint, ROAD.paving)).toBeGreaterThan(0.03);
    expect(apart(ROAD.joint, ROAD.paving)).toBeLessThan(0.09);
    expect(lightness(ROAD.joint)).toBeLessThan(lightness(ROAD.paving));
  });

  it("marks out every game's ground in the builders' yellow, plain on the paving, the tarmac, the earth and the grass", () => {
    expect(ROAD.mark).toBe(SITE.yellow);
    expect(apart(ROAD.mark, ROAD.paving)).toBeGreaterThan(0.15);
    expect(apart(ROAD.mark, ROAD.tarmac)).toBeGreaterThan(0.2);
    for (const dirt of DIRTS) expect(apart(ROAD.mark, GROUND[dirt]), dirt).toBeGreaterThan(0.15);
    for (const grass of GRASSES) expect(apart(ROAD.mark, GROUND[grass]), grass).toBeGreaterThan(0.12);
  });
});

describe("what grows and lies about in Builder's Town", () => {
  it("grows trees darker than the meadow grass, so each one stands out from it, in greens plainly their own", () => {
    for (const leaf of LEAVES) {
      expect(lightness(leaf), leaf).toBeLessThan(lightness(GROUND.grassDeep) - 0.06);
      expect(apart(leaf, GROUND.grassDeep), leaf).toBeGreaterThan(0.08);
      expect(greenness(leaf), leaf).toBeGreaterThan(0.08);
    }
    LEAVES.forEach((leaf, i) => {
      for (const other of LEAVES.slice(i + 1)) expect(apart(leaf, other), `${leaf} and ${other}`).toBeGreaterThan(0.03);
    });
  });

  it("grows bushes darker than the grass too, and flowers on them that stand right out", () => {
    for (const green of BUSHES.greens) {
      expect(lightness(green), green).toBeLessThan(lightness(GROUND.grassDeep) - 0.05);
      expect(apart(green, GROUND.grassDeep), green).toBeGreaterThan(0.06);
    }
    BUSHES.greens.forEach((green, i) => {
      for (const other of BUSHES.greens.slice(i + 1)) expect(apart(green, other), `${green} and ${other}`).toBeGreaterThan(0.04);
    });
    for (const flower of BUSHES.flowers) {
      for (const green of [...BUSHES.greens, ...LEAVES]) expect(apart(flower, green), `${flower} on ${green}`).toBeGreaterThan(0.2);
    }
  });

  it("lays grey stones, plain on the grass, each a shade between a light grey and a darker one", () => {
    for (const stone of [ROCKS.light, ROCKS.dark]) {
      for (const grass of GRASSES) expect(apart(stone, GROUND[grass]), `${stone} on ${grass}`).toBeGreaterThan(0.1);
      expect(strength(stone), stone).toBeLessThan(0.04);
    }
    expect(lightness(ROCKS.dark)).toBeLessThan(lightness(ROCKS.light) - 0.08);
  });

  it("grows tufts of long grass a little apart from the grass under them", () => {
    for (const tuft of TUFTS) {
      expect(greenness(tuft), tuft).toBeGreaterThan(0.09);
      expect(Math.min(...GRASSES.map((grass) => apart(tuft, GROUND[grass]))), tuft).toBeLessThan(0.05);
    }
    TUFTS.forEach((tuft, i) => {
      for (const other of TUFTS.slice(i + 1)) expect(apart(tuft, other), `${tuft} and ${other}`).toBeGreaterThan(0.02);
    });
  });

  it("gives the builders' things their own colours: orange cones with a white band, pipes in three, bricks in three shades of brick", () => {
    expect(CONE.body).toBe(SITE.orange);
    expect(apart(CONE.band, CONE.body)).toBeGreaterThan(0.25);
    expect(apart(CONE.foot, CONE.body)).toBeGreaterThan(0.25);
    PIPES.colours.forEach((pipe, i) => {
      for (const other of PIPES.colours.slice(i + 1)) expect(apart(pipe, other), `${pipe} and ${other}`).toBeGreaterThan(0.12);
      expect(apart(pipe, PIPES.inside), pipe).toBeGreaterThan(0.25);
      for (const grass of GRASSES) expect(apart(pipe, GROUND[grass]), `${pipe} on ${grass}`).toBeGreaterThan(0.1);
    });
    expect(BRICKS).toContain(SITE.brick);
    for (const brick of BRICKS) {
      expect(apart(brick, SITE.brick), brick).toBeLessThan(0.06);
      // Milo stands out against a stack of bricks by his scarf.
      expect(apart(brick, MILO.scarf), brick).toBeGreaterThan(0.14);
      expect(apart(brick, KARTS.milo.color), brick).toBeGreaterThan(0.12);
    }
    expect(apart(BRICKS[0], BRICKS[BRICKS.length - 1])).toBeGreaterThan(0.08);
    expect(lightness(BRICKS[0])).toBeGreaterThan(lightness(BRICKS[BRICKS.length - 1]));
    // The pallets are timber.
    expect(apart(TIMBER.light, GROUND.dirt)).toBeGreaterThan(0.1);
  });
});

describe("the landmarks of Builder's Town", () => {
  it("boards each house's dark door hole across in timber, under concrete lintels that show on the brick, with a timber porch out to its door", () => {
    expect(lightness(BRICKWORK.hole)).toBeLessThan(0.4);
    expect(apart(BRICKWORK.board, BRICKWORK.hole)).toBeGreaterThan(0.3);
    expect(apart(BRICKWORK.board, SITE.brick)).toBeGreaterThan(0.2);
    expect(apart(BRICKWORK.hole, SITE.brick)).toBeGreaterThan(0.2);
    expect(apart(BRICKWORK.lintel, SITE.brick)).toBeGreaterThan(0.25);
    expect(apart(BRICKWORK.slab, SITE.brick)).toBeGreaterThan(0.2);
    for (const grass of GRASSES) expect(apart(BRICKWORK.porch, GROUND[grass]), grass).toBeGreaterThan(0.12);
    expect(apart(BRICKWORK.porch, BRICKWORK.board)).toBeGreaterThan(0.08);
  });

  it("puts up the scaffolding in grey steel tubes and timber planks, plain against the brick, the grass and the sky", () => {
    expect(apart(SCAFFOLD.pole, SITE.brick)).toBeGreaterThan(0.2);
    for (const grass of GRASSES) expect(apart(SCAFFOLD.pole, GROUND[grass]), grass).toBeGreaterThan(0.12);
    expect(apart(SCAFFOLD.pole, SKY.middle)).toBeGreaterThan(0.12);
    expect(apart(SCAFFOLD.plank, SCAFFOLD.pole)).toBeGreaterThan(0.1);
    expect(strength(SCAFFOLD.pole)).toBeLessThan(0.03);
  });

  it("paints the site hut steel blue under a darker roof, with a yellow door and pale windows that a child spots from the start", () => {
    expect(CABIN.wall).toBe(STEEL.light);
    expect(CABIN.door).toBe(SITE.yellow);
    expect(apart(CABIN.door, CABIN.wall)).toBeGreaterThan(0.3);
    expect(apart(CABIN.window, CABIN.wall)).toBeGreaterThan(0.25);
    expect(apart(CABIN.roof, CABIN.wall)).toBeGreaterThan(0.1);
    expect(apart(CABIN.roof, SKY.middle)).toBeGreaterThan(0.25);
    for (const grass of GRASSES) expect(apart(CABIN.wall, GROUND[grass]), grass).toBeGreaterThan(0.15);
    expect(lightness(CABIN.shade)).toBeLessThan(lightness(CABIN.wall));
  });

  it("builds the digger's shed of concrete under an orange roof, its doorway framed in yellow and darker inside, its shutter rolled up in grey", () => {
    expect(SHED.roof).toBe(SITE.orange);
    expect(SHED.frame).toBe(SITE.yellow);
    expect(apart(SHED.roof, SKY.middle)).toBeGreaterThan(0.2);
    expect(apart(SHED.inside, SHED.wall)).toBeGreaterThan(0.2);
    expect(lightness(SHED.inside)).toBeLessThan(lightness(SHED.wall));
    expect(apart(SHED.frame, SHED.wall)).toBeGreaterThan(0.12);
    expect(apart(SHED.shutter, SHED.frame)).toBeGreaterThan(0.12);
    for (const grass of GRASSES) expect(apart(SHED.wall, GROUND[grass]), grass).toBeGreaterThan(0.15);
    expect(lightness(SHED.shade)).toBeLessThan(lightness(SHED.wall));
  });

  it("heaps Bea's lodge and dam of mud and sticks, plain on the grass, the bank and the water, with a dark doorway", () => {
    for (const grass of GRASSES) expect(apart(STICKS.mud, GROUND[grass]), grass).toBeGreaterThan(0.15);
    expect(apart(STICKS.mud, GROUND.bank)).toBeGreaterThan(0.15);
    expect(apart(STICKS.mud, WATER.shallow)).toBeGreaterThan(0.3);
    expect(apart(STICKS.mud, WATER.deep)).toBeGreaterThan(0.2);
    expect(apart(STICKS.door, STICKS.mud)).toBeGreaterThan(0.2);
    expect(lightness(STICKS.door)).toBeLessThan(lightness(STICKS.mud));
    // Sticks of two browns, each near enough the mud to belong with it, and far enough from each other to show.
    for (const stick of [STICKS.light, STICKS.dark]) expect(apart(stick, STICKS.mud), stick).toBeLessThan(0.12);
    expect(apart(STICKS.light, STICKS.dark)).toBeGreaterThan(0.1);
  });

  it("walls the fountain in brick under a concrete coping that both show on the square, round water bluer than the stone", () => {
    expect(BASIN.wall).toBe(SITE.brick);
    expect(apart(BASIN.wall, GROUND.paving)).toBeGreaterThan(0.25);
    expect(apart(BASIN.foot, GROUND.paving)).toBeGreaterThan(0.25);
    expect(apart(BASIN.coping, BASIN.wall)).toBeGreaterThan(0.25);
    expect(apart(BASIN.water, BASIN.coping)).toBeGreaterThan(0.12);
    expect(apart(BASIN.water, GROUND.paving)).toBeGreaterThan(0.12);
    expect(blueness(BASIN.water)).toBeGreaterThan(0.05);
    expect(apart(BASIN.column, GROUND.paving)).toBeGreaterThan(0.12);
  });

  it("paints the machines safety yellow with a darker shade, clear glass and orange pegs, standing on concrete", () => {
    expect(MACHINE.steel).toBe(SITE.yellow);
    expect(lightness(MACHINE.shade)).toBeLessThan(lightness(MACHINE.steel) - 0.05);
    expect(apart(MACHINE.shade, MACHINE.steel)).toBeLessThan(0.16);
    expect(apart(MACHINE.glass, MACHINE.steel)).toBeGreaterThan(0.2);
    expect(apart(MACHINE.peg, MACHINE.steel)).toBeGreaterThan(0.12);
    expect(apart(MACHINE.weight, MACHINE.steel)).toBeGreaterThan(0.3);
    expect(apart(MACHINE.steel, SKY.middle)).toBeGreaterThan(0.2);
    expect(apart(MACHINE.steel, GROUND.paving)).toBeGreaterThan(0.12);
    expect(apart(MACHINE.steel, GROUND.dirt)).toBeGreaterThan(0.15);
  });

  it("fences the new road in yellow posts with orange and white rails, and gives the cushion a pale top over an orange side", () => {
    expect(BARRIER.post).toBe(SITE.yellow);
    expect(BARRIER.rail).toBe(SITE.orange);
    for (const grass of GRASSES) {
      expect(apart(BARRIER.rail, GROUND[grass]), grass).toBeGreaterThan(0.2);
      expect(apart(BARRIER.band, GROUND[grass]), grass).toBeGreaterThan(0.2);
      expect(apart(BARRIER.post, GROUND[grass]), grass).toBeGreaterThan(0.12);
      expect(apart(PADDING.top, GROUND[grass]), grass).toBeGreaterThan(0.15);
    }
    expect(apart(BARRIER.rail, BARRIER.band)).toBeGreaterThan(0.25);
    expect(apart(BARRIER.foot, BARRIER.post)).toBeGreaterThan(0.3);
    expect(PADDING.side).toBe(SITE.orange);
    expect(apart(PADDING.top, PADDING.side)).toBeGreaterThan(0.2);
    // The seam round the cushion is a shade of its side.
    expect(apart(PADDING.seam, PADDING.side)).toBeLessThan(0.1);
    expect(lightness(PADDING.seam)).toBeLessThan(lightness(PADDING.side));
  });

  it("decks the road bridge in concrete and tarmac between steel railings with yellow hand rails, plain over the water", () => {
    expect(DECK.top).toBe(ROAD.tarmac);
    expect(DECK.line).toBe(ROAD.line);
    expect(apart(DECK.slab, WATER.shallow)).toBeGreaterThan(0.12);
    expect(apart(DECK.slab, WATER.deep)).toBeGreaterThan(0.12);
    expect(apart(DECK.rail, DECK.top)).toBeGreaterThan(0.1);
    expect(apart(DECK.handrail, DECK.rail)).toBeGreaterThan(0.3);
  });
});

describe("the town's music box", () => {
  const [bottom, top] = MUSIC_BOX_COLOURS.town;

  it("is a charcoal no other world's box could be taken for, deeper below and lighter above", () => {
    for (const id of WORLD_IDS) if (id !== "town") expect(apart(top, MUSIC_BOX_COLOURS[id][1]), id).toBeGreaterThan(0.12);
    expect(lightness(top)).toBeLessThan(0.5);
    expect(strength(top)).toBeLessThan(0.05);
    expect(lightness(bottom)).toBeLessThan(lightness(top));
  });

  it("shows plainly on the fresh grass of its corner, and its gold shows on it", () => {
    for (const green of [GROUND.grass, GROUND.grassDeep]) {
      expect(apart(top, green)).toBeGreaterThan(0.2);
      expect(apart(bottom, green)).toBeGreaterThan(0.2);
    }
    for (const gold of [MUSIC_GOLD.light, MUSIC_GOLD.dark]) {
      expect(apart(top, gold)).toBeGreaterThan(0.3);
      expect(apart(bottom, gold)).toBeGreaterThan(0.3);
    }
  });
});

describe("the friends of Builder's Town", () => {
  const TOWN_FRIENDS = ["bea", "digby", "nell", "hazel", "mabel", "sprout", "wilf"] as const;

  it("gives each friend a signpost colour of their own", () => {
    const signs = TOWN_FRIENDS.map((id) => FRIEND_SIGNS[id]);
    for (let a = 0; a < signs.length; a++) {
      for (let b = a + 1; b < signs.length; b++) expect(apart(signs[a], signs[b]), `${TOWN_FRIENDS[a]} and ${TOWN_FRIENDS[b]}`).toBeGreaterThan(0.12);
    }
  });

  it("dresses Bea and Digby in the builders' own safety yellow and orange", () => {
    expect(FRIENDS.beaver.hat).toBe(SITE.yellow);
    expect(FRIENDS.badger.muff).toBe(SITE.orange);
  });

  it.each(["grass", "grassDeep"] as const)("shows a beaver kit on the %s from far away", (ground) => {
    // A kit is only a few pixels tall from where Milo first sees it.
    expect(apart(FRIENDS.beaverkit.fur, GROUND[ground])).toBeGreaterThan(0.2);
    expect(apart(FRIENDS.beaverkit.shade, GROUND[ground])).toBeGreaterThan(0.2);
  });

  it("still shows a beaver kit in the shade on the grass, close behind Milo", () => {
    expect(apart(FRIENDS.beaverkit.fur, GROUND.grassShade)).toBeGreaterThan(0.14);
    expect(apart(FRIENDS.beaverkit.shade, GROUND.grassShade)).toBeGreaterThan(0.14);
  });

  it("lets Digby's and Wilf's dark eyes show on the dark stripes and fur round them", () => {
    expect(apart(MILO.eye, FRIENDS.badger.stripe)).toBeGreaterThan(0.12);
    expect(apart(MILO.eye, FRIENDS.mole.fur)).toBeGreaterThan(0.2);
  });
});

describe("the pieces of the building games", () => {
  const BLOCK_COLOURS = ["red", "yellow", "blue", "green", "orange"] as const;

  it("paints the crane's five blocks in colours a child can name, each apart from the others, from the earth they wait on and from the plan's sheet", () => {
    BLOCK_COLOURS.forEach((colour, i) => {
      for (const other of BLOCK_COLOURS.slice(i + 1)) expect(apart(BLOCKS[colour].main, BLOCKS[other].main), `${colour} and ${other}`).toBeGreaterThan(0.14);
      for (const dirt of DIRTS) expect(apart(BLOCKS[colour].main, GROUND[dirt]), `${colour} on ${dirt}`).toBeGreaterThan(0.14);
      expect(apart(BLOCKS[colour].main, PLAN.yard), `${colour} on its spot`).toBeGreaterThan(0.14);
      expect(apart(BLOCKS[colour].main, PLAN.pad), `${colour} on the pad`).toBeGreaterThan(0.14);
      expect(apart(BLOCKS[colour].main, PLAN.sheet), `${colour} on the plan`).toBeGreaterThan(0.14);
      // Bright, like painted toy blocks.
      expect(strength(BLOCKS[colour].main), colour).toBeGreaterThan(0.12);
    });
    // Each is the colour its name says.
    expect(blueness(BLOCKS.blue.main)).toBeGreaterThan(0.1);
    expect(greenness(BLOCKS.green.main)).toBeGreaterThan(0.1);
    expect(greenness(BLOCKS.red.main)).toBeLessThan(-0.12);
    expect(lightness(BLOCKS.yellow.main)).toBeGreaterThan(lightness(BLOCKS.orange.main) + 0.08);
    expect(lightness(BLOCKS.orange.main)).toBeGreaterThan(lightness(BLOCKS.red.main) + 0.06);
  });

  it("shades each block with a deeper tone of its own colour", () => {
    for (const colour of BLOCK_COLOURS) {
      expect(lightness(BLOCKS[colour].shade), colour).toBeLessThan(lightness(BLOCKS[colour].main) - 0.05);
      expect(apart(BLOCKS[colour].shade, BLOCKS[colour].main), colour).toBeLessThan(0.16);
    }
  });

  it("marks where the blocks wait in pale squares on the earth, builds on a concrete pad edged in yellow, and shows the plan on a pale sheet in a timber frame", () => {
    for (const dirt of DIRTS) {
      expect(apart(PLAN.yard, GROUND[dirt]), dirt).toBeGreaterThan(0.1);
      expect(apart(PLAN.pad, GROUND[dirt]), dirt).toBeGreaterThan(0.12);
    }
    expect(PLAN.edge).toBe(SITE.yellow);
    expect(apart(PLAN.edge, PLAN.pad)).toBeGreaterThan(0.12);
    expect(apart(PLAN.frame, PLAN.sheet)).toBeGreaterThan(0.2);
    expect(lightness(PLAN.sheet)).toBeGreaterThan(0.9);
  });

  it("heaps sand paler than the earth and the boxes it is tipped into, deeper at a heap's foot", () => {
    for (const sand of [SANDS.light, SANDS.shade]) {
      for (const dirt of DIRTS) expect(apart(sand, GROUND[dirt]), `${sand} on ${dirt}`).toBeGreaterThan(0.11);
      expect(apart(sand, DIGGER.inside), `${sand} in the bucket`).toBeGreaterThan(0.3);
    }
    expect(apart(SANDS.light, LORRY.crate)).toBeGreaterThan(0.05);
    expect(apart(SANDS.light, LORRY.rim)).toBeGreaterThan(0.12);
    expect(lightness(SANDS.shade)).toBeLessThan(lightness(SANDS.light) - 0.05);
    expect(apart(SANDS.shade, SANDS.light)).toBeLessThan(0.14);
  });

  it("paints the truck a bright blue, plain on the earth and apart from the yellow digger, with boxes of new timber on a grey bed", () => {
    for (const dirt of DIRTS) {
      expect(apart(LORRY.body, GROUND[dirt]), dirt).toBeGreaterThan(0.2);
      expect(apart(LORRY.crate, GROUND[dirt]), dirt).toBeGreaterThan(0.12);
    }
    expect(apart(LORRY.body, DIGGER.body)).toBeGreaterThan(0.3);
    expect(blueness(LORRY.body)).toBeGreaterThan(0.06);
    expect(lightness(LORRY.shade)).toBeLessThan(lightness(LORRY.body) - 0.05);
    expect(apart(LORRY.shade, LORRY.body)).toBeLessThan(0.14);
    expect(apart(LORRY.glass, LORRY.body)).toBeGreaterThan(0.2);
    expect(apart(LORRY.crate, LORRY.bed)).toBeGreaterThan(0.15);
    expect(apart(LORRY.rim, LORRY.crate)).toBeGreaterThan(0.1);
    expect(apart(LORRY.hub, LORRY.tyre)).toBeGreaterThan(0.3);
    expect(apart(LORRY.lamp, LORRY.body)).toBeGreaterThan(0.3);
  });

  it("writes numbers in dark ink on pale boards, rimmed in orange on grey masts", () => {
    expect(apart(SIGNS.ink, SIGNS.board)).toBeGreaterThan(0.6);
    expect(SIGNS.rim).toBe(SITE.orange);
    expect(apart(SIGNS.rim, SIGNS.board)).toBeGreaterThan(0.25);
    expect(apart(SIGNS.board, SKY.middle)).toBeGreaterThan(0.1);
    for (const dirt of DIRTS) expect(apart(SIGNS.mast, GROUND[dirt]), dirt).toBeGreaterThan(0.12);
  });

  it("digs the ditches in wet mud with water down the middle, plain on the earth of the new road, and bridges them in new timber that shows on both", () => {
    for (const dirt of DIRTS) {
      expect(apart(DITCHES.mud, GROUND[dirt]), dirt).toBeGreaterThan(0.11);
      expect(apart(DITCHES.water, GROUND[dirt]), dirt).toBeGreaterThan(0.2);
      expect(apart(DITCHES.edge, GROUND[dirt]), dirt).toBeGreaterThan(0.12);
    }
    expect(lightness(DITCHES.mud)).toBeLessThan(lightness(GROUND.dirtDark) - 0.08);
    expect(lightness(DITCHES.deep)).toBeLessThan(lightness(DITCHES.mud) - 0.05);
    expect(apart(DITCHES.deep, DITCHES.mud)).toBeLessThan(0.14);
    expect(blueness(DITCHES.water)).toBeGreaterThan(0.05);
    expect(apart(DITCHES.water, DITCHES.mud)).toBeGreaterThan(0.3);
    for (const timber of [PLANKS.light, PLANKS.dark]) {
      for (const under of [DITCHES.mud, DITCHES.deep, DITCHES.water, GROUND.dirt, GROUND.dirtDark]) expect(apart(timber, under), `${timber} on ${under}`).toBeGreaterThan(0.12);
    }
  });

  it("lays each plank in two timbers step by step, with dark notches and dark ink, and stripes the measuring rod red and white", () => {
    // Two tones that belong together and still count as one, two, three.
    expect(apart(PLANKS.light, PLANKS.dark)).toBeGreaterThan(0.06);
    expect(apart(PLANKS.light, PLANKS.dark)).toBeLessThan(0.14);
    for (const timber of [PLANKS.light, PLANKS.dark]) {
      expect(apart(PLANKS.notch, timber), timber).toBeGreaterThan(0.35);
      expect(apart(PLANKS.ink, timber), timber).toBeGreaterThan(0.4);
      expect(lightness(PLANKS.side)).toBeLessThan(lightness(timber) - 0.05);
    }
    expect(apart(ROD.red, ROD.white)).toBeGreaterThan(0.4);
    // The rod is laid over the open ditch, before its plank.
    for (const band of [ROD.red, ROD.white]) {
      for (const under of [DITCHES.mud, DITCHES.deep, DITCHES.water]) expect(apart(band, under), `${band} on ${under}`).toBeGreaterThan(0.14);
    }
  });

  it("loads the weighbridge with brick-red bricks, dark iron blocks and a brown sack, each plain on its steel pan, beside a blue truck", () => {
    for (const brick of BRICKS) {
      expect(apart(brick, WEIGH.pan), brick).toBeGreaterThan(0.2);
      // On the little truck's bed, where they are seen from the side, mostly against what is behind them.
      expect(apart(brick, LORRY.bed), brick).toBeGreaterThan(0.15);
    }
    expect(apart(WEIGH.block, WEIGH.pan)).toBeGreaterThan(0.25);
    expect(apart(WEIGH.line, WEIGH.block)).toBeGreaterThan(0.12);
    expect(apart(WEIGH.sack, WEIGH.pan)).toBeGreaterThan(0.12);
    expect(apart(WEIGH.tie, WEIGH.sack)).toBeGreaterThan(0.15);
    expect(apart(LORRY.body, WEIGH.pan)).toBeGreaterThan(0.2);
    // The pans and their hangers show against the yellow beam and the sky behind them.
    expect(apart(WEIGH.pan, MACHINE.steel)).toBeGreaterThan(0.15);
    expect(apart(WEIGH.hanger, SKY.middle)).toBeGreaterThan(0.3);
    for (const dirt of DIRTS) expect(apart(WEIGH.pan, GROUND[dirt]), dirt).toBeGreaterThan(0.15);
  });

  it("rolls a blue barrel with two-tone ends down a timber ramp into a yellow cart, over white marks on the earth", () => {
    for (const dirt of DIRTS) {
      expect(apart(ROLL.drum, GROUND[dirt]), dirt).toBeGreaterThan(0.2);
      expect(apart(ROLL.board, GROUND[dirt]), dirt).toBeGreaterThan(0.1);
      expect(apart(ROLL.cart, GROUND[dirt]), dirt).toBeGreaterThan(0.15);
      expect(apart(ROLL.mark, GROUND[dirt]), dirt).toBeGreaterThan(0.2);
    }
    expect(blueness(ROLL.drum)).toBeGreaterThan(0.06);
    expect(apart(ROLL.drum, ROLL.board)).toBeGreaterThan(0.25);
    expect(ROLL.cart).toBe(SITE.yellow);
    expect(apart(ROLL.drum, ROLL.cart)).toBeGreaterThan(0.3);
    // The quarters on the barrel's ends are what show it rolling.
    expect(apart(ROLL.capLight, ROLL.capDark)).toBeGreaterThan(0.4);
    expect(apart(ROLL.band, ROLL.drum)).toBeGreaterThan(0.08);
    expect(apart(ROLL.wheel, ROLL.cart)).toBeGreaterThan(0.4);
    expect(apart(ROLL.ink, ROLL.gauge)).toBeGreaterThan(0.6);
  });

  it("lays orange pipes on concrete slabs, with dark windows that turn blue with water, and lights a slab in gold", () => {
    for (const dirt of DIRTS) {
      expect(apart(PIPEWORK.slab, GROUND[dirt]), dirt).toBeGreaterThan(0.12);
      expect(apart(PIPEWORK.lit, GROUND[dirt]), dirt).toBeGreaterThan(0.2);
    }
    expect(PIPEWORK.pipe).toBe(PIPES.colours[1]);
    for (const slab of [PIPEWORK.slab, PIPEWORK.lit]) {
      expect(apart(PIPEWORK.pipe, slab), slab).toBeGreaterThan(0.14);
      expect(apart(PIPEWORK.cursor, slab), slab).toBeGreaterThan(0.1);
    }
    expect(apart(PIPEWORK.lit, PIPEWORK.slab)).toBeGreaterThan(0.15);
    expect(apart(PIPEWORK.window, PIPEWORK.pipe)).toBeGreaterThan(0.35);
    expect(blueness(PIPEWORK.water)).toBeGreaterThan(0.1);
    expect(apart(PIPEWORK.water, PIPEWORK.pipe)).toBeGreaterThan(0.3);
    expect(apart(PIPEWORK.water, PIPEWORK.window)).toBeGreaterThan(0.3);
    expect(apart(PIPEWORK.collar, PIPEWORK.pipe)).toBeGreaterThan(0.05);
    expect(apart(PIPEWORK.collar, PIPEWORK.pipe)).toBeLessThan(0.16);
    expect(apart(PIPEWORK.wheel, PIPEWORK.tap)).toBeGreaterThan(0.25);
    // The fountain's spray is pale water, plain against the brick, the square and the sky.
    for (const behind of [BASIN.wall, BASIN.water, GROUND.paving, SKY.middle]) expect(apart(PIPEWORK.spray, behind), behind).toBeGreaterThan(0.05);
    expect(lightness(PIPEWORK.spray)).toBeGreaterThan(0.9);
  });
});
