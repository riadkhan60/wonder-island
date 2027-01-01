import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { NO_UPGRADES } from "@/game/config/graphics";
import { SUN } from "@/game/world/light";
import { ALL_WORLDS } from "@/game/world/worlds";
import { given, returned, worksOut } from "@/test/glsl";
import { grownOn, type Grown } from "@/test/grown";
import { madeAt } from "../lib/geometry";
import { takeLook, type Kind, type Shader } from "../lib/look";
import { SURFACES, type Surface } from "../lib/surfaces";
import { SHADOW_DEPTH } from "../world/sunShadow";
import { leafMaterial } from "./leafCards";
import { CARD as CARD_CORNERS, CLUSTERS, inCell, NEEDLES } from "./leafPicture";
import { sunlitLeaves } from "./sunlitLeaves";

const plain = (more = ""): Shader => ({ uniforms: {}, vertexShader: more + THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }) as unknown as Shader;
const lit = (strength: 1 | 2, kind: Kind = "scenery", more = ""): Shader => {
  const shader = plain(more);
  sunlitLeaves.apply(shader, strength, kind);
  return shader;
};
const { vertexShader, fragmentShader } = lit(2);

/** How much of the sun comes out of each of the three, by how straight it is turned to the sun: 1 to it, -1 away from it. */
const LUMP = worksOut(returned(fragmentShader, "throughLump"), "faces");
const LEAF = worksOut(returned(fragmentShader, "throughLeaf"), "faces");
const SHEET = worksOut(returned(fragmentShader, "throughSheet"), "faces");
/** How much of that goes to the eye, by how far that looks towards the sun: 1 straight to it, -1 straight away from it. */
const eye = worksOut(returned(vertexShader, "reachesEye"), "towards");
const TURNS = Array.from({ length: 41 }, (_, i) => -1 + i / 20);

/** The colour that comes through something of this colour. `far` says how long the way was. */
function through(own: readonly [number, number, number], far = 0): number[] {
  const [r, g, b] = own;
  const most = worksOut(given(fragmentShader, "most"), "own")({ r, g, b });
  const green = worksOut(given(fragmentShader, "green"), "own", "most")({ r, g, b }, most);
  // What is written for three colours at once, for one of them.
  const alone = (text: string, color: number) => text.replace(/vec3\( ([-\w.+*, ]+) \)/g, (_all, parts: string) => `( ${parts.split(", ")[parts.includes(",") ? color : 0]} )`).replace(/\bown\.g\b/g, "middle").replace(/\bown\b(?!\.)/g, "one");
  return own.map((one, color) => {
    const hue = worksOut(alone(given(fragmentShader, "hue"), color), "one", "most")(one, most);
    const deep = worksOut(alone(given(fragmentShader, "deep"), color), "one", "hue", "far")(one, hue, far);
    return worksOut(alone(returned(fragmentShader, "colorThrough"), color), "deep", "green", "far", "middle")(deep, green, far, g);
  });
}

describe("what is thin", () => {
  it("lets the sun through on the side that is turned away from it, and nothing where the sun shines on it", () => {
    for (const lets of [LUMP, SHEET]) {
      expect(lets(1)).toBe(0);
      expect(lets(0.5)).toBeLessThan(0.01);
      expect(lets(-0.2)).toBeGreaterThan(0.4);
    }
    // A leaf leans this way and that and is thin all over.
    for (const faces of TURNS) expect(LEAF(faces)).toBeGreaterThan(0.4);
    expect(LEAF(-1)).toBeGreaterThan(LEAF(1));
  });

  it("is bright at the rim of a crown, where the way through the leaves is short, and dark in the middle", () => {
    expect(LUMP(-0.1)).toBeGreaterThan(2 * LUMP(-1));
    // It gets darker all the way there, and no edge is to be seen.
    TURNS.filter((faces) => faces < -0.1).reduce((before, faces) => {
      expect(LUMP(faces)).toBeGreaterThanOrEqual(before);
      expect(LUMP(faces) - before).toBeLessThan(0.2);
      return LUMP(faces);
    }, LUMP(-1));
  });
});

describe("the leaves that stand on a crown one by one", () => {
  takeLook({ ...NO_UPGRADES, subsurface: 2 });
  const cards = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader } as unknown as Shader;
  leafMaterial.onBeforeCompile(cards, null as never);
  takeLook(NO_UPGRADES);
  const CARD = (faces: number) => worksOut(returned(cards.fragmentShader, "throughCard"), "faces", "throughLump", "throughLeaf")(faces, LUMP as never, LEAF as never);

  it("glow with it: a little brighter, for they are thinner, but not like confetti on a dark ball", () => {
    for (const faces of TURNS.filter((turn) => turn <= 0)) {
      expect(CARD(faces)).toBeGreaterThan(LUMP(faces));
      expect(CARD(faces)).toBeLessThan(2 * LUMP(faces));
    }
    expect(cards.fragmentShader).toContain("lump ? throughCard( faces ) :");
    expect(fragmentShader).toContain("lump ? throughLump( faces ) :");
  });

  it("leave a ball of leaves looking round: bright at the rim and darker in the middle", () => {
    expect(CARD(-1)).toBeLessThan(0.8 * CARD(-0.1));
  });

  it("are not in the shade of the crown they stand on, as a leaf by itself would be", () => {
    expect(cards.fragmentShader).toContain("lump = true, leafy = false, sheet = false;");
    expect(cards.fragmentShader).not.toContain("bool lump = (");
    expect(cards.vertexShader).toContain("if ( true ) {");
    // They say themselves what they are, and need not be told for each of them.
    expect(cards.vertexShader + cards.fragmentShader).not.toContain("vMade");
  });

  it("are known for a tuft on a conifer by where they are in the picture of the leaves, for its tiers stand farther apart than the balls of a crown", () => {
    const needles = worksOut(/bool needles = ([^,;]+), lump = true/.exec(cards.fragmentShader)![1].replace("vLeaf.x", "along"), "along");
    for (let cluster = 0; cluster < CLUSTERS; cluster++) {
      for (const [x, y] of CARD_CORNERS) expect(needles((cluster + inCell(x, y)[0]) / CLUSTERS), `${cluster}`).toBe(cluster === NEEDLES);
    }
  });
});

describe("somebody who looks at it", () => {
  it("sees it glow when he looks towards the sun, and as it always was with the sun at his back", () => {
    for (const towards of TURNS.filter((turn) => turn <= 0)) expect(eye(towards)).toBe(0);
    expect(eye(1)).toBeGreaterThan(0.8);
  });

  it("sees it from behind Milo, where one looks down on the land and never at a sun that stands so high: for this it is taken to stand lower", () => {
    const [, away, lower] = /reachesEye\( dot\( (- )?normalize\( mvPosition\.xyz \), normalize\( sunny - up \* dot\( sunny, up \) \* ([\d.]+) \) \) \)/.exec(vertexShader)!;
    const sun = new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize();
    /** What he gets to see of it when he looks down by 20 degrees, towards the sun or with the sun behind him, and the sun is taken to stand so much lower. */
    const sees = (turned: 1 | -1, less: number) => {
      const look = new THREE.Vector3(sun.x, 0, sun.z).normalize().multiplyScalar(turned).setY(-Math.tan(THREE.MathUtils.degToRad(20))).normalize();
      return eye(look.dot(sun.clone().setY(sun.y * (1 - less)).normalize()) * (away ? -1 : 1));
    };
    expect(sees(1, Number(lower))).toBeGreaterThan(0.5);
    expect(sees(1, 0)).toBeLessThan(0.2);
    expect(sees(-1, Number(lower))).toBe(0);
  });

  it("costs his device nothing with the sun at his back: whether any light comes to him is known at the corners of a thing, and only there is more asked about it", () => {
    for (const shader of [lit(1), lit(2)]) {
      const pieces = shader.fragmentShader.slice(shader.fragmentShader.indexOf("if ( vSunward > 0.01 ) {"));
      for (const word of ["bool needles", "sunBehind( directionalShadowMap", "colorThrough( diffuseColor"]) expect(pieces).toContain(word);
      // And what is not thin stays dark from wherever one looks at it.
      expect(shader.vertexShader).toMatch(/vSunward = 0\.0;\n#if NUM_DIR_LIGHTS > 0\n\s*if \( .*mod\( made\.x, 32\.0 \).* \) \{/);
      expect(shader.vertexShader.split("reachesEye( dot(").length).toBe(2);
    }
  });

  it("sees it come slowly while he turns: nothing flashes", () => {
    TURNS.reduce((before, towards) => {
      expect(eye(towards)).toBeGreaterThanOrEqual(before);
      expect(eye(towards) - before).toBeLessThan(0.15);
      return eye(towards);
    }, 0);
  });
});

describe("the colour of what comes through", () => {
  const share = ([r, g, b]: readonly number[]) => [r, g, b].map((part) => part / Math.max(r, g, b));

  it("is a fresh and warmer green for a green leaf, and never a pale yellow", () => {
    // The crowns of a round tree and of a fir, from the rim to the middle, and the thin leaf of a palm.
    for (const [leaf, ways] of [[[0.1, 0.4, 0.12], [0, 0.5, 1]], [[0.03, 0.22, 0.09], [0, 0.5, 1]], [[0.16, 0.45, 0.07], [0.15]]] as const) {
      const [wasRed, , wasBlue] = share(leaf);
      for (const far of ways) {
        const [red, green, blue] = share(through(leaf, far));
        expect(green).toBe(1);
        expect(red).toBeLessThan(0.45);
        expect(blue).toBeLessThan(wasBlue * 0.6);
        // Warmer: more on the side of yellow than of blue.
        expect(red - blue).toBeGreaterThan(wasRed - wasBlue);
        expect(red).toBeGreaterThan(4 * blue);
      }
    }
  });

  it("is its own colour, only deeper, for a petal: pink stays pink and violet violet", () => {
    for (const petal of [[0.9, 0.45, 0.6], [0.45, 0.35, 0.8]] as const) {
      const was = share(petal), is = share(through(petal));
      const order = (color: readonly number[]) => [0, 1, 2].sort((a, b) => color[a] - color[b]).join("");
      expect(order(is)).toBe(order(was));
      expect(Math.min(...is)).toBeLessThan(Math.min(...was));
    }
  });

  it("is deeper the longer its way was", () => {
    for (const color of [[0.1, 0.4, 0.12], [0.9, 0.45, 0.6], [0.45, 0.35, 0.8]] as const) expect(Math.min(...share(through(color, 1)))).toBeLessThan(Math.min(...share(through(color, 0))));
  });

  it("is never pure white, not even for a white sail that one sees right against the sun: with the light it has anyway, it is less bright than in the sun", () => {
    const sail = through([0.95, 0.95, 0.92], 0.35).map((part) => part * Math.max(...TURNS.map(SHEET)) * Math.max(...TURNS.map(eye)));
    expect(sail[2]).toBeLessThan(0.8);
    expect(sail[0]).toBeGreaterThan(sail[2]);
  });
});

describe("what stands in the shade", () => {
  const asked = (text: string) => text.split("texture( shadowMap").length - 1;

  const thick = (thing: "lump" | "needles" | "leafy" | "sheet") => {
    const [leaf, needles, lump, sheet, way] = /float thick = leafy \? ([\d.]+) : \( needles \? ([\d.]+) : lump \? ([\d.]+) : ([\d.]+) \) \+ ([^;]+);/.exec(fragmentShader)!.slice(1);
    return worksOut({ lump: `${lump} + ${way}`, needles: `${needles} + ${way}`, leafy: leaf, sheet: `${sheet} + ${way}` }[thing], "faces");
  };

  it("does not glow, and its own thickness is not what shades it", () => {
    expect(fragmentShader).toMatch(/back \*= sunBehind\( directionalShadowMap\[ 0 \], [^;]*vec3\( 0\.0, 0\.0, thick \/ 159\.0 \)/);
    expect(SHADOW_DEPTH).toBe(159);
    // Straight through a ball of leaves the way is the longer the more the spot looks away from the sun, and the greatest ball of the lantern tree is 6 m across. The next ball stands a little farther on.
    for (const faces of TURNS.filter((turn) => turn <= 0)) expect(thick("lump")(faces)).toBeGreaterThan(-6 * faces + 1);
    // At its rim, where it glows most, whatever is farther off than the next ball shades it.
    expect(thick("lump")(0)).toBeLessThan(2);
    expect(thick("leafy")(0)).toBeGreaterThan(0.5);
    expect(thick("leafy")(0)).toBeLessThan(1.5);
  });

  it("is not the lowest tier of a conifer to the tiers above it, which would leave a dark upright patch with hard edges in the middle of it", () => {
    const ray = new THREE.Raycaster();
    const needle = SURFACES.indexOf("needle");
    const seen: string[] = [];
    for (const { id } of ALL_WORLDS) {
      const tallest = new Map<string, Grown>();
      for (const tree of grownOn(id)) if (tree.scale > (tallest.get(tree.kind)?.scale ?? 0)) tallest.set(tree.kind, tree);
      for (const { kind, shape, scale } of tallest.values()) {
        const { position } = shape.attributes;
        const corners: number[] = [];
        for (let i = 0; i < position.count; i++) if (madeAt(shape, i) === needle) corners.push(position.getX(i), position.getY(i), position.getZ(i));
        if (corners.length === 0) continue;
        seen.push(`${id} ${kind}`);
        const tiers = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
        for (const yaw of [0, 1, 2, 3, 4, 5]) {
          const sun = new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          for (let i = 0; i < corners.length; i += 9) {
            const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(corners, i + k));
            const out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
            if (LUMP(out.dot(sun)) < 0.05) continue;
            ray.set(a.add(b).add(c).divideScalar(3).addScaledVector(out, 0.02), sun);
            const own = ray.intersectObject(tiers).at(-1)?.distance ?? 0;
            expect(own * scale, `${id} ${kind}`).toBeLessThanOrEqual(thick("needles")(out.dot(sun)));
          }
        }
      }
    }
    expect(seen.length, seen.join(", ")).toBeGreaterThanOrEqual(9);
    // The next tree of a grove, though, still shades it.
    expect(thick("needles")(0)).toBeLessThan(4.5);
  });

  it("is one side of a balloon to the other, but not a flag to the roof it hangs under", () => {
    // The far side of the balloon looks away from the sun as far as its middle does from the eye of somebody on the ground, and it is 3.4 m from there to the middle.
    expect(thick("sheet")(-0.62)).toBeGreaterThan(2 * 3.4 * 0.62);
    // The flags in the castle's hall hang straight down, along the walls, and the roof is 5.1 m away on the way to the sun.
    for (const way of [SUN.x, SUN.z]) expect(thick("sheet")(-way / Math.hypot(SUN.x, SUN.y, SUN.z))).toBeLessThan(5);
  });

  it("is asked for once on Medium, and on High often enough for a soft edge", () => {
    expect(asked(lit(1).fragmentShader)).toBe(1);
    expect(asked(fragmentShader)).toBe(5);
    // Six dots each way, wherever the sun's picture ends.
    expect(given(fragmentShader, "dots")).toBe("6.0 / directionalLightShadows[ 0 ].shadowMapSize");
    expect(fragmentShader).toContain("vec3 right = vec3( dots.x, 0.0, 0.0 ), up = vec3( 0.0, dots.y, 0.0 );");
    expect(fragmentShader).toMatch(/texture\( shadowMap, at \+ -?0\.\d+ \* right \+ -?0\.\d+ \* up \)/);
    // On Windows in the way that may stay behind a question (see softEdges.ts), as all of it stands behind some.
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" });
    for (const strength of [1, 2] as const) expect(asked(lit(strength).fragmentShader)).toBe(0);
    vi.unstubAllGlobals();
  });

  it("is only where there is a picture of the shadows: farther off everything counts as lit", () => {
    expect(fragmentShader).toMatch(/if \( rim > 0\.5 \|\| at\.z < 0\.0 \|\| at\.z > 1\.0 \) return 1\.0;/);
    // It comes and goes slowly at the rim of the patch, as the shades themselves do.
    const share = worksOut(/return mix\( 1\.0, .*?, (1\.0 - smoothstep\([^;]+\)) \);/.exec(fragmentShader.slice(fragmentShader.indexOf("float sunBehind")))![1], "rim");
    expect(share(0.4)).toBe(1);
    expect(share(0.475)).toBeCloseTo(0.5, 5);
    expect(share(0.5)).toBe(0);
    // And a page without shadows still has its leaves lit.
    expect(fragmentShader).toMatch(/#if defined\( USE_SHADOWMAP \) && NUM_DIR_LIGHT_SHADOWS > 0\n\t*back \*=/);
  });
});

describe("the upgrade", () => {
  it("is for what grows and for cloth that hangs, and for nothing else: a parcel is wrapped in paper and a cushion covered in cloth, and both are solid", () => {
    expect(vertexShader).toContain("vMade = mod( made.x");
    for (const [text, made] of [[fragmentShader, "vMade"], [vertexShader, "mod\\( made\\.x, 32\\.0 \\)"]]) {
      const thin = SURFACES.filter((_, i) => new RegExp(`${made} - ${i}\\.0 `).test(text));
      expect([...thin].sort()).toEqual((["crown", "needle", "leaf", "petal", "blade", "cloth"] satisfies Surface[]).sort());
    }
  });

  it("is for the flowers of the wide field as well, which carry no marks but are petals and stalks all over, and for no other ground", () => {
    const { vertexShader: corners, fragmentShader: flowers } = lit(2, "ground", "attribute float tone;\n");
    expect(flowers).toContain("bool needles = false, lump = false, leafy = true, sheet = false;");
    expect(flowers).toContain("reflectedLight.directDiffuse += min(");
    expect(flowers).not.toContain("vMade");
    expect(corners).not.toContain("made.x");
    expect(corners).toContain("if ( true ) {");
    expect(lit(2, "ground")).toEqual(plain());
    expect(readFileSync("src/components/canvas/chapter/fieldFlowers.ts", "utf8")).toMatch(/\n\s*attribute float tone;/);
  });

  it("adds to the sun's own light, before the colours are mapped for the screen", () => {
    const at = (word: string) => fragmentShader.indexOf(word);
    expect(at("reflectedLight.directDiffuse += min(")).toBeGreaterThan(at("#include <lights_fragment_end>"));
    expect(at("reflectedLight.directDiffuse += min(")).toBeLessThan(at("vec3 outgoingLight ="));
  });
});
