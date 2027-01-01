/** The soft spots at everybody's feet: how each lies on what is under it, where it ends, how dark it is, and that all of them are one draw. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shadowFloor } from "@/game/logic/aloft";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { OnTheChip } from "@/test/chip";
import { defined, given, resolved, worksOut } from "@/test/glsl";
import { BLOB_SHADOW_LIFT, blobSize } from "../lib/materials";
import { SUN_DIRECTION } from "../world/Sky";
import { WORLD_VIEWS } from "../worlds";
import { kartShade } from "../worlds/canyon/drive";
import { layHaze } from "./hazeShader";
import { DARK, shadeOn, SoftSpots, type FloorAt, type SpotSize } from "./softSpots";

const FEET: SpotSize = { halfWidth: 0.2, halfLength: 0.3, fade: 0.4 };
const flat: FloorAt = (_, out) => {
  out.y = 2;
  out.level = false;
  return out;
};
/** Over a hill that rises by 0.4 in a metre along x and falls by 0.2 along z. */
const hill: FloorAt = ({ x, z }, out) => {
  out.y = x * 0.4 - z * 0.2;
  out.level = false;
  return out;
};
/** A deck a metre up, wherever it is said to be, with the ground at nothing beside it. */
const deckWhere =
  (is: (x: number, z: number) => boolean): FloorAt =>
  ({ x, z }, out) => {
    const on = is(x, z);
    out.y = on ? 1 : 0;
    out.level = on;
    return out;
  };

interface Corner {
  at: THREE.Vector3;
  /** How far past the dark middle it is across and along, in lengths of the fade, and how dark the spot is. */
  soft: THREE.Vector3;
}
/** The nine corners of each spot that is drawn: the middle first. */
function drawn(spots: SoftSpots): Corner[][] {
  const { geometry } = spots.mesh;
  const [position, soft] = [geometry.getAttribute("position"), geometry.getAttribute("soft")];
  const count = spots.mesh.visible ? geometry.drawRange.count / 24 : 0;
  return Array.from({ length: count }, (_, i) =>
    Array.from({ length: 9 }, (_, k) => ({
      at: new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i * 9 + k),
      soft: new THREE.Vector3().fromBufferAttribute(soft as THREE.BufferAttribute, i * 9 + k),
    })),
  );
}
function one(floor: FloorAt, at: { x: number; y: number; z: number }, yaw = 0, size = FEET): Corner[] {
  const spots = new SoftSpots("#224466");
  spots.begin();
  spots.lay(floor, at, yaw, size);
  spots.end();
  const all = drawn(spots);
  expect(all).toHaveLength(1);
  spots.dispose();
  return all[0];
}
const wide = (corners: Corner[], axis: "x" | "z") => Math.max(...corners.map(({ at }) => at[axis])) - Math.min(...corners.map(({ at }) => at[axis]));

describe("a soft spot", () => {
  it("lies on the ground under somebody, as wide and as long as they are and its soft edge more", () => {
    const corners = one(flat, { x: 5, y: 2, z: -3 });
    expect(corners[0].at.x).toBeCloseTo(5, 5);
    expect(corners[0].at.z).toBeCloseTo(-3, 5);
    for (const { at } of corners) expect(at.y).toBeCloseTo(2 + BLOB_SHADOW_LIFT, 5);
    expect(wide(corners, "x")).toBeCloseTo(2 * 0.6, 5);
    expect(wide(corners, "z")).toBeCloseTo(2 * 0.7, 5);
  });

  it("is turned as they are", () => {
    const corners = one(flat, { x: 0, y: 2, z: 0 }, Math.PI / 2);
    expect(wide(corners, "x")).toBeCloseTo(2 * 0.7, 5);
    expect(wide(corners, "z")).toBeCloseTo(2 * 0.6, 5);
    // Somebody who faces +x has the front of the spot there.
    const front = one(flat, { x: 0, y: 2, z: 0 }, Math.PI / 2, { ...FEET, ahead: 0.5 })[0].at;
    expect(front.x).toBeCloseTo(0.5, 5);
    expect(front.z).toBeCloseTo(0, 5);
  });

  it("follows the ground at every one of its corners", () => {
    for (const { at } of one(hill, { x: 3, y: 0.8, z: 2 }, 0.7)) expect(at.y).toBeCloseTo(at.x * 0.4 - at.z * 0.2 + BLOB_SHADOW_LIFT, 5);
  });

  it("ends where a deck ends, and hangs out over nothing", () => {
    // The deck ends a little to the right of the feet.
    const corners = one(deckWhere((x) => x < 0.25), { x: 0, y: 1, z: 0 }, 0.4);
    for (const { at } of corners) {
      expect(at.x).toBeLessThan(0.25 + 0.001);
      expect(at.y).toBeCloseTo(1 + BLOB_SHADOW_LIFT, 5);
    }
    // And right up to it: not much of the spot is missing, either.
    expect(Math.max(...corners.map(({ at }) => at.x))).toBeGreaterThan(0.25 - 0.06);
    expect(Math.min(...corners.map(({ at }) => at.x))).toBeLessThan(-0.6);
    // On a stone smaller than the spot, it ends all round.
    for (const { at } of one(deckWhere((x, z) => Math.hypot(x, z) < 0.3), { x: 0, y: 1, z: 0 })) expect(Math.hypot(at.x, at.z)).toBeLessThan(0.301);
  });

  it("goes on over a step of a hand's height, and under a step up", () => {
    const steps: FloorAt = ({ x }, out) => {
      out.y = x > 0.2 ? 1.3 : x < -0.2 ? 0.9 : 1;
      out.level = true;
      return out;
    };
    const corners = one(steps, { x: 0, y: 1, z: 0 });
    expect(wide(corners, "x")).toBeCloseTo(2 * 0.6, 5);
    for (const { at } of corners) expect(at.y).toBeCloseTo(1 + BLOB_SHADOW_LIFT, 5);
  });

  it("stays on the ground when they jump, smaller the higher they are, and shows more clearly where they come down", () => {
    const [stands, jumps, high] = [2, 3.2, 9].map((y) => one(flat, { x: 0, y, z: 0 }));
    expect(jumps[0].at.y).toBeCloseTo(2 + BLOB_SHADOW_LIFT, 5);
    expect(wide(jumps, "x")).toBeCloseTo(2 * 0.6 * blobSize(1.2), 5);
    expect(wide(high, "x")).toBeCloseTo(2 * 0.6 * blobSize(7), 5);
    expect(stands[0].soft.z).toBeCloseTo(DARK.stands, 5);
    expect(jumps[0].soft.z).toBeCloseTo(DARK.aloft, 5);
    expect(DARK.aloft).toBeGreaterThan(DARK.stands);
    // Not at once, as a hop begins, but as they rise.
    const [low, higher] = [2.1, 2.3].map((y) => one(flat, { x: 0, y, z: 0 })[0].soft.z);
    expect(low).toBeGreaterThan(DARK.stands);
    expect(low).toBeLessThan(DARK.stands + 0.5 * (DARK.aloft - DARK.stands));
    expect(higher).toBeGreaterThan(low);
    expect(higher).toBeLessThan(DARK.aloft);
  });

  it("is gentle where the sun throws a shadow as well, and never darker than the sun's own", () => {
    expect(DARK.stands).toBeGreaterThan(0.3);
    expect(DARK.stands).toBeLessThan(0.65);
    expect(DARK.aloft).toBeLessThan(1);
  });

  it("has the colour of the sun's own shade on its island: what the sky alone lights up of what the sky and the sun do", () => {
    const [white, half] = ["#ffffff", new THREE.Color(0.5, 0.5, 0.5)];
    const light = { sun: white, sunStrength: 1 / SUN_DIRECTION.y, skyBounce: white, groundBounce: "#ff0000", bounceStrength: 1 };
    expect(shadeOn(light).getHex()).toBe(half.getHex());
    // Bluer than what it falls on, under every sun that is warm: snow has blue shadows.
    for (const id of WORLD_IDS) {
      const { r, b } = shadeOn(WORLD_VIEWS[id].look.light).convertLinearToSRGB();
      expect(r, id).toBeGreaterThan(0.4);
      expect(b, id).toBeLessThan(0.93);
      expect(b, id).toBeGreaterThan(r);
    }
  });

  it("takes that share of the light from whatever lies under it, and leaves its colour to it", () => {
    const { material } = new SoftSpots("#224466");
    expect(material.blending).toBe(THREE.MultiplyBlending);
    // Or three says that it cannot.
    expect(material.premultipliedAlpha).toBe(true);
    expect(material.toneMapped).toBe(false);
  });

  it.each([
    ["the old haze alone", false],
    ["the new one as well", true],
  ])("is lost in the haze, and brings none of its colour with it: %s", (_, laid) => {
    const plain = { ...THREE.ShaderChunk };
    layHaze(laid);
    const { material } = new SoftSpots("#224466");
    const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader, uniforms: {} };
    material.onBeforeCompile(shader as never, null as never);
    // The text as the graphics chip gets it, of a scene that has this fog.
    const text = defined(resolved(shader.fragmentShader), laid ? ["USE_FOG", "FOG_EXP2"] : ["USE_FOG"]);
    expect(THREE.ShaderChunk.fog_fragment === plain.fog_fragment).toBe(!laid);
    layHaze(false);

    const left = worksOut(given(text, "seen"), ...(laid ? ["groundHaze", "fogFactor"] : ["fogFactor"]));
    // As much as is left of what is behind both.
    if (laid) expect([[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5], [1, 0], [0, 1]].map(([near, far]) => left(near, far))).toEqual([1, 0.5, 0.5, 0.25, 0, 0]);
    else expect([0, 0.25, 1].map((far) => left(far))).toEqual([1, 0.75, 0]);
    // Whatever it asks for has been worked out before that, in the same place.
    for (const name of laid ? ["groundHaze", "fogFactor"] : ["fogFactor"]) {
      expect(text.indexOf(`float ${name}`), name).toBeGreaterThan(0);
      expect(text.indexOf(`float ${name}`), name).toBeLessThan(text.indexOf("float seen = "));
    }
    // The colour of the haze goes where it came from: the spot has its own again.
    const [kept, back] = [text.indexOf("vec3 shade = gl_FragColor.rgb;"), text.indexOf("gl_FragColor.rgb = shade;")];
    const veiled = [...text.matchAll(/gl_FragColor\.rgb = mix\( gl_FragColor\.rgb, fogColor/g)].map(({ index }) => index);
    expect(veiled.length).toBe(laid ? 2 : 1);
    for (const at of veiled) expect(kept < at && at < back).toBe(true);
    expect(text.indexOf("gl_FragColor.a *= seen;")).toBeGreaterThan(back);
  });

  it("is dark in the middle and fades out evenly all round, as the shadow of a kart always has", () => {
    const { material } = new SoftSpots("#224466");
    const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader, uniforms: {} };
    material.onBeforeCompile(shader as never, null as never);
    const shade = worksOut(given(shader.fragmentShader, "softly"), "vSoft");
    const corners = one(flat, { x: 0, y: 2, z: 0 });
    for (const [u, v] of [[0, 0], [0.3, 0.2], [0.5, 0], [0, 0.6], [0.7, 0.7], [0.9, 0.1], [1, 1]] as const) {
      // Between the corners of one of its eight triangles everything goes evenly: from the middle to the two outer corners there.
      const [side, end, tip] = [corners.find(({ at }) => at.x > 0.5 && Math.abs(at.z) < 0.01)!, corners.find(({ at }) => at.z > 0.5 && Math.abs(at.x) < 0.01)!, corners.find(({ at }) => at.x > 0.5 && at.z > 0.5)!];
      const outer = u > v ? side : end;
      const [far, near] = [Math.min(u, v), Math.abs(u - v)];
      const soft = corners[0].soft.clone().multiplyScalar(1 - far - near).addScaledVector(tip.soft, far).addScaledVector(outer.soft, near);
      expect(shade({ x: soft.x, y: soft.y, z: soft.z }), `${u}, ${v}`).toBeCloseTo(DARK.stands * kartShade(u, v, FEET), 4);
    }
  });

  it("fades out just the same where it is smaller, or ends at an edge", () => {
    const whole = one(flat, { x: 0, y: 2, z: 0 });
    const cut = one(deckWhere((x) => x < 0.3), { x: 0, y: 1, z: 0 });
    const [side, short] = [whole, cut].map((corners) => corners.reduce((far, corner) => (corner.at.x > far.at.x && Math.abs(corner.at.z) < 0.01 ? corner : far)));
    expect(side.soft.x).toBeCloseTo(1, 5);
    // 0.4 of fade from 0.2 out: at 0.3 a quarter of it is gone.
    expect(short.soft.x).toBeCloseTo((short.at.x - 0.2) / 0.4, 4);
  });
});

describe("the soft spots of everybody", () => {
  it("are one draw with room for all, none of which is seen before somebody stands there", () => {
    const spots = new SoftSpots("#224466");
    expect(spots.group.children).toEqual([spots.mesh]);
    expect(spots.mesh.visible).toBe(false);
    spots.begin();
    for (let i = 0; i < 3; i++) spots.lay(flat, { x: i * 3, y: 2, z: 0 }, 0, FEET);
    spots.end();
    expect(drawn(spots).map(([middle]) => middle.at.x)).toEqual([0, 3, 6]);
    spots.begin();
    spots.end();
    expect(spots.mesh.visible).toBe(false);
    spots.dispose();
  });

  it("ask what is under somebody again only once they have moved, turned or grown, and send nothing to be drawn anew before", () => {
    const spots = new SoftSpots("#224466");
    let asked = 0;
    const counted: FloorAt = (at, out) => {
      asked++;
      return hill(at, out);
    };
    const picture = (milo: { x: number; y: number; z: number }, yaw = 0, grown = 1) => {
      asked = 0;
      const sent = spots.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      const version = sent.version;
      spots.begin();
      spots.lay(counted, milo, yaw, FEET, grown);
      spots.lay(counted, { x: 9, y: 4, z: 9 }, 0, FEET);
      spots.end();
      return { asked, sent: sent.version - version };
    };
    expect(picture({ x: 1, y: 2, z: 3 })).toEqual({ asked: 18, sent: 1 });
    expect(picture({ x: 1, y: 2, z: 3 })).toEqual({ asked: 0, sent: 0 });
    // Milo walks, and the friend beside him stands where they stood.
    expect(picture({ x: 1.05, y: 2, z: 3 })).toEqual({ asked: 9, sent: 1 });
    expect(picture({ x: 1.05, y: 2.3, z: 3 })).toEqual({ asked: 9, sent: 1 });
    expect(picture({ x: 1.05, y: 2.3, z: 3 }, 0.3)).toEqual({ asked: 9, sent: 1 });
    expect(picture({ x: 1.05, y: 2.3, z: 3 }, 0.3, 0.5)).toEqual({ asked: 9, sent: 1 });
    expect(wide(drawn(spots)[0], "z")).toBeLessThan(0.6 * wide(drawn(spots)[1], "z"));
    // However slowly he goes, it goes with him.
    for (let i = 1; i <= 200; i++) picture({ x: 1.05 + i * 0.0004, y: 2.3, z: 3 }, 0.3, 0.5);
    expect(drawn(spots)[0][0].at.x).toBeCloseTo(1.13, 2);
  });

  it("hand on only the spots from the first that was laid anew to the last", () => {
    const spots = new SoftSpots("#224466");
    const lists = ["position", "soft"].map((name) => spots.mesh.geometry.getAttribute(name) as THREE.BufferAttribute);
    const chips = lists.map((list) => new OnTheChip(list));
    const sent: number[] = [];
    for (let i = 0; i < 40; i++) {
      spots.begin();
      // Ten of them: the third walks all the time, the sixth now and then, and after the last picture but ten everybody stands.
      for (let who = 0; who < 10; who++) spots.lay(hill, { x: who * 3 + (who === 2 ? Math.min(i, 30) * 0.1 : who === 5 ? Math.floor(Math.min(i, 30) / 10) : 0), y: 4, z: 2 }, 0, FEET);
      spots.end();
      sent.push(chips[0].draw());
      expect(chips[1].draw(), `picture ${i}`).toBe(sent[i]);
      chips.forEach(({ numbers }, k) => expect(numbers.slice(0, 270), `picture ${i}`).toEqual(Array.from(lists[k].array.slice(0, 270))));
    }
    // A spot has nine corners of three numbers each.
    expect([0, 1, 9, 10, 20, 30, 31, 39].map((i) => sent[i] / 27)).toEqual([10, 1, 1, 4, 4, 4, 0, 0]);
  });

  it("look up to the sky, all eight triangles of each", () => {
    const spots = new SoftSpots("#224466");
    spots.begin();
    for (let i = 0; i < 2; i++) spots.lay(flat, { x: i * 3, y: 2, z: 0 }, i, FEET);
    spots.end();
    const { geometry } = spots.mesh;
    const [position, index] = [geometry.getAttribute("position") as THREE.BufferAttribute, geometry.index!];
    let area = 0;
    for (let i = 0; i < geometry.drawRange.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i + k)));
      const across = b.sub(a).cross(c.sub(a));
      expect(across.y).toBeGreaterThan(0);
      area += across.y / 2;
    }
    expect(area).toBeCloseTo(2 * 1.2 * 1.4, 4);
  });

  it("leave out whoever there is no more room for", () => {
    const spots = new SoftSpots("#224466", 4);
    spots.begin();
    for (let i = 0; i < 9; i++) spots.lay(flat, { x: i, y: 2, z: 0 }, 0, FEET);
    spots.end();
    expect(drawn(spots)).toHaveLength(4);
  });

  it("are laid over what is painted on the ground and hide nothing", () => {
    const { mesh, material } = new SoftSpots("#224466");
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.polygonOffset).toBe(true);
    expect(mesh.renderOrder).toBe(2);
    expect(mesh.castShadow).toBe(false);
    // Their own bounds would be those of the first picture.
    expect(mesh.frustumCulled).toBe(false);
    expect(`#${material.color.getHexString()}`).toBe("#224466");
  });

  it("find the ground, the decks and the steps of every island as the old soft shadows do", () => {
    const spots = new SoftSpots("#224466");
    for (const id of ["forest", "moon", "airfield"] as const) {
      const world = getWorld(id);
      const floor: FloorAt = (at, out) => shadowFloor(world, at, out);
      for (const { x, y, z } of world.npcs) {
        spots.begin();
        spots.lay(floor, { x, y, z }, 0, FEET);
        spots.end();
        expect(drawn(spots)[0][0].at.y, `${id} ${x} ${z}`).toBeCloseTo(shadowFloor(world, { x, y, z }).y + BLOB_SHADOW_LIFT, 4);
      }
    }
  });
});
