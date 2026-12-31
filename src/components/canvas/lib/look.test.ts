import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, type Strengths } from "@/game/config/graphics";
import { dress, kindOf, KINDS, lookOf, takeLook, type Kind, type Patch, type Shader } from "./look";

const added = vi.hoisted(() => ({ time: { value: 3 }, picture: { value: null as unknown } }));

vi.mock("../upgrades/patches", () => {
  const adds = (text: string): Patch["apply"] => (shader, strength, kind) => {
    shader.fragmentShader += ` ${text}-${strength}-${kind}`;
  };
  return {
    patches: (): readonly Patch[] => [
      { upgrade: "scannedTextures", kinds: ["prop", "scenery"], uniforms: { uPicture: added.picture as THREE.IUniform }, apply: adds("strokes") },
      { upgrade: "subsurface", kinds: ["scenery"], uniforms: { uSun: added.time as THREE.IUniform }, apply: adds("sunlit") },
    ],
  };
});

const with_ = (changes: Partial<Strengths>): Strengths => ({ ...NO_UPGRADES, ...changes });
const renderer = {} as THREE.WebGLRenderer;

/** The shader a material asks for just now, which begins as `plain`. */
function made(material: THREE.Material): Shader {
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "plain" } as unknown as Shader;
  material.onBeforeCompile(shader, renderer);
  return shader;
}

beforeEach(() => {
  takeLook(NO_UPGRADES);
});

describe("a dressed material while every upgrade is off", () => {
  it("has the very shader it had before there were any, under the very name it had", () => {
    const material = dress(new THREE.MeshLambertMaterial(), "scenery", "scenery-4", (shader) => {
      shader.fragmentShader += " swaying";
    });
    expect(made(material).fragmentShader).toBe("plain swaying");
    expect(material.customProgramCacheKey()).toBe("scenery-4");
    const simple = dress(new THREE.MeshLambertMaterial(), "body");
    expect(made(simple).fragmentShader).toBe("plain");
    expect(simple.customProgramCacheKey()).toBe("");
    for (const kind of KINDS) expect(lookOf(kind), kind).toBe("");
  });
});

describe("a dressed material", () => {
  it("tells what kind of thing it is for, and one that is not dressed tells nothing", () => {
    const material = dress(new THREE.MeshLambertMaterial(), "paint");
    expect(kindOf(material)).toBe("paint");
    expect(kindOf(material.clone())).toBeUndefined();
  });
});

describe("a dressed material with upgrades on", () => {
  it("has what they add to its kind after what it does by itself, in the order of the list, as strong as they are", () => {
    const material = dress(new THREE.MeshLambertMaterial(), "scenery", "scenery-4", (shader) => {
      shader.fragmentShader += " swaying";
    });
    takeLook(with_({ subsurface: 1, scannedTextures: 2 }));
    expect(made(material).fragmentShader).toBe("plain swaying strokes-2-scenery sunlit-1-scenery");
    takeLook(with_({ subsurface: 2 }));
    expect(made(material).fragmentShader).toBe("plain swaying sunlit-2-scenery");
  });

  it("takes nothing from an upgrade that is not for its kind", () => {
    takeLook(with_({ subsurface: 2, scannedTextures: 2 }));
    expect(made(dress(new THREE.MeshLambertMaterial(), "prop")).fragmentShader).toBe("plain strokes-2-prop");
    expect(made(dress(new THREE.MeshLambertMaterial(), "body")).fragmentShader).toBe("plain");
  });

  it("goes by another name for every other look of its kind, and by the same where nothing changes for it", () => {
    const names = new Set<string>();
    const material = dress(new THREE.MeshLambertMaterial(), "scenery", "scenery-4");
    const looks: Partial<Strengths>[] = [{}, { subsurface: 1 }, { subsurface: 2 }, { scannedTextures: 1 }, { scannedTextures: 1, subsurface: 1 }, { scannedTextures: 1, subsurface: 2 }];
    for (const look of looks) {
      takeLook(with_(look));
      names.add(material.customProgramCacheKey());
    }
    expect(names.size).toBe(looks.length);
    takeLook(with_({ displacement: 2, subsurface: 2 }));
    expect(material.customProgramCacheKey()).toBe("scenery-4 scenery subsurface 2");
    expect(dress(new THREE.MeshLambertMaterial(), "body", "body-1").customProgramCacheKey()).toBe("body-1");
  });

  it("goes by a name of its own for every kind of thing, as what is added may differ between two that have the same shader otherwise", () => {
    const [prop, scenery] = (["prop", "scenery"] as const).map((kind) => dress(new THREE.MeshLambertMaterial(), kind));
    expect(prop.customProgramCacheKey()).toBe(scenery.customProgramCacheKey());
    takeLook(with_({ scannedTextures: 1 }));
    expect(made(prop).fragmentShader).not.toBe(made(scenery).fragmentShader);
    expect(prop.customProgramCacheKey()).not.toBe(scenery.customProgramCacheKey());
  });

  it("is always given what the shaders of its kind read, whichever of them it has just now, for it keeps those it had", () => {
    const material = dress(new THREE.MeshLambertMaterial(), "scenery");
    for (const look of [{}, { subsurface: 2 }] as const) {
      takeLook(with_(look));
      const { uniforms } = made(material);
      expect(uniforms.uSun).toBe(added.time);
      expect(uniforms.uPicture).toBe(added.picture);
    }
    expect(made(dress(new THREE.MeshLambertMaterial(), "prop")).uniforms).not.toHaveProperty("uSun");
  });
});

describe("changing the look", () => {
  const used = (kind: Kind) => {
    const material = dress(new THREE.MeshLambertMaterial(), kind);
    made(material);
    return material;
  };

  it("lets every material that is in use make its shader anew, but only where something changes for it", () => {
    const [prop, scenery, body] = [used("prop"), used("scenery"), used("body")];
    const before = [prop, scenery, body].map((material) => material.version);
    takeLook(with_({ subsurface: 2 }));
    expect([prop, scenery, body].map((material, i) => material.version - before[i])).toEqual([0, 1, 0]);
    takeLook(with_({ subsurface: 2, scannedTextures: 1 }));
    expect([prop, scenery, body].map((material, i) => material.version - before[i])).toEqual([1, 2, 0]);
    takeLook(NO_UPGRADES);
    expect([prop, scenery, body].map((material, i) => material.version - before[i])).toEqual([2, 3, 0]);
  });

  it("does nothing where it is the same as before", () => {
    const scenery = used("scenery");
    takeLook(with_({ subsurface: 2 }));
    const { version } = scenery;
    takeLook(with_({ subsurface: 2 }));
    expect(scenery.version).toBe(version);
  });

  it("leaves a material alone that was given back, until it is used again", () => {
    const scenery = used("scenery");
    scenery.dispose();
    const { version } = scenery;
    takeLook(with_({ subsurface: 2 }));
    expect(scenery.version).toBe(version);
    made(scenery);
    takeLook(NO_UPGRADES);
    expect(scenery.version).toBe(version + 1);
  });

  it("tells whether anything has changed, so that a picture at rest is drawn once more", () => {
    expect(takeLook(with_({ subsurface: 2 }))).toBe(true);
    expect(takeLook(with_({ subsurface: 2 }))).toBe(false);
    expect(takeLook(NO_UPGRADES)).toBe(true);
  });
});
