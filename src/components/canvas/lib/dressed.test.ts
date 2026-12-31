import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { groundMaterial, carpetMaterial } from "../chapter/fieldFlowers";
import { newGround } from "../world/groundMaterial";
import { newMelting } from "../worlds/funfair/glow";
import { REEF_LOOK } from "../worlds/reef/look";
import { coatsMaterial, newProp, propMaterial, roadMaterial, sceneryMaterial, solidMaterial } from "./materials";

const folder = join(process.cwd(), "src/components/canvas");
const files = readdirSync(folder, { recursive: true })
  .map(String)
  .filter((name) => /(?<!\.test)\.tsx?$/.test(name));

/** Lit by the sun and yet not dressed, each for a reason of its own. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  "chapter/SeaScene.tsx": "the bed of the sea is only a color under the water",
  "collectibles/Treasures.tsx": "gems glow by themselves, in the shade as well",
  "lib/materials.ts": "stars glow by themselves, in the shade as well",
  "storybook/paints.ts": "the pictures of a book are the same in every look",
  "world/cloudLook.ts": "nothing throws a shadow on a cloud",
  "worlds/funfair/bubble.ts": "the balls are clear",
  "worlds/jungle/Falls.tsx": "water and its foam, twice",
  "worlds/peaks/RaceSleds.tsx": "puffs of snow in the air",
};

describe("what the sun shines on", () => {
  it("is drawn with a dressed material, so that every upgrade reaches all of it and no shadow changes from one thing to the next", () => {
    const bare = files.flatMap((name) => {
      const source = readFileSync(join(folder, name), "utf8");
      const made = [...source.matchAll(/new THREE\.MeshLambertMaterial\(|<meshLambertMaterial|\b(?:solid|prop|scenery|road)Material\.clone\(\)/g)];
      return made.filter(({ index }) => !/\bdress\(\s*$/.test(source.slice(0, index))).map(() => name.replaceAll("\\", "/"));
    });
    expect(files.length).toBeGreaterThan(300);
    expect([...new Set(bare)].sort()).toEqual(Object.keys(LEFT_OUT).sort());
    // The shared materials have one of their own that is left out, and the falls and the book two each.
    expect(bare.length).toBe(Object.keys(LEFT_OUT).length + 2);
  });

  it("keeps the names its shaders had, so that with all upgrades off nothing is made that was not made before", () => {
    const names = Object.fromEntries(
      [solidMaterial, roadMaterial, coatsMaterial, propMaterial, newProp("cloud"), sceneryMaterial, newGround(), newMelting("rider"), groundMaterial, carpetMaterial, REEF_LOOK.groundMaterial!].map((material) => [material.name, material.customProgramCacheKey()]),
    );
    expect(names).toEqual({
      solid: "",
      road: "",
      coats: "",
      prop: "prop-see-through-swells-3",
      cloud: "prop-see-through-swells-3",
      scenery: "scenery-tint-sway-parts-see-through-swells-4",
      ground: "ground-3",
      rider: "fair-lit-see-through",
      "field-ground": "field-ground-5",
      "field-carpet": "field-carpet-3",
      "reef-sand": "reef-sand",
    });
  });
});

describe("the look that is chosen", () => {
  it("is told to the shaders before anything is drawn, and a picture at rest is drawn once more for it", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    // The first thing in the scene: what stands before everything else has its effect before anything is drawn.
    expect(scene).toMatch(/<>\s*<LookKeeper \/>\s*<GameClock \/>/);
    const keeper = readFileSync("src/components/canvas/world/LookKeeper.tsx", "utf8");
    expect(keeper).toMatch(/useLayoutEffect\(\(\) => \{\s*if \(takeLook\(strengths\)\) invalidate\(\);/);
  });
});
