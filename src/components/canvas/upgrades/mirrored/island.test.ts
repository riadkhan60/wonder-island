/** The island in its water, kept in step with the scene: what stands at the shore is in it, what moves moves in it, what comes and goes does so softly, and what it costs has a limit. */
import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildHeightGrid } from "@/game/world/heights";
import { merge, paint } from "../../lib/geometry";
import { shadeNearOnly } from "../../lib/nearShade";
import { simplifierReady } from "../../lib/simplify";
import { FOREST_LOOK } from "../../worlds/forest/look";
import type { afterArrival } from "../afterArrival";
import { IslandInWater } from "./island";
import { islandUniforms } from "./uniforms";

/** Land 1 m high to the left of x = 0, water to the right of it. */
const grid = buildHeightGrid((x) => (x < 0 ? 1 : -2), 120, 60);
const painted = new THREE.MeshLambertMaterial({ vertexColors: true });
painted.name = "prop";
const body = new THREE.MeshLambertMaterial({ vertexColors: true });
body.name = "solid";

const box = (wide: number, high: number, color = "#cc8844") => paint(new THREE.BoxGeometry(wide, high, wide).translate(0, high / 2, 0), color);
function thing(x: number, z: number, geometry = box(2, 4), material: THREE.Material = painted) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, x < 0 ? 1 : 0, z);
  return mesh;
}
/** The ground as the island draws it. */
function ground() {
  const sheet = new THREE.PlaneGeometry(120, 120, 60, 60).rotateX(-Math.PI / 2);
  const { position } = sheet.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, grid.heights[i]);
  sheet.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(0.5), 3));
  sheet.setAttribute("under", new THREE.Float32BufferAttribute(new Float32Array(position.count * 4).fill(-1), 4));
  sheet.setAttribute("trail", new THREE.Float32BufferAttribute(new Float32Array(position.count), 1));
  return new THREE.Mesh(sheet, new THREE.MeshLambertMaterial());
}

/** A renderer that only counts what it is asked to draw, and has its programs when `programs` is kept. */
function renderer(programs: Promise<unknown> = Promise.resolve()) {
  const drawn: THREE.Object3D[] = [];
  const gl = { compileAsync: () => programs, extensions: { has: () => true }, xr: { enabled: false }, autoClear: true, getDrawingBufferSize: (size: THREE.Vector2) => size.set(640, 360), getRenderTarget: () => null, setRenderTarget: () => undefined, getClearColor: (c: THREE.Color) => c, getClearAlpha: () => 1, setClearColor: () => undefined, render: (scene: THREE.Object3D) => void drawn.push(scene) };
  return { gl: gl as unknown as THREE.WebGLRenderer, drawn };
}

/** Looks from the water at the shore. */
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 900);
const look = (from: [number, number, number], to: [number, number, number]) => {
  camera.position.set(...from);
  camera.lookAt(...to);
};

let clock = 0;
beforeEach(async () => {
  await simplifierReady();
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  look([22, 5, 0], [0, 0.5, 0]);
});

/** Work in the background, done at once. */
const atOnce: typeof afterArrival = (turn, done) => {
  while (!turn());
  done?.();
  return () => undefined;
};

function start(scene: THREE.Scene, room = 20_000, background: typeof afterArrival = atOnce, programs?: Promise<unknown>) {
  const island = new IslandInWater(grid, 0, FOREST_LOOK.light, room, background);
  const { gl, drawn } = renderer(programs);
  /** The game goes on for so many seconds, ten pictures in each. */
  const goOn = async (seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) {
      clock += 100;
      island.draw(gl, scene, camera);
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  const batch = () => (drawn[drawn.length - 1] as THREE.Scene).children[0] as THREE.BatchedMesh;
  /** The numbers of all copies there are in the mesh: between them are those of copies that have been taken out. */
  const copies = () => {
    const all = (batch() as unknown as { _instanceInfo: { active: boolean }[] })._instanceInfo;
    return all.flatMap(({ active }, i) => (active ? [i] : []));
  };
  /** Where all that is drawn just now stands, by its foot: x and z. */
  const shown = () => {
    const [mesh, at, places] = [batch(), new THREE.Matrix4(), [] as string[]];
    for (const i of copies()) if (mesh.getVisibleAt(i)) places.push(`${Math.round(mesh.getMatrixAt(i, at).elements[12])} ${Math.round(at.elements[14])}`);
    return places;
  };
  const triangles = () => {
    let sum = 0;
    for (const i of copies()) if (batch().getVisibleAt(i)) sum += batch().getGeometryRangeAt(batch().getGeometryIdAt(i))!.count / 3;
    return sum;
  };
  return { island, drawn, goOn, batch, copies, shown, triangles };
}

describe("the island in the water", () => {
  it("has the land in it and what stands at the shore, and not what stands far behind it", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0), thing(-55, 0), thing(-4, 6));
    const { goOn, shown, triangles } = start(scene);
    await goOn(2);
    expect(shown()).toEqual(expect.arrayContaining(["0 0", "-3 0", "-4 6"]));
    expect(shown()).not.toContain("-55 0");
    expect(triangles()).toBeGreaterThan(24);
  });

  it("has nothing new to send to the graphics card while nobody moves, although where something stands comes out a hair different now and then", async () => {
    const bridge = thing(-3, 0);
    bridge.rotation.y = Math.PI;
    const { goOn, shown, batch } = start(new THREE.Scene().add(ground(), bridge, thing(-4, 6)));
    await goOn(2);
    expect(shown()).toContain("-3 0");
    const places = () => (batch() as unknown as { _matricesTexture: THREE.Texture })._matricesTexture.version;
    const before = places();
    const real = bridge.updateMatrixWorld.bind(bridge);
    let times = 0;
    bridge.updateMatrixWorld = (force) => {
      real(force);
      bridge.matrixWorld.elements[2] += ++times % 2 ? 1e-16 : -1e-16;
    };
    await goOn(2);
    expect(times).toBeGreaterThan(10);
    expect(places()).toBe(before);
  });

  it("is not drawn before the graphics card has what it is drawn with", async () => {
    let keep = () => {};
    const { goOn, drawn } = start(new THREE.Scene().add(ground(), thing(-3, 0)), 20_000, atOnce, new Promise<void>((resolve) => (keep = resolve)));
    await goOn(3);
    expect([drawn.length, islandUniforms.uIslandShows.value]).toEqual([0, 0]);
    keep();
    await goOn(0.3);
    expect(drawn.length).toBeGreaterThan(0);
    expect(islandUniforms.uIslandShows.value).toBeGreaterThan(0);
    expect(islandUniforms.uIslandShows.value).toBeLessThan(0.5);
  });

  it("comes up softly when it is ready, and shows nothing before", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    const { goOn } = start(scene);
    const seen: number[] = [];
    for (let i = 0; i < 25; i++) {
      await goOn(0.1);
      seen.push(islandUniforms.uIslandShows.value);
    }
    expect(seen[0]).toBe(0);
    expect(seen[24]).toBe(1);
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBeLessThan(0.17);
  });

  it("is not drawn while there is no water in the picture, and the water is not told to show it", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0), thing(-11, 0));
    const { goOn, drawn } = start(scene);
    await goOn(2);
    const before = drawn.length;
    // Down at the thing on the land, whose picture would hang right under it.
    look([-7, 7, 0], [-11, 0, 0]);
    await goOn(1);
    expect(drawn.length).toBe(before);
    expect(islandUniforms.uIslandShows.value).toBe(0);
    look([22, 5, 0], [0, 0.5, 0]);
    await goOn(0.1);
    expect(drawn.length).toBe(before + 1);
    expect(islandUniforms.uIslandShows.value).toBe(1);
  });

  it("follows what moves in the very same picture", async () => {
    const boat = thing(6, 0, box(2, 2), body);
    const scene = new THREE.Scene().add(ground(), boat);
    const { goOn, shown } = start(scene);
    await goOn(2);
    expect(shown()).toContain("6 0");
    boat.position.set(9, 0, 3);
    await goOn(0.1);
    expect(shown()).toContain("9 3");
  });

  it("lets Milo in as he comes to the water, and out again as he leaves it, softly both times", async () => {
    const milo = thing(-40, 0, box(1, 1.7), body);
    const scene = new THREE.Scene().add(ground(), milo);
    const { goOn, batch, shown } = start(scene);
    await goOn(2);
    expect(shown()).not.toContain("-40 0");
    const color = new THREE.Vector4();
    const there = () => {
      const [mesh, at] = [batch(), new THREE.Matrix4()];
      for (let i = 0; i < mesh.instanceCount; i++) if (Math.round(mesh.getMatrixAt(i, at).elements[12]) === Math.round(milo.position.x)) return mesh.getVisibleAt(i) ? (mesh.getColorAt(i, color) as THREE.Vector4).w : 0;
      return 0;
    };
    milo.position.x = -2;
    const came: number[] = [];
    for (let i = 0; i < 20; i++) {
      await goOn(0.1);
      came.push(there());
    }
    expect(came[0]).toBe(0);
    expect(came[19]).toBe(1);
    for (let i = 1; i < came.length; i++) expect(came[i] - came[i - 1]).toBeLessThan(0.25);
    milo.position.x = -40;
    const went: number[] = [];
    for (let i = 0; i < 20; i++) {
      await goOn(0.1);
      went.push(there());
    }
    expect(went[19]).toBe(0);
    for (let i = 1; i < went.length; i++) expect(went[i - 1] - went[i]).toBeLessThan(0.25);
  });

  it("hides what is hidden, and has the far form of a friend there as soon as the near one goes", async () => {
    const [near, far] = [thing(-2, 0, box(1.2, 1.5), body), thing(-2, 0, box(1.2, 1.4), body)];
    const friend = new THREE.Group().add(near);
    const scene = new THREE.Scene().add(ground(), friend, far);
    const { goOn, batch } = start(scene);
    // Both have been seen once, as on every walk through an island.
    await goOn(2);
    friend.visible = false;
    await goOn(1);
    const form = () => {
      const [mesh, color] = [batch(), new THREE.Vector4()];
      const forms: number[] = [];
      for (let i = 0; i < mesh.instanceCount; i++) if (Math.round(mesh.getMatrixAt(i, new THREE.Matrix4()).elements[12]) === -2) forms.push(mesh.getVisibleAt(i) ? (mesh.getColorAt(i, color) as THREE.Vector4).w : 0);
      return forms;
    };
    expect(form().sort()).toEqual([0, 1]);
    friend.visible = true;
    far.visible = false;
    await goOn(0.2);
    // One goes as the other comes: together they are always about one friend.
    const both = form();
    expect(both[0] + both[1]).toBeCloseTo(1, 5);
    expect(Math.min(...both)).toBeGreaterThan(0.2);
  });

  it("finds what is put into the scene later, and lets go of what is taken out of it", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    const { goOn, shown } = start(scene);
    await goOn(2);
    const gate = thing(-2, 8);
    scene.add(gate);
    await goOn(2);
    expect(shown()).toContain("-2 8");
    scene.remove(gate);
    await goOn(2);
    expect(shown()).not.toContain("-2 8");
  });

  it("keeps no light copy of what is gone: a child may play on one island for an hour, and every game brings shapes of its own", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    const { goOn, shown, batch } = start(scene);
    await goOn(2);
    /** How many shapes the mesh in the water holds. */
    const shapes = () => (batch() as unknown as { _geometryInfo: { active: boolean }[] })._geometryInfo.filter(({ active }) => active).length;
    const before = shapes();
    for (let round = 0; round < 4; round++) {
      const shape = box(2, 3 + round);
      const [gate, other] = [thing(-2, 8, shape), thing(-2, -8, shape)];
      scene.add(gate, other);
      await goOn(2);
      expect(shown()).toEqual(expect.arrayContaining(["-2 8", "-2 -8"]));
      const both = shapes();
      expect(both).toBeGreaterThan(before);
      // As long as one of the two is there they both have it.
      scene.remove(gate);
      await goOn(2);
      expect(shown()).toContain("-2 -8");
      expect(shapes()).toBe(both);
      // What gets another shape has no use for the one it had.
      other.geometry = box(2, 2);
      await goOn(2);
      expect(shown()).toContain("-2 -8");
      expect(shapes()).toBe(both);
      scene.remove(other);
      await goOn(2);
      expect(shapes()).toBe(before);
    }
    expect(shown()).toContain("-3 0");
  });

  it("leaves nothing behind of what is gone again before its light copies were made", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    const turns: (() => boolean)[] = [];
    let waits = false;
    const { goOn, shown, copies } = start(scene, 20_000, (turn, done) => {
      if (!waits) return atOnce(turn, done);
      turns.push(() => {
        if (!turn()) return false;
        done?.();
        return true;
      });
      return () => undefined;
    });
    await goOn(2);
    const before = copies().length;
    waits = true;
    const many = Array.from({ length: 12 }, (_, i) => thing(-2, i * 3 - 16, box(2, 2 + i / 10)));
    scene.add(...many);
    await goOn(1);
    expect(turns).toHaveLength(1);
    // They go while the first of them are being made.
    vi.mocked(performance.now).mockImplementation(() => (clock += 50));
    turns[0]();
    vi.mocked(performance.now).mockImplementation(() => clock);
    scene.remove(...many);
    await goOn(1);
    while (!turns[0]());
    await goOn(2);
    expect(copies()).toHaveLength(before);
    expect(shown()).toContain("-3 0");
  });

  it("has every copy near the shore of what stands about in many copies, in its own colour", async () => {
    const trees = new THREE.InstancedMesh(box(1.5, 5, "#ffffff"), painted, 40);
    for (let i = 0; i < 40; i++) {
      trees.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-3 - i * 1.4, 1, i % 2 ? 6 : -6));
      trees.setColorAt(i, new THREE.Color(0, i === 0 ? 1 : 0.5, 0));
    }
    const scene = new THREE.Scene().add(ground(), trees);
    const { goOn, shown, batch } = start(scene);
    await goOn(2);
    const seen = shown().filter((place) => place !== "0 0");
    expect(seen.length).toBeGreaterThan(8);
    expect(seen.length).toBeLessThan(25);
    expect(seen).toContain("-3 -6");
    const colors: string[] = [];
    for (let i = 0; i < batch().instanceCount; i++) colors.push((batch().getColorAt(i, new THREE.Vector4()) as THREE.Vector4).toArray().slice(0, 3).join(" "));
    expect(colors).toContain("0 1 0");
    expect(colors).toContain("0 0.5 0");
  });

  it("has each of a crowd in its own colour still when they are drawn in another order, as they are while Milo walks, and does not take that for walking about", async () => {
    const trees = new THREE.InstancedMesh(box(1.5, 5, "#ffffff"), painted, 40);
    for (let i = 0; i < 40; i++) {
      trees.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-3 - (i % 4) * 2, 1, i * 2 - 40));
      trees.setColorAt(i, new THREE.Color(0, i / 40, 0));
    }
    shadeNearOnly(trees);
    /** The sun looks at one stretch of the row, which puts those who stand there first. */
    const sunOver = (z: number) => {
      const sun = new THREE.OrthographicCamera(-9, 9, 9, -9, 1, 60);
      sun.position.set(-5, 30, z);
      sun.lookAt(-5, 0, z);
      sun.updateMatrixWorld(true);
      const told = [null, trees, sun, sun, trees.geometry, painted, null] as unknown as Parameters<THREE.Object3D["onBeforeShadow"]>;
      const before = trees.instanceMatrix.array.slice();
      trees.onBeforeShadow(...told);
      trees.onAfterShadow(...told);
      expect(trees.instanceMatrix.array).not.toEqual(before);
    };
    sunOver(0);
    const scene = new THREE.Scene().add(ground(), trees);
    const { goOn, shown, batch } = start(scene, 700);
    /** The colour of whatever is drawn, by where it stands. */
    const colours = () => {
      const [at, tint, seen] = [new THREE.Matrix4(), new THREE.Vector4(), new Map<string, number>()];
      for (let i = 0; i < batch().instanceCount; i++) {
        if (!batch().getVisibleAt(i)) continue;
        const { elements } = batch().getMatrixAt(i, at);
        seen.set(`${Math.round(elements[12])} ${Math.round(elements[14])}`, (batch().getColorAt(i, tint) as THREE.Vector4).y);
      }
      return seen;
    };
    await goOn(2);
    const first = shown().sort();
    expect(first.length).toBeGreaterThan(10);

    for (const z of [30, -30]) {
      sunOver(z);
      await goOn(1.5);
      expect(shown().sort()).toEqual(first);
      for (let i = 0; i < 40; i++) {
        const seen = colours().get(`${-3 - (i % 4) * 2} ${i * 2 - 40}`);
        if (seen !== undefined) expect(seen, `tree ${i}`).toBeCloseTo(i / 40, 2);
      }
    }
  });

  it("does not look again and again at a crowd too far from the water because it is drawn in another order", async () => {
    const trees = new THREE.InstancedMesh(box(1.5, 5, "#ffffff"), painted, 20);
    for (let i = 0; i < 20; i++) trees.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-52, 1, i * 4 - 40));
    shadeNearOnly(trees);
    let works = 0;
    const counted: typeof afterArrival = (turn, done, how) => {
      works++;
      return atOnce(turn, done, how);
    };
    const { goOn, shown } = start(new THREE.Scene().add(ground(), trees), 20_000, counted);
    await goOn(2);
    expect(shown().filter((place) => place !== "0 0")).toEqual([]);
    const before = works;
    const { boundingBox } = trees.geometry;
    const copied = vi.spyOn(THREE.Box3.prototype, "copy");
    for (const z of [30, -30, 0]) {
      const sun = new THREE.OrthographicCamera(-9, 9, 9, -9, 1, 60);
      sun.position.set(-52, 30, z);
      sun.lookAt(-52, 0, z);
      sun.updateMatrixWorld(true);
      const told = [null, trees, sun, sun, trees.geometry, painted, null] as unknown as Parameters<THREE.Object3D["onBeforeShadow"]>;
      trees.onBeforeShadow(...told);
      trees.onAfterShadow(...told);
      await goOn(1.5);
    }
    expect(copied.mock.calls.filter(([from]) => from === boundingBox)).toHaveLength(0);
    copied.mockRestore();
    expect(works).toBe(before);
  });

  it("never draws more than there is room for, and Milo is in it all the same", async () => {
    const milo = thing(-2, 0, box(1, 1.7), body);
    const crowd = Array.from({ length: 60 }, (_, i) => thing(-3 - (i % 5), i - 30, box(1.5, 3 + (i % 7))));
    const herd = Array.from({ length: 40 }, (_, i) => thing(2 + (i % 4), i - 20, box(1.4, 2), body));
    const scene = new THREE.Scene().add(ground(), milo, ...crowd, ...herd);
    const room = 600;
    const { goOn, shown, triangles, island } = start(scene, room);
    island.milo = milo.position;
    for (let i = 0; i < 20; i++) {
      for (const one of [milo, ...herd]) one.position.z += Math.sin(i + one.id) * 0.3;
      look([22, 5, Math.sin(i) * 10], [0, 0.5, Math.cos(i) * 10]);
      await goOn(0.2);
      if (i > 5) expect(triangles()).toBeLessThanOrEqual(room);
    }
    look([22, 5, milo.position.z], [0, 0.5, milo.position.z]);
    await goOn(1);
    expect(shown()).toContain(`${Math.round(milo.position.x)} ${Math.round(milo.position.z)}`);
    expect(triangles()).toBeGreaterThan(room * 0.5);
  });

  it("keeps to its choice of what stands still while the camera turns: a thing is there from everywhere or from nowhere", async () => {
    const crowd = Array.from({ length: 80 }, (_, i) => thing(-3 - (i % 9), i * 1.3 - 52, box(1.5, 3 + (i % 7))));
    const { goOn, shown } = start(new THREE.Scene().add(ground(), ...crowd), 900);
    await goOn(2);
    const name = ({ position }: THREE.Object3D) => `${Math.round(position.x)} ${Math.round(position.z)}`;
    const [there, missing] = [new Set<string>(), new Set<string>()];
    const views: [[number, number, number], [number, number, number]][] = [[[22, 5, 0], [0, 0.5, 0]], [[6, 5, 20], [-6, 0.5, 16]], [[8, 5, -30], [-6, 0.5, -20]], [[40, 12, 10], [0, 0.5, 0]], [[5, 4, 0], [-6, 0.5, 5]]];
    for (const [from, to] of views) {
      look(from, to);
      await goOn(0.1);
      camera.updateMatrixWorld();
      const sees = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const now = new Set(shown());
      for (const one of crowd) {
        const image = new THREE.Vector3(one.position.x, -3, one.position.z);
        if (now.has(name(one))) there.add(name(one));
        else if (sees.containsPoint(image)) missing.add(name(one));
      }
    }
    expect(there.size).toBeGreaterThan(15);
    expect(missing.size).toBeGreaterThan(15);
    expect(Array.from(there).filter((one) => missing.has(one))).toEqual([]);
  });

  it("knows what goes about also when it is so slow that no two pictures differ", async () => {
    const crowd = Array.from({ length: 70 }, (_, i) => thing(-3 - (i % 5) * 2, i * 1.6 - 55, box(1.5, 5)));
    const boat = thing(6, 0, box(1, 0.8));
    const { goOn, shown } = start(new THREE.Scene().add(ground(), ...crowd, boat), 600);
    await goOn(2);
    // As long as it lies still it stands back behind what is larger.
    expect(shown()).not.toContain("6 0");
    for (let i = 0; i < 30; i++) {
      boat.position.x += 0.015;
      await goOn(0.1);
    }
    expect(shown()).toContain("6 0");
  });

  it("has rather in it what goes about near Milo than what is larger and far away from him", async () => {
    const [near, far] = [thing(4, 0, box(1, 1.5)), thing(4, 45, box(1.5, 2.5))];
    const { goOn, shown, island } = start(new THREE.Scene().add(ground(), near, far), 80);
    const go = async (milo: { x: number; z: number }) => {
      island.milo = milo;
      for (let i = 0; i < 30; i++) {
        for (const one of [near, far]) one.position.x = 4 + 0.1 * (i % 2);
        await goOn(0.1);
      }
    };
    look([30, 20, 20], [0, 0, 20]);
    await go({ x: -2, z: 2 });
    expect(shown()).toContain("4 0");
    expect(shown()).not.toContain("4 45");
    await go({ x: -2, z: 43 });
    expect(shown()).toContain("4 45");
    expect(shown()).not.toContain("4 0");
  });

  it("has nothing in it of a gull overhead, or of the sign that floats over a friend", async () => {
    const [gull, sign] = [thing(5, 0, box(1.5, 0.6), painted), thing(-2, 3, box(1, 1), new THREE.MeshBasicMaterial())];
    gull.position.y = 8;
    const { goOn, shown } = start(new THREE.Scene().add(ground(), thing(-3, 0), gull, sign));
    for (let i = 0; i < 20; i++) {
      gull.position.z += 0.2;
      sign.position.y = 3 + Math.sin(i) * 0.3;
      await goOn(0.1);
    }
    await goOn(1);
    expect(shown().sort()).toEqual(["-3 0", ...shown().filter((place) => place === "0 0")].sort());
  });

  it("makes the light copies of what goes about once, even if nothing is left of it in them, and not anew twice a second for as long as it does", async () => {
    // A garland of crumbs: each of them is far smaller than what a light copy may leave out.
    const crumbs = merge(Array.from({ length: 24 }, (_, i) => paint(new THREE.BoxGeometry(0.02, 0.02, 0.02).translate(Math.sin(i) * 1.5, 1 + Math.cos(i * 2), Math.cos(i) * 1.5), "#cc8844")));
    const garland = thing(-3, 0, crumbs);
    const scene = new THREE.Scene().add(ground(), thing(-5, 4), garland);
    let begun = 0;
    const { island, goOn } = start(scene, 20_000, (turn, done) => {
      begun++;
      return atOnce(turn, done);
    });
    const goAbout = async (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        garland.position.x = -3 + Math.sin(i / 3);
        await goOn(0.1);
      }
    };
    await goAbout(3);
    const first = begun;
    expect(first).toBeGreaterThan(0);
    await goAbout(10);
    expect(begun).toBe(first);

    // With another shape it is another thing.
    garland.geometry = box(2, 3);
    await goAbout(2);
    expect(begun).toBe(first + 1);
    island.dispose();
  });

  it("is being got ready till it is there for the first time, and after that only kept up: a device that is slow with that is slow", async () => {
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    const background = vi.fn(atOnce);
    const { goOn } = start(scene, 20_000, background);
    await goOn(2);
    scene.add(thing(-4, 6));
    await goOn(2);
    expect(background.mock.calls.map(([, , kind]) => (kind as { upkeep?: boolean } | undefined)?.upkeep)).toEqual([false, true]);
  });

  it("leaves it at the sky where the browser cannot make light copies, and does not try again and again", async () => {
    const able = vi.fn(async () => false);
    const background = vi.fn(atOnce);
    const island = new IslandInWater(grid, 0, FOREST_LOOK.light, 9000, background, able);
    const { gl, drawn } = renderer();
    const scene = new THREE.Scene().add(ground(), thing(-3, 0));
    for (let i = 0; i < 30; i++) {
      clock += 100;
      island.draw(gl, scene, camera);
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(able).toHaveBeenCalledTimes(1);
    expect(background).not.toHaveBeenCalled();
    expect(drawn).toEqual([]);
    expect(islandUniforms.uIslandShows.value).toBe(0);
  });

  it("goes on with everything else when something goes wrong with one model, and does not come back to that one", async () => {
    const odd = thing(-3, -6, box(2, 3));
    let asked = 0;
    Object.defineProperty(odd.geometry, "index", {
      get: () => {
        asked++;
        throw new TypeError("an odd model");
      },
    });
    const scene = new THREE.Scene().add(ground(), odd, thing(-3, 0));
    let wrong = 0;
    /** As the browser does it: a task in which something goes wrong is over, and everything else goes on. */
    const tasks: typeof afterArrival = (turn, done) => {
      try {
        while (!turn());
        done?.();
      } catch {
        wrong++;
      }
      return () => undefined;
    };
    const { goOn, shown } = start(scene, 20_000, tasks);
    await goOn(2);
    expect(shown()).toContain("-3 0");
    scene.add(thing(-4, 8));
    await goOn(2);
    expect(shown()).toContain("-4 8");
    expect([wrong, asked]).toEqual([1, 1]);
  });

  it("stops its work and gives everything back when it goes", async () => {
    const stopped = vi.fn();
    const island = new IslandInWater(grid, 0, FOREST_LOOK.light, 9000, () => stopped);
    const { gl } = renderer();
    clock += 100;
    island.draw(gl, new THREE.Scene().add(ground(), thing(-3, 0)), camera);
    await Promise.resolve();
    await Promise.resolve();
    expect(islandUniforms.uIsland.value).toBe(island.picture.target.texture);
    const gone = vi.fn();
    island.picture.target.addEventListener("dispose", gone);
    island.dispose();
    expect(stopped).toHaveBeenCalled();
    expect(gone).toHaveBeenCalled();
    expect([islandUniforms.uIsland.value, islandUniforms.uIslandDepth.value, islandUniforms.uIslandShows.value]).toEqual([null, null, 0]);
  });
});
