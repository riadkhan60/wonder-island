/** The flowers of Friendship Field as they are drawn: the ones that stand round Milo, and that the shaders of the field are put together. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIELD, FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { PICTURES } from "@/game/chapter/flowerPictures";
import { apart, lightness } from "@/test/colours";
import { triangles } from "@/test/models";
import { CARPET, buildCarpet, buildStandingFlower, carpetMaterial, flowersInCarpet, groundMaterial, groundTexture, middleOfCarpet, petalsAt } from "./fieldFlowers";
import { fieldUniforms } from "./flowerSheets";

describe("a flower that stands", () => {
  const flower = buildStandingFlower();
  const { position, closed, tone, normal } = flower.attributes;
  const petals = Array.from({ length: position.count }, (_, i) => i).filter((i) => tone.getX(i) === 1);
  const wide = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => Math.max(...petals.map((i) => Math.hypot(attribute.getX(i), attribute.getZ(i))));

  it("is made of so few pieces that a whole meadow of them can be drawn", () => {
    expect(triangles(flower)).toBeLessThanOrEqual(20);
    for (const attribute of [closed, tone, normal]) expect(attribute.count).toBe(position.count);
  });

  it("is a bud on a short stem when it is closed, and a wide blossom on a longer one when it is open", () => {
    expect(wide(position)).toBeGreaterThan(0.17);
    expect(wide(position)).toBeLessThan(0.3);
    expect(wide(closed)).toBeLessThan(wide(position) / 3);
    const top = (attribute: typeof position) => Math.max(...Array.from({ length: attribute.count }, (_, i) => attribute.getY(i)));
    expect(top(position)).toBeGreaterThan(0.24);
    expect(top(position)).toBeLessThan(0.45);
    // The feet of the smallest of the little ones are still to be seen among them.
    expect(top(closed)).toBeLessThan(0.3);
    // Its foot is in the ground, for the ground is not even.
    expect(Math.min(...Array.from({ length: position.count }, (_, i) => position.getY(i)))).toBeLessThan(0);
  });

  it("looks up when it is open: every petal is to be seen from above", () => {
    const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i);
    const index = flower.index!;
    let seen = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (!petals.includes(a)) continue;
      expect(at(b).sub(at(a)).cross(at(c).sub(at(a))).normalize().y).toBeGreaterThan(0.5);
      seen++;
    }
    expect(seen).toBe(10);
  });
});

describe("petals that fly up where flowers open", () => {
  it("have the colour of the picture at that place: north is up in it, and east to the right", () => {
    PICTURES.forEach((picture, nth) => {
      for (const [x, z] of [[60, -20], [-60, -20], [0, 62], [-20, -50]]) {
        const painted = `#${picture.at(x / FIELD.flowers, -z / FIELD.flowers).toString(16).padStart(6, "0")}`;
        if (lightness(painted) > 0.5) expect(apart(petalsAt(nth, { x, z }), painted), `${picture.name} at ${x}, ${z}`).toBeLessThan(0.01);
      }
    });
    // After the last picture comes the first again.
    expect(petalsAt(PICTURES.length, { x: 60, z: -20 })).toBe(petalsAt(0, { x: 60, z: -20 }));
  });

  it("are violet where the picture is all but black, for nobody has ever seen a flower like that", () => {
    PICTURES.forEach((picture, nth) => {
      for (let x = -70; x <= 70; x += 5) for (let z = -70; z <= 70; z += 5) expect(lightness(petalsAt(nth, { x, z })), `${picture.name} at ${x}, ${z}`).toBeGreaterThan(0.42);
    });
  });
});

describe("the carpet of flowers round Milo", () => {
  it("is thinner on lesser graphics cards, and never so thick that the budget is gone", () => {
    const many = (["low", "medium", "high"] as const).map(flowersInCarpet);
    expect([...many].sort((a, b) => a - b)).toEqual(many);
    expect(many[0]).toBeGreaterThan(300);
    expect(many[2] * triangles(buildStandingFlower())).toBeLessThan(34_000);
  });

  it("has them strewn evenly, each with a place, a turn and a time to open of its own", () => {
    const carpet = buildCarpet(1500);
    const { home, own } = carpet.attributes;
    expect(carpet.instanceCount).toBe(1500);
    expect([home.count, own.count]).toEqual([1500, 1500]);
    const quarters = new Map<string, number>();
    for (let i = 0; i < 1500; i++) {
      const [x, z] = [home.getX(i), home.getY(i)];
      expect(Math.min(x, z)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x, z)).toBeLessThan(CARPET.wide);
      const key = `${Math.floor((x / CARPET.wide) * 4)} ${Math.floor((z / CARPET.wide) * 4)}`;
      quarters.set(key, (quarters.get(key) ?? 0) + 1);
      for (const value of [own.getX(i), own.getY(i), own.getZ(i)]) expect(value >= 0 && value <= 1).toBe(true);
    }
    expect(quarters.size).toBe(16);
    for (const many of quarters.values()) expect(Math.abs(many - 1500 / 16)).toBeLessThan(28);
    // Also a thinner one is even all over: whoever is drawn first is anywhere.
    const first = Array.from({ length: 300 }, (_, i) => home.getX(i));
    expect(Math.abs(first.reduce((sum, x) => sum + x, 0) / 300 - CARPET.wide / 2)).toBeLessThan(CARPET.wide * 0.06);
  });

  it("lies more in front of the camera than behind it", () => {
    const milo = { x: 12, z: -7 };
    for (const yaw of [0, 1, 2.5, -2]) {
      const middle = middleOfCarpet(milo, yaw, new THREE.Vector2());
      const ahead = (middle.x - milo.x) * Math.sin(yaw) + (middle.y - milo.z) * Math.cos(yaw);
      expect(ahead).toBeCloseTo(CARPET.ahead, 6);
      expect(Math.hypot(middle.x - milo.x, middle.y - milo.z)).toBeCloseTo(CARPET.ahead, 6);
    }
    // What is nearest to the camera is still inside it.
    expect(CARPET.wide / 2 - CARPET.ahead).toBeGreaterThan(12);
  });

  it("knows how high the ground is under each of them", () => {
    const texture = groundTexture();
    const { width, height, data } = texture.image as unknown as { width: number; height: number; data: Uint16Array };
    const { size, segments } = FIELD_WORLD.config;
    expect([width, height]).toEqual([segments + 1, segments + 1]);
    expect(texture.type).toBe(THREE.HalfFloatType);
    for (const [ix, iz] of [[58, 58], [30, 77], [90, 20]]) {
      const cell = size / segments;
      expect(THREE.DataUtils.fromHalfFloat(data[iz * width + ix])).toBeCloseTo(FIELD_WORLD.groundHeight(-size / 2 + ix * cell, -size / 2 + iz * cell), 2);
    }
  });
});

describe("the shaders of the field", () => {
  /** A material's shader as three puts it together, with what it adds; what it wanted to add to must have been there. */
  function build(material: THREE.MeshLambertMaterial) {
    const lambert = THREE.ShaderLib.lambert;
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader };
    material.onBeforeCompile(shader as never, null as never);
    return shader;
  }

  it("takes the flowers' sheets, the time and the breeze from where everybody finds them", () => {
    for (const material of [groundMaterial, carpetMaterial]) {
      const { uniforms, vertexShader, fragmentShader } = build(material);
      for (const name of ["uBloom", "uPicture", "uRainbow"] as const) {
        expect(uniforms[name], `${material.name}: ${name}`).toBe(fieldUniforms[name]);
        expect(`${vertexShader}${fragmentShader}`).toContain(name);
      }
    }
  });

  it("adds all of its parts, each once, and shares its program with nobody", () => {
    const ground = build(groundMaterial);
    expect(ground.vertexShader.match(/varying vec3 vFieldAt;/g)).toHaveLength(1);
    expect(ground.vertexShader).toContain("vFieldAt = ");
    expect(ground.fragmentShader.match(/varying vec3 vFieldAt;/g)).toHaveLength(1);
    expect(ground.fragmentShader.indexOf("diffuseColor.rgb = ")).toBeGreaterThan(ground.fragmentShader.indexOf("#include <color_fragment>"));
    const carpet = build(carpetMaterial);
    for (const part of ["attribute vec2 home;", "attribute vec3 closed;", "attribute float tone;", "uMiddle", "uHeights", "vColor"]) expect(carpet.vertexShader, part).toContain(part);
    const keys = [groundMaterial, carpetMaterial, new THREE.MeshLambertMaterial({ vertexColors: true })].map((material) => material.customProgramCacheKey());
    expect(new Set(keys).size).toBe(3);
    expect(groundMaterial.vertexColors).toBe(true);
  });

  it("lays the flowers' sheets over the field by the same measure as the rules", () => {
    for (const shader of [build(groundMaterial).fragmentShader, build(carpetMaterial).vertexShader]) expect(shader).toContain(`at / ${(2 * FIELD.flowers).toFixed(1)} + 0.5`);
  });
});
