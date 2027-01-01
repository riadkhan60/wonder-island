import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import { finish } from "../lib/background";
import { ball, madeOf, merge, paint, part } from "../lib/geometry";
import { propMaterial, sceneryMaterial } from "../lib/materials";
import { shadeNearOnly } from "../lib/nearShade";
import { sparkGeometry, sparkMaterial } from "../effects/sparks";
import { newGlow } from "../worlds/funfair/glow";
import { DEEP } from "./glowShader";
import { airUniforms } from "./hazeShader";
import { COVERS, HALO, LampHalos } from "./lampHalos";
import { knownLamps } from "./lampSpots";

const globe = (x = 0, y = 0, z = 0, size = 0.2) => madeOf(part(ball(size, 2), "#ffe9a0", { p: [x, y, z] }), "lamp");
/** A lit pane in a wall, that looks along z. */
function pane(): THREE.BufferGeometry {
  const flat = new THREE.PlaneGeometry(0.4, 0.4);
  flat.deleteAttribute("uv");
  return madeOf(part(flat, "#ffe9a0"), "lamp");
}

/** The halos over a scene with these things in it, as they are once it has been looked through and drawn. */
const over = (...things: THREE.Object3D[]) => overGround(undefined, ...things);

/** The same where the ground is as high as this. */
function overGround(ground: ((x: number, z: number) => number) | undefined, ...things: THREE.Object3D[]) {
  const scene = new THREE.Scene();
  scene.add(...things);
  const halos = new LampHalos(1, ground);
  const go = (delta = 0) => {
    scene.updateMatrixWorld();
    halos.follow(scene, delta);
  };
  const search = () => {
    finish(halos.search(scene));
    go();
  };
  search();
  const { geometry } = halos.mesh;
  const row = (name: string) => (i: number) => {
    const values = geometry.attributes[name] as THREE.InstancedBufferAttribute;
    return Array.from({ length: values.itemSize }, (_, k) => +values.getComponent(i, k).toFixed(4));
  };
  return { scene, halos, go, search, count: () => geometry.instanceCount, lamp: row("lamp"), facing: row("facing"), tone: row("tone"), build: row("build"), written: () => (geometry.attributes.lamp as THREE.InstancedBufferAttribute).version };
}

describe("a halo", () => {
  it("is round every lamp, wherever that has been put and however large", () => {
    const post = new THREE.Mesh(globe(0, 2, 0), propMaterial);
    post.position.set(5, 1, -3);
    post.scale.setScalar(1.5);
    const { count, lamp, halos } = over(post);
    expect(count()).toBe(1);
    expect(lamp(0).slice(0, 3)).toEqual([5, 4, -3]);
    expect(lamp(0)[3]).toBeCloseTo(0.3, 1);
    expect([halos.mesh.visible, halos.mesh.frustumCulled]).toEqual([true, false]);
  });

  it("is round each of the many copies of a thing", () => {
    const posts = new THREE.InstancedMesh(globe(0, 2, 0), sceneryMaterial, 3);
    [4, 8, 12].forEach((x, i) => posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)));
    // The third is not drawn on this phone.
    posts.count = 2;
    const { count, lamp } = over(posts);
    expect([count(), lamp(0)[0], lamp(1)[0]]).toEqual([2, 4, 8]);
  });

  it("has the color of its lamp, warmer, and a crystal's is faint and has the color of its copy", () => {
    const crystals = new THREE.InstancedMesh(madeOf(paint(ball(0.3, 1), "#ffffff", 1), "crystal"), sceneryMaterial, 1);
    crystals.setMatrixAt(0, new THREE.Matrix4());
    crystals.setColorAt(0, new THREE.Color("#4080ff"));
    const { tone } = over(new THREE.Mesh(globe(), propMaterial), crystals);
    const [r, g, b] = tone(0);
    expect(r).toBeCloseTo(HALO.lamp, 2);
    // The lamp itself is #ffe9a0: there is less blue in its light, and never too little.
    expect(g / r).toBeLessThan(0xe9 / 0xff);
    expect(b / r).toBeLessThan(0xa0 / 0xff - 0.15);
    expect(b / r).toBeGreaterThan(1 - DEEP - 0.01);
    const [red, green, blue] = tone(1);
    expect(blue).toBeCloseTo(HALO.crystal, 2);
    expect(red).toBeLessThan(green);
    expect(green).toBeLessThan(blue);
    expect(red / blue).toBeCloseTo(1 - DEEP, 1);
    expect(HALO.crystal).toBeLessThan(HALO.lamp / 1.5);
    // By day all of them are modest.
    expect(HALO.lamp).toBeLessThanOrEqual(0.5);
  });

  it("is round a paper lantern too, of which all shines, and not round a sparkle or what a game is played with", () => {
    const paper = () => new THREE.Mesh(part(ball(0.3, 2), "#ffb0c0", { p: [0, 3, 0] }), newGlow("paper"));
    const { count, lamp, tone } = over(paper());
    expect([count(), lamp(0)[1]]).toEqual([1, 3]);
    expect(tone(0)[0]).toBeCloseTo(HALO.light, 2);
    // The pieces of the fair's games have a soft light of their own among them, for the one that is wanted.
    const game = new THREE.Group();
    game.add(paper(), new THREE.Sprite());
    const sparkles = new THREE.InstancedMesh(sparkGeometry(), sparkMaterial(), 4);
    expect(over(game, sparkles).count()).toBe(0);
  });

  it("is not round what has one already, what no light is made for, and what is no lamp", () => {
    const plain = new THREE.Mesh(globe(), new THREE.MeshLambertMaterial());
    const yellow = new THREE.Mesh(part(ball(), "#ffe9a0"), propMaterial);
    const giant = new THREE.Group();
    giant.add(new THREE.Mesh(madeOf(paint(ball(2, 1), "#ffffff", 1), "crystal"), propMaterial), new THREE.Sprite());
    const { count, halos } = over(plain, yellow, giant);
    expect(count()).toBe(0);
    // An island without lamps costs no draw call.
    expect(halos.mesh.visible).toBe(false);
  });

  it("knows how high over the ground its lamp is, and does without where there is none to know", () => {
    const things = () => [new THREE.Mesh(globe(3, 5, 0), propMaterial), new THREE.Mesh(globe(7, 5, 0), propMaterial)] as const;
    const { build } = overGround((x) => x / 2, ...things());
    expect([build(0)[1], build(1)[1]]).toEqual([3.5, 1.5]);
    // Under a bridge the ground is over it, which says nothing.
    expect(overGround(() => 9, ...things()).build(0)[1]).toBeGreaterThan(100);
    expect(over(...things()).build(0)[1]).toBeGreaterThan(100);
  });

  it("is round a lamp that stands by itself, whatever else has a soft light somewhere on the island", () => {
    expect(over(new THREE.Mesh(globe(), propMaterial), new THREE.Sprite()).count()).toBe(1);
  });
});

describe("the halos of an island", () => {
  it("go with their lamps, and nothing is written while those stand still", () => {
    const boat = new THREE.Group();
    boat.add(new THREE.Mesh(globe(0, 1, 0), propMaterial));
    const { go, lamp, written } = over(new THREE.Mesh(globe(), propMaterial), boat);
    const before = written();
    for (let n = 0; n < 5; n++) go(0.016);
    expect(written()).toBe(before);
    boat.position.x = 7;
    go(0.016);
    expect([lamp(0)[0], lamp(1)[0]]).toEqual([0, 7]);
    expect(written()).toBe(before + 1);
  });

  it("are sent off once for each picture, however many things move, and nothing is made anew for that", () => {
    const boats = [0, 1, 2].map((z) => new THREE.Mesh(globe(0, 1, z), propMaterial));
    const { halos, go, lamp, written } = over(...boats);
    const before = written();
    for (let n = 1; n <= 10; n++) {
      for (const boat of boats) boat.position.x = n;
      go(0.016);
    }
    expect([0, 1, 2].map((i) => lamp(i)[0])).toEqual([10, 10, 10]);
    expect(written()).toBe(before + 10);
    // three keeps one new thing for each part of an attribute that is to be sent, and none for all of it.
    expect((halos.mesh.geometry.attributes.lamp as THREE.InstancedBufferAttribute).updateRanges).toEqual([]);
  });

  it("of what moves are told how high the ground is only at first, for that takes its time", () => {
    let asked = 0;
    const boat = new THREE.Mesh(globe(0, 1, 0), propMaterial);
    const sea = () => {
      asked++;
      return 0;
    };
    const { go, lamp, build } = overGround(sea, boat);
    expect(build(0)[1]).toBe(1);
    const first = asked;
    for (let n = 1; n <= 200; n++) {
      boat.position.x = n / 10;
      go(0.016);
    }
    expect(lamp(0)[0]).toBe(20);
    expect(asked - first).toBeLessThan(10);
  });

  it("stay as they are, each in its own colour and lying on the ground, when a crowd is drawn in another order, as it is while Milo walks: nobody has moved", () => {
    const crystals = new THREE.InstancedMesh(madeOf(part(ball(0.4, 2), "#ffffff", { p: [0, 2, 0] }), "crystal"), sceneryMaterial, 6);
    for (let i = 0; i < 6; i++) {
      crystals.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 0, 0));
      crystals.setColorAt(i, new THREE.Color(0.2 + i / 10, 0.3, 1 - i / 10));
    }
    shadeNearOnly(crystals);
    const { go, search, lamp, tone, build, written } = overGround(() => 0.5, crystals);
    const all = () => Array.from({ length: 6 }, (_, i) => [lamp(i), tone(i), build(i)]);
    const before = all();
    expect(before.map(([at]) => at[0])).toEqual([0, 10, 20, 30, 40, 50]);
    expect(before.every(([, , [, over]]) => over === 1.5)).toBe(true);
    const sent = written();
    for (const x of [50, 20, 0, 40, 10, 30, 0, 50]) {
      const sun = new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 60);
      sun.position.set(x, 30, 0);
      sun.lookAt(x, 0, 0);
      sun.updateMatrixWorld(true);
      const told = [null, crystals, sun, sun, crystals.geometry, sceneryMaterial, null] as unknown as Parameters<THREE.Object3D["onBeforeShadow"]>;
      crystals.onBeforeShadow(...told);
      crystals.onAfterShadow(...told);
      go(0.016);
    }
    expect(written()).toBe(sent);
    // Somebody lights a lamp, and all are put anew.
    search();
    expect(all()).toEqual(before);
  });

  it("lie on the ground for as long as their lamps stand still, however often the places of those are worked out anew and other lamps come and go", () => {
    const post = new THREE.Mesh(globe(0, 2, 0), propMaterial);
    post.rotation.y = Math.PI;
    const { scene, halos, go, search, build, written } = overGround(() => 0.5, post);
    expect(build(0)[1]).toBe(1.5);
    const sent = written();
    for (let n = 1; n <= 12; n++) {
      // Now and then the last digit of it is another one.
      scene.updateMatrixWorld();
      post.matrixWorld.elements[2] += n % 2 ? 2e-17 : -2e-17;
      halos.follow(scene, 0.016);
    }
    expect(written()).toBe(sent);
    for (let n = 0; n < 12; n++) {
      const another = new THREE.Mesh(globe(5, 2, n), propMaterial);
      scene.add(another);
      search();
      another.removeFromParent();
      search();
    }
    go(0.016);
    expect(build(0)[1]).toBe(1.5);
  });

  it("go out with their lamps, whether those are hidden or gone", () => {
    const [house, cart] = [new THREE.Group(), new THREE.Mesh(globe(2), propMaterial)];
    house.add(new THREE.Mesh(globe(1), propMaterial));
    const { go, lamp, scene, search, count } = over(house, cart);
    expect([lamp(0)[3], lamp(1)[3]].every((size) => size > 0.1)).toBe(true);
    house.visible = false;
    go();
    expect([lamp(0)[3], lamp(1)[3] > 0.1]).toEqual([0, true]);
    house.visible = true;
    scene.remove(cart);
    go();
    expect([lamp(0)[3] > 0.1, lamp(1)[3]]).toEqual([true, 0]);
    search();
    expect(count()).toBe(1);
  });

  it("of what goes about while it is hidden are not written, and are in the right place as soon as it is there again", () => {
    const boat = new THREE.Mesh(globe(0, 1, 0), propMaterial);
    const { go, lamp, written } = over(boat);
    boat.visible = false;
    go(0.016);
    const before = written();
    for (let n = 1; n <= 9; n++) {
      boat.position.x = n;
      go(0.016);
    }
    expect(written()).toBe(before);
    boat.visible = true;
    go(0.016);
    expect(lamp(0)[0]).toBe(9);
    expect(lamp(0)[3]).toBeGreaterThan(0);
  });

  it("come up slowly round what is new, while the others stay as they are", () => {
    const { go, facing, scene, search, count } = over(new THREE.Mesh(globe(), propMaterial));
    go(10);
    scene.add(...Array.from({ length: 40 }, (_, i) => new THREE.Mesh(globe(i + 1), propMaterial)));
    search();
    expect(count()).toBe(41);
    expect([facing(0)[3], facing(1)[3], facing(40)[3]]).toEqual([0, 10, 10]);
    // What has been away comes up slowly as well.
    scene.children[1].visible = false;
    go(5);
    scene.children[1].visible = true;
    go(5);
    expect(facing(1)[3]).toBe(20);
  });

  it("are looked for a step at a time", () => {
    const scene = new THREE.Scene();
    for (let i = 0; i < 12; i++) scene.add(new THREE.Mesh(globe(), propMaterial));
    const work = new LampHalos(1).search(scene);
    let steps = 0;
    while (!work.next().done) steps++;
    expect(steps).toBeGreaterThanOrEqual(12);
  });

  it("are those of the shape a house has when the looking is over, if it has taken on a plainer one meanwhile because Milo walks away from it", () => {
    const [house, post] = [new THREE.Mesh(merge([globe(0, 2), globe(2, 2)]), propMaterial), new THREE.Mesh(globe(0, 3), propMaterial)];
    const scene = new THREE.Scene().add(house, post);
    const halos = new LampHalos(1);
    const search = halos.search(scene);
    // It has been looked through when it changes, and what comes after it has not.
    while (!knownLamps(house.geometry)) expect(search.next().done).toBe(false);
    expect(knownLamps(post.geometry)).toBeUndefined();
    house.geometry = globe(1, 2);
    finish(search);
    scene.updateMatrixWorld();
    halos.follow(scene, 0);
    const { lamp } = halos.mesh.geometry.attributes;
    expect(halos.mesh.geometry.instanceCount).toBe(2);
    expect(lamp.getX(0)).toBeCloseTo(1, 2);
    expect(lamp.getX(1)).toBeCloseTo(0, 2);
  });

  it("give back what they have", () => {
    const { halos } = over(new THREE.Mesh(globe(), propMaterial));
    let back = 0;
    for (const thing of [halos.mesh.geometry, halos.mesh.material]) thing.addEventListener("dispose", () => back++);
    halos.dispose();
    expect(back).toBe(2);
  });
});

describe("how a halo is drawn", () => {
  const { material } = new LampHalos(1).mesh;
  const { vertexShader } = material;

  it("lights up what is behind it, gives snow and white walls its color, and leaves alone how much of the picture shines", () => {
    // Where the picture is c and the halo h, that is h + c * (1 - alpha).
    expect(material).toMatchObject({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    expect(material.fragmentShader).toContain(`vec4( halo, ${COVERS} * strong )`);
    const seen = (c: number, h: number, strong: number) => h + c * (1 - COVERS * strong);
    // Of a warm halo of 0.4 on dark ground, and on white: nothing gets darker but the blue of the white.
    expect([seen(0.1, 0.4, 0.4) - 0.1, seen(1, 0.4, 0.4)].every((one) => one > 0.3)).toBe(true);
    expect(seen(1, 0.33, 0.4)).toBeGreaterThanOrEqual(1);
    expect(seen(1, 0.15, 0.4)).toBeLessThan(0.9);
    expect([material.transparent, material.depthTest, material.depthWrite, material.toneMapped]).toEqual([true, true, false, false]);
  });

  it("is seen all round a globe, and before a window only from the front", () => {
    const seen = worksOut(given(vertexShader, "seen"), "front", "flatness");
    for (const front of [-1, 0, 1]) expect(seen(front, 0)).toBe(1);
    expect([seen(1, 1), seen(0.8, 1), seen(0, 1), seen(-1, 1)]).toEqual([1, 1, 0, 0]);
    expect(seen(0.4, 1)).toBeGreaterThan(0.2);
  });

  it("comes up softly, however suddenly its lamp is there", () => {
    const strong = worksOut(given(vertexShader, "strong"), "seen", "clear", "uNow", "facing");
    const after = (seconds: number) => strong(1, 1, 5 + seconds, { w: 5 });
    expect([after(0), after(HALO.rises), after(60)]).toEqual([0, 1, 1]);
    expect(after(0.1)).toBeLessThan(0.05);
    expect(after(HALO.rises / 2)).toBeCloseTo(0.5);
  });

  it("is there as far as one sees, but does not fill the picture when one stands before the lamp", () => {
    const clear = worksOut(given(vertexShader, "clear"), "far");
    expect([clear(5), clear(20), clear(50), clear(120)]).toEqual([1, 1, 1, 0]);
    expect(clear(0.8)).toBe(0);
  });

  it("is hidden by the haze like its lamp, by the old one and by the new one", () => {
    expect(material.fog).toBe(true);
    // The very numbers that the haze is told, not a copy of them.
    expect(material.uniforms.uAirFar.value).toBe(airUniforms.uAirFar.value);
    expect(material.uniforms.fogNear).toBeDefined();
    expect(vertexShader).toMatch(/strong \*= 1\.0 - smoothstep\( HIDES, - place\.z \);/);
    expect(vertexShader).toMatch(/#ifdef FOG_EXP2[^#]*uAirFar;\s*#define HIDES uAirFar\.x, uAirFar\.y\s*#else[^#]*fogNear;[^#]*fogFar;\s*#define HIDES fogNear, fogFar/);
  });

  /** How high over the ground a halo lies, from its lower edge up to its upper one, and how much of the way from the eye that is: seen from `up` metres over the ground and `away` from the lamp. */
  function lying(height: number, size: number, [up, away]: readonly [number, number] = [4, 12]) {
    const text = (name: string) => given(vertexShader, name);
    const [far, tilt] = [Math.hypot(up - height, away), away / Math.hypot(up - height, away)];
    const reach = worksOut(text("reach"), "lamp")({ w: size });
    const share = worksOut(text("share"), "reach", "far")(reach, far);
    const drop = up - height;
    const above = worksOut(text("above"), "drop", "build")(drop, { y: height });
    const steep = worksOut(text("steep"), "tilt", "reach")(tilt, reach);
    const lies = worksOut(text("lies"), "above", "drop", "share", "steep")(above, drop, share, steep);
    const low = worksOut(text("low"), "above", "drop", "share", "steep")(above, drop, share, steep);
    const rows = Array.from({ length: 41 }, (_, i) => {
      const y = i / 20 - 1;
      // The card goes evenly from one depth to the other, which is so for one part of it by that.
      const way = y >= lies ? share : 1 / (1 / low + ((1 / share - 1 / low) * (y + 1)) / (lies + 1));
      return { y, way, over: up + (height + y * steep - up) * way };
    });
    return { rows, share, lies, low, reach };
  }

  it("lies before its lamp by as much as it is wide, so that no wall behind it cuts it off, but never behind the eye", () => {
    const { share, reach, rows } = lying(3, 0.2);
    expect(share).toBeCloseTo(1 - reach / Math.hypot(1, 12));
    expect(rows.every(({ way }) => way === share)).toBe(true);
    expect(worksOut(given(vertexShader, "share"), "reach", "far")(3, 2)).toBe(0.5);
  });

  it("lies on the ground where that would cut it off, just over it, so that whatever stands on it hides it", () => {
    for (const [height, size, from] of [[0.4, 0.3, [4, 12]], [0.7, 1, [4, 12]], [0.3, 0.5, [2.5, 25]], [0.4, 1, [4, 9]]] as const) {
      const { rows, lies, share } = lying(height, size, from);
      expect(lies).toBeGreaterThan(-1);
      expect(lies).toBeLessThan(0);
      for (const { y, way, over } of rows) {
        expect(over, `${height} ${size} at ${y}`).toBeGreaterThan(0.1);
        if (y < lies) expect([over < 0.13, way < share]).toEqual([true, true]);
      }
    }
  });

  it("stays as it is where the eye is under the ground that its lamp stands on", () => {
    const { rows, share, lies } = lying(0.5, 0.5, [-2, 12]);
    expect(lies).toBe(-1);
    expect(rows.every(({ way }) => way === share)).toBe(true);
  });

  it("reaches past the rim of its lamp, and past that of a large window no further than of a middling one", () => {
    const reach = worksOut(given(vertexShader, "reach"), "lamp");
    const past = (size: number) => reach({ w: size }) - size;
    expect(past(0.2)).toBeGreaterThan(0.4);
    expect(past(0.5)).toBeGreaterThan(past(0.2));
    expect(past(3)).toBeLessThan(1.7);
    expect(past(3)).toBeCloseTo(past(1.5));
  });

  it("is a card of two parts, the upper and the lower, that is told its depth and keeps its picture", () => {
    const { position, build } = new LampHalos(1).mesh.geometry.attributes;
    expect(build).toBeUndefined();
    expect(Array.from({ length: position.count }, (_, i) => position.getY(i)).sort()).toEqual([-1, -1, 0, 0, 1, 1]);
    const nearer = worksOut(given(vertexShader, "nearer"), "position", "low", "share");
    expect([-1, 0, 1].map((y) => nearer({ y }, 0.7, 0.9))).toEqual([0.7, 0.9, 0.9]);
    // What is drawn is where the lamp is; only its depth is another.
    expect(vertexShader).toContain("vec4 before = projectionMatrix * vec4( place.xyz * nearer, 1.0 );");
    expect(vertexShader).toMatch(/gl_Position\.z = before\.z \/ before\.w \* gl_Position\.w;/);
  });

  it("is brightest in the middle and has no rim", () => {
    const soft = worksOut(given(material.fragmentShader, "soft"), "inside");
    expect([soft(1), soft(0)]).toEqual([1, 0]);
    expect(soft(0.05)).toBeLessThan(0.01);
    expect(soft(0.5)).toBeLessThan(0.5);
  });
});

it("a model with several parts has as many halos as it has lamps, and those before a wall look the way the wall does", () => {
  const house = new THREE.Mesh(merge([pane(), globe(3, 0, 0)]), propMaterial);
  house.rotation.y = Math.PI / 2;
  const { count, facing } = over(house);
  expect(count()).toBe(2);
  const [window, round] = Math.hypot(...facing(0).slice(0, 3)) > 0.5 ? [facing(0), facing(1)] : [facing(1), facing(0)];
  expect(window.slice(0, 3)).toEqual([expect.closeTo(1), expect.closeTo(0), expect.closeTo(0)]);
  expect(Math.hypot(...round.slice(0, 3))).toBeLessThan(0.05);
});
