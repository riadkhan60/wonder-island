import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawnSpark, leafDrift, LEAF, leafScale, sparkGeometry, sparkMaterial } from "./sparks";

describe("the one shape that all sparkles and leaves are drawn with", () => {
  const { position, leafAt } = sparkGeometry().attributes;
  const outline = (of: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => Array.from({ length: of.count }, (_, i) => new THREE.Vector2(of.getX(i), of.getY(i)));

  it("is a star with four points", () => {
    const tips = outline(position).filter((p) => p.length() > 0.99);
    expect(new Set(tips.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)).size).toBe(4);
    for (const p of outline(position)) if (p.length() > 0.01 && p.length() < 0.99) expect(p.length()).toBeCloseTo(0.32, 5);
  });

  it("or a leaf: longer than wide, pointed at both ends, with its two halves in two shades", () => {
    const leaf = outline(leafAt as THREE.BufferAttribute);
    const [tall, wide] = [Math.max(...leaf.map((p) => p.y)) - Math.min(...leaf.map((p) => p.y)), Math.max(...leaf.map((p) => p.x)) - Math.min(...leaf.map((p) => p.x))];
    expect(tall / wide).toBeGreaterThan(1.6);
    // At either end there is nothing but the tip.
    for (const end of [-1, 1]) {
      const y = end * Math.max(...leaf.map((p) => p.y * end));
      expect(leaf.filter((p) => Math.abs(p.y - y) < 0.2).every((p) => p.x === 0)).toBe(true);
    }
    const shades = new Set(Array.from({ length: leafAt.count }, (_, i) => (leafAt as THREE.BufferAttribute).getZ(i)));
    expect(shades.size).toBe(2);
    expect(Math.min(...shades)).toBeGreaterThan(0.75);
  });

  it("turns every one of its pieces the same way, so that nothing of it folds over", () => {
    const index = sparkGeometry().index!;
    for (const of of [position, leafAt]) {
      const at = outline(of as THREE.BufferAttribute);
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => at[index.getX(i + k)]);
        expect((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)).toBeGreaterThan(0);
      }
    }
    // A shape or two of triangles, whatever there are of them on the screen.
    expect(index.count / 3).toBe(8);
  });

  it("finds the places in the shader where it chooses between the two", () => {
    const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader, uniforms: {} };
    sparkMaterial().onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(shader.vertexShader).toContain("attribute float leaf;");
    expect(shader.vertexShader).toContain("mix( transformed, vec3( leafAt.xy, 0.0 ), leaf )");
    expect(shader.vertexShader).toContain("mix( 1.0, leafAt.z, leaf )");
  });
});

describe("what draws them", () => {
  it("tells each one which it is, has the leaves fall as leaves, and draws them all at once", () => {
    const text = readFileSync(join(__dirname, "Particles.tsx"), "utf8");
    expect(text).toContain("leaf.setX(index, p.leaf ? 1 : 0);");
    expect(text).toContain("if (p.leaf) leafDrift(p, dt);");
    expect(text).toContain("drawnSpark(dummy, p);");
    expect(text.match(/<instancedMesh/g)).toHaveLength(1);
  });
});

describe("a leaf on its way down", () => {
  const falls = (dt: number) => {
    const p = { vx: 0.4, vy: 0.3, vz: 0.2 };
    let [y, fastest, side] = [0, 0, 0];
    for (let t = 0; t < 3; t += dt) {
      leafDrift(p, dt);
      y += p.vy * dt;
      side += p.vx * dt;
      fastest = Math.max(fastest, -p.vy);
    }
    return { y, fastest, side };
  };

  it("sinks slowly, and not faster and faster", () => {
    const { y, fastest, side } = falls(1 / 60);
    expect(fastest).toBeLessThanOrEqual(LEAF.sinks + 1e-6);
    expect(y).toBeLessThan(-1.2);
    expect(y).toBeGreaterThan(-2.4);
    expect(Math.abs(side)).toBeLessThan(0.5);
  });

  it("does so on a slow phone too", () => {
    expect(falls(0.1).y).toBeCloseTo(falls(1 / 60).y, 0);
  });

  it("rocks from side to side, never so far round that it is only a line, and less than once a second", () => {
    const [object, camera] = [new THREE.Object3D(), new THREE.Quaternion()];
    const across = new THREE.Vector3();
    let turns = 0;
    let before = 0;
    let widest = 0;
    for (let age = 0; age < 6; age += 0.02) {
      object.position.set(0, 0, 0);
      object.quaternion.copy(camera);
      drawnSpark(object, { leaf: true, age, spin: 2.2 });
      widest = Math.max(widest, Math.abs(object.position.x));
      const way = Math.sign(object.position.x);
      if (way !== 0 && way !== before) turns++;
      before = way;
      // How much of its width is still seen from the front.
      across.set(0, 0, 1).applyQuaternion(object.quaternion);
      expect(Math.abs(across.z)).toBeGreaterThan(0.45);
    }
    expect(widest).toBeGreaterThan(0.12);
    expect(widest).toBeLessThan(0.4);
    expect(turns).toBeGreaterThan(2);
    expect(turns).toBeLessThan(8);
  });

  it("is there as it comes out of the crown and gone at the end, and whole nearly all the way between", () => {
    expect(leafScale(0)).toBe(0);
    expect(leafScale(1)).toBeCloseTo(0);
    for (const share of [0.15, 0.5, 0.8]) expect(leafScale(share)).toBeGreaterThan(0.7);
  });
});
