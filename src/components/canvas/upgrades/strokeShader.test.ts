import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { NO_UPGRADES } from "@/game/config/graphics";
import { given, worksOut } from "@/test/glsl";
import { finish } from "../lib/background";
import { box, cylinder, merge, paint } from "../lib/geometry";
import { takeLook, type Shader } from "../lib/look";
import { propMaterial, roadMaterial, rugMaterial, sceneryMaterial, solidMaterial, stillMaterial } from "../lib/materials";
import { surfaces } from "../lib/surfaces";
import { isMade } from "./marks";
import { DOTS } from "./brush";
import { paintedPicture, PICTURES, type PictureName } from "./strokePictures";
import { RULES } from "./strokeRules";
import { laidOn, readStroke } from "./strokesOn";
import { DEEP, OWN, strokePictures, strokes, strokeUniforms, WASH } from "./strokeShader";

afterEach(() => {
  takeLook(NO_UPGRADES);
});

const shaderOf = (material: THREE.Material): Shader => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as Shader;
  material.onBeforeCompile(shader, null as never);
  return shader;
};
const looksOf = (material: THREE.Material, strength: 0 | 1 | 2) => {
  takeLook({ ...NO_UPGRADES, scannedTextures: strength });
  return { ...shaderOf(material), name: material.customProgramCacheKey() };
};
const readings = (text: string) => text.split("texture( uStrokes").length - 1;

describe("the strokes on what is built", () => {
  it("are nowhere with the upgrade off, and what was there is as it was, by the same name", () => {
    for (const material of [propMaterial, sceneryMaterial, stillMaterial]) {
      const before = looksOf(material, 0);
      expect(before.fragmentShader).not.toContain("uStrokes");
      expect(before.vertexShader).not.toContain("made");
      expect(looksOf(material, 1).name).not.toBe(before.name);
      const after = looksOf(material, 0);
      expect([after.name, after.vertexShader, after.fragmentShader]).toEqual([before.name, before.vertexShader, before.fragmentShader]);
    }
  });

  it("are on what is built and on what stands about, and never on somebody, a road or a rug", () => {
    for (const strength of [1, 2] as const) {
      for (const material of [propMaterial, sceneryMaterial, stillMaterial]) {
        const { fragmentShader, uniforms } = looksOf(material, strength);
        expect(fragmentShader).toContain("uStrokes");
        expect(uniforms.uStrokes).toBe(strokeUniforms.uStrokes);
        expect(uniforms.uStrokesOut).toBe(strokeUniforms.uStrokesOut);
      }
      for (const material of [solidMaterial, roadMaterial, rugMaterial]) expect(looksOf(material, strength).fragmentShader).not.toContain("uStrokes");
    }
  });

  it("are read once for every dot on Medium; on High large soft clouds lie over them, and rock is painted too, from three sides", () => {
    const [medium, high] = [looksOf(sceneryMaterial, 1), looksOf(sceneryMaterial, 2)];
    expect(readings(medium.fragmentShader)).toBe(1);
    expect(medium.fragmentShader).toContain("float wash = 0.0;");
    expect(medium.fragmentShader).not.toContain(isMade("rock"));
    expect(readings(high.fragmentShader)).toBe(6);
    expect(high.fragmentShader).toContain(isMade("rock"));
  });

  it("are paint and nothing more: light falls on them as on what they are painted on, or a thin line aslant would break up into a row of dots", () => {
    const light = (text: string) => text.slice(text.indexOf("#include <color_fragment>") + 25).replace(/ *if \( uStrokesOut > 0\.0 && vStroke\.y > 0\.0 \) \{[^]*?(?=\n\t#include|\n#include)/, "");
    const before = looksOf(sceneryMaterial, 0).fragmentShader;
    for (const strength of [1, 2] as const) {
      const after = looksOf(sceneryMaterial, strength).fragmentShader;
      expect(after).not.toMatch(/dFd[xy]|normal = normalize/);
      expect(light(after).trim()).toBe(light(before).trim());
    }
  });

  it("leave crowns alone where these have painted leaves already", () => {
    const crowns = isMade("crown", "needle");
    takeLook({ ...NO_UPGRADES, scannedTextures: 2 });
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const [bare, leafy] = [fragmentShader, fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nbool leafy = true;")].map((text) => {
      const shader = { uniforms: {}, vertexShader, fragmentShader: text } as Shader;
      strokes.apply(shader, 2, "scenery");
      return shader.fragmentShader;
    });
    expect(bare).toContain(crowns);
    expect(leafy).not.toContain(crowns);
  });
});

describe("what a corner carries of its strokes", () => {
  it("is read by the shader as it was written down", () => {
    surfaces({ wood: "#0a0b11", stone: "#0a0b12", bark: "#0a0b13", plaster: "#0a0b14" });
    const model = merge([paint(box(1, 2, 0.1), "#0a0b11"), paint(box(3, 2, 1).translate(4, 0, 0), "#0a0b12"), paint(cylinder(0.3, 0.4, 3, 8), "#0a0b13"), paint(box(9, 2, 1).translate(0, 9, 0), "#0a0b14")]);
    finish(laidOn(model, [1, 1, 1]));
    const { vertexShader } = looksOf(sceneryMaterial, 1);
    const mod = (a: number, b: number) => a - b * Math.floor(a / b);
    const parts = /vStroke = vec3\( (.+) \);/.exec(vertexShader)![1].split(/, (?=mod\( floor|floor\( made.w \/ 256)/);
    expect(parts).toHaveLength(3);
    const read = parts.map((part) => worksOut(part, "made", "mod", "floor"));
    const at = worksOut(/vStrokeAt = ([^;]+);/.exec(vertexShader)![1].replace("made.yz", "made.y"), "made");
    const seen = new Set<string>();
    for (let i = 0; i < model.attributes.made.count; i++) {
      const [x, y, z, w] = [0, 1, 2, 3].map((k) => model.attributes.made.getComponent(i, k));
      const [layer, firm, own] = read.map((part) => part({ x, y, z, w }, mod as never, Math.floor as never));
      const written = readStroke(model, i);
      expect(layer).toBe(written.layer);
      expect(firm).toBeCloseTo(written.firm, 6);
      expect(own).toBeCloseTo(written.own, 2);
      expect(at({ x, y, z, w })).toBeCloseTo(written.across, 6);
      seen.add(PICTURES[layer]);
    }
    expect(seen).toEqual(new Set(["boards", "grain", "brush", "stone", "bark", "plaster"]));
  });

  it("says that there are none where nobody has laid any, or nothing is carried at all", () => {
    const { vertexShader } = looksOf(sceneryMaterial, 1);
    const firm = worksOut(/vStroke = vec3\( .+?, (mod\( floor\( made.w \/ 16.0 \), 16.0 \) \/ 15.0),/.exec(vertexShader)![1], "made", "mod", "floor");
    const mod = (a: number, b: number) => a - b * Math.floor(a / b);
    // Of a thing that carries nothing the last number is 1.
    for (const w of [0, 1]) expect(firm({ w }, mod as never, Math.floor as never)).toBe(0);
    expect(looksOf(sceneryMaterial, 1).fragmentShader).toContain("if ( uStrokesOut > 0.0 && vStroke.y > 0.0 ) {");
  });
});

describe("the colour of what is painted", () => {
  const { fragmentShader } = looksOf(sceneryMaterial, 1);
  takeLook(NO_UPGRADES);
  const tone = worksOut(given(fragmentShader, "strokeTone"), "stroke", "wash", "vStroke", "uStrokesOut");
  const tinted = worksOut(/diffuseColor.rgb \*= ([^;]+);/.exec(fragmentShader)![1], "strokeTone", "vec3");
  const channel = (i: number) => (value: number) => tinted(value, ((...parts: number[]) => parts[i]) as never);

  it("is what it always was where the strokes are neither light nor dark, and until they have come out", () => {
    expect(tone(0, 0, [0, 1, 0].reduce((all, _, i) => ({ ...all, [["x", "y", "z"][i]]: [3, 1, 0][i] }), {}), 1)).toBe(0);
    expect(tone(0.5, -0.5, { x: 3, y: 1, z: 1 }, 0)).toBe(0);
    for (let i = 0; i < 3; i++) expect(channel(i)(0)).toBe(1);
  });

  it("goes lighter and darker with them, by little, and by less where they are less firm", () => {
    const most = tone(0.5, 0.5, { x: 3, y: 1, z: 1 }, 1);
    expect(most).toBeCloseTo(0.5 * DEEP * (1 + WASH) + OWN, 5);
    expect(most).toBeLessThan(0.5);
    expect(tone(-0.5, -0.5, { x: 3, y: 1, z: -1 }, 1)).toBeCloseTo(-most, 5);
    expect(tone(0.5, 0.5, { x: 3, y: 0.4, z: 1 }, 1)).toBeCloseTo(most * 0.4, 5);
  });

  it("is a little warmer in the dark strokes and a little cooler in the light ones", () => {
    const [red, green, blue] = [0, 1, 2].map((i) => channel(i));
    expect(red(-0.2) / blue(-0.2)).toBeGreaterThan(1.02);
    expect(red(-0.2) / blue(-0.2)).toBeLessThan(1.1);
    expect(blue(0.2) / red(0.2)).toBeGreaterThan(1.02);
    expect(green(-0.2)).toBeCloseTo(0.8, 5);
  });
});

describe("the pictures of the strokes in one texture", () => {
  const dotsOf = ({ image }: THREE.DataArrayTexture, name: PictureName) => (image.data as Uint8Array).subarray(PICTURES.indexOf(name) * DOTS * DOTS, (PICTURES.indexOf(name) + 1) * DOTS * DOTS);
  /** How many turns of work they are, and what comes of it. */
  const made = (strength: 1 | 2) => {
    const work = strokePictures(strength);
    for (let turns = 1; ; turns++) {
      const step = work.next();
      if (step.done) return { turns, texture: step.value, blank: PICTURES.filter((name) => dotsOf(step.value, name).every((dot) => dot === 0)) };
    }
  };
  const medium = made(1);
  const high = made(2);
  const { texture } = high;

  it("are on Medium only those that are read there, which is all there is on anything built", () => {
    const laid = new Set<string>();
    for (const { coat } of Object.values(RULES)) for (const wide of [0.1, 5]) for (const long of [0.1, 5]) for (const end of [true, false]) laid.add(coat(wide, long, end).picture);
    expect(medium.blank).toEqual(PICTURES.filter((name) => !laid.has(name)));
    expect(medium.blank.length).toBeGreaterThan(1);
  });

  it("are all there on High, each as it is painted", () => {
    expect(high.blank).toEqual([]);
    for (const name of ["wash", "boards", "dabs"] as const) expect(dotsOf(texture, name)).toEqual(finish(paintedPicture(name)));
  });

  it("are painted once: on High only what is missing, and nothing at all the next time", () => {
    expect(medium.turns).toBeGreaterThan(high.turns * 3);
    expect(high.turns).toBeGreaterThan(10);
    expect([made(2).turns, made(1).turns]).toEqual([1, 1]);
  });

  it("lie one on another in the order the corners know them by, one number to a dot", () => {
    const { width, height, depth, data } = texture.image;
    expect([width, height, depth]).toEqual([DOTS, DOTS, PICTURES.length]);
    expect(data).toHaveLength(DOTS * DOTS * PICTURES.length);
    expect(texture.format).toBe(THREE.RedFormat);
    // No two of them are alike, and none is empty.
    const sums = PICTURES.map((_, i) => (data as Uint8Array).slice(i * DOTS * DOTS, i * DOTS * DOTS + 5000).join(""));
    expect(new Set(sums).size).toBe(PICTURES.length);
  });

  it("go on without end, and are read softly from near and from far", () => {
    expect([texture.wrapS, texture.wrapT]).toEqual([THREE.RepeatWrapping, THREE.RepeatWrapping]);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
    expect(texture.anisotropy).toBe(4);
    // Numbers, not colours: nothing is to be made lighter on the way.
    expect(texture.colorSpace).toBe(THREE.NoColorSpace);
    expect(texture.version).toBe(1);
  });
});
