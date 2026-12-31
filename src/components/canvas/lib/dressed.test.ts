import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_UPGRADES, STRENGTHS } from "@/game/config/graphics";
import { groundMaterial, carpetMaterial } from "../chapter/fieldFlowers";
import { sparkMaterial } from "../effects/sparks";
import { newGround } from "../world/groundMaterial";
import { arrowMaterial } from "../minigames/helpMarks";
import { newGlow, newMelting } from "../worlds/funfair/glow";
import { REEF_LOOK } from "../worlds/reef/look";
import { lookOf, takeLook } from "./look";
import { coatsMaterial, newProp, propMaterial, roadMaterial, rugMaterial, sceneryMaterial, signMaterial, solidMaterial, starMaterial, stillMaterial } from "./materials";

const folder = join(process.cwd(), "src/components/canvas");
const files = readdirSync(folder, { recursive: true })
  .map(String)
  .filter((name) => /(?<!\.test)\.tsx?$/.test(name));

/** Lit by the sun and yet not dressed, each for a reason of its own. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  "chapter/SeaScene.tsx": "the bed of the sea is only a color under the water",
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
    // The falls and the book have two each.
    expect(bare.length).toBe(Object.keys(LEFT_OUT).length + 2);
  });

  it("keeps the names its shaders had, so that with all upgrades off nothing is made that was not made before", () => {
    const names = Object.fromEntries(
      [solidMaterial, stillMaterial, roadMaterial, rugMaterial, coatsMaterial, propMaterial, newProp("cloud"), sceneryMaterial, newGround(), newMelting("rider"), newGlow("lantern"), sparkMaterial(), groundMaterial, carpetMaterial, REEF_LOOK.groundMaterial!].map((material) => [material.name, material.customProgramCacheKey()]),
    );
    expect(names).toEqual({
      solid: "",
      still: "",
      road: "",
      rug: "",
      coats: "",
      prop: "prop-see-through-swells-3",
      cloud: "prop-see-through-swells-3",
      scenery: "scenery-tint-sway-parts-see-through-swells-4",
      ground: "ground-3",
      rider: "fair-lit-see-through",
      lantern: "fair-glow-see-through",
      // The sparkles have no name.
      "": "sparks",
      "field-ground": "field-ground-5",
      "field-carpet": "field-carpet-3",
      "reef-sand": "reef-sand",
    });
  });
});

describe("what a child looks for", () => {
  it("has a kind of its own, so that an upgrade can leave it as plain to see as it was: stars, gems, signs, the marks over somebody's head and the arrows of the games", () => {
    for (const material of [starMaterial, signMaterial, arrowMaterial]) {
      expect(material.customProgramCacheKey(), material.name).toBe("prize");
      takeLook(STRENGTHS.high);
      expect(material.customProgramCacheKey(), material.name).toBe(`prize${lookOf("prize")}`);
      takeLook(NO_UPGRADES);
    }
    const gems = readFileSync(join(folder, "collectibles/Treasures.tsx"), "utf8");
    expect(gems).toMatch(/gemMaterial = useMemo\(\(\) => \{[\s\S]{0,120}?dress\(new THREE\.MeshLambertMaterial\(\{[^}]*\}\), "prize", "prize"\)/);
  });
});

describe("what is nobody", () => {
  it("is not taken for somebody: the cliff of the falls, the lawns in the lagoon, the tracks and their turntable, and the rugs", () => {
    const sourceOf = (name: string) => readFileSync(join(folder, name), "utf8");
    for (const name of ["worlds/jungle/Falls.tsx", "worlds/airfield/Lagoon.tsx", "worlds/railway/rails.ts", "world/PlayMats.tsx"]) expect(sourceOf(name), name).not.toMatch(/\bsolidMaterial\b/);
    expect(sourceOf("worlds/railway/Engines.tsx")).toMatch(/ref=\{ref\} geometry=\{geometry\} material=\{trackMaterial\}/);
  });

  it("follows the look of its own kind", () => {
    takeLook(STRENGTHS.high);
    expect(stillMaterial.customProgramCacheKey()).toBe(lookOf("prop"));
    expect(rugMaterial.customProgramCacheKey()).toBe(lookOf("paint"));
    takeLook(NO_UPGRADES);
  });
});

describe("what goes into a batch", () => {
  it("leaves behind the marks of what it is made of, as a batch wants the same of every shape", () => {
    const into = files.flatMap((name) => [...readFileSync(join(folder, name), "utf8").matchAll(/\.addGeometry\((.*)/g)].map(([, what]) => `${name}: ${what}`));
    expect(into.length).toBeGreaterThan(6);
    // The light copies for the mirror in the water never had any: they are made of the same three things, whatever they are copies of.
    expect(into.filter((one) => !one.includes(": withoutMarks(") && !one.startsWith("upgrades/mirrored/"))).toEqual([]);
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
