/** The soft shadows at the party: a small one under everybody, and a big one under every cloud that comes down. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS, passenger } from "@/game/chapter/cast";
import { COMING, PARTY, askForPhoto, newParty, tickParty, type PartyState } from "@/game/chapter/party";
import { FAMILY_PLACES, GUESTS, PARTY_START, PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PHOTO_PLACES } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { angleDelta } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";
import { getBlobGeometry } from "../effects/BlobShadow";
import { chapterView } from "./chapterView";
import { newPerson, type Person } from "./crowdMeshes";
import { BLOB_SHADOW_LIFT } from "../lib/materials";
import { PARTY_LOOK } from "./looks";
import { PartyShadows, eveningShade } from "./partyShadows";
import { PartyShown } from "./partyShown";

const FPS = 30;
const [COMES_FIRST] = COMING;
const everybody = () => true;
const materials = () => ({ blob: new THREE.MeshBasicMaterial(), cloud: new THREE.MeshBasicMaterial() });

/** The party up to a moment, with the photograph asked for at another one. */
function partyAt(seconds: number, asks = Infinity): PartyState {
  const shown = new PartyShown();
  let party = newParty(0, false);
  for (let i = 1; i <= seconds * FPS; i++) {
    if (Math.abs(i / FPS - asks) < 0.5 / FPS) party = askForPhoto(party);
    party = tickParty(party, i / FPS, { milo: PARTY_START, hands: true, hopped: false, ready: () => true }).state;
    shown.go(party, PARTY_START, 1 / FPS, false, true);
  }
  return party;
}

interface Laid {
  x: number;
  y: number;
  z: number;
  wide: number;
  long: number;
  yaw: number;
}
/** Where the copies of a mesh lie, and how wide they are. */
function laid(mesh: THREE.InstancedMesh): Laid[] {
  const [matrix, at, turn, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  return Array.from({ length: mesh.visible ? mesh.count : 0 }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(at, turn, size);
    return { x: at.x, y: at.y, z: at.z, wide: size.x, long: size.z, yaw: new THREE.Euler().setFromQuaternion(turn, "YXZ").y };
  });
}
const people = (shadows: PartyShadows) => laid(shadows.group.children[0] as THREE.InstancedMesh);
const clouds = (shadows: PartyShadows) => laid(shadows.group.children[1] as THREE.InstancedMesh);
const under = (all: readonly Laid[], { x, z }: { x: number; z: number }) => all.find((one) => Math.hypot(one.x - x, one.z - z) < 0.01);
const person = (id: string): Person => chapterView.people.find(({ who }) => who === id)!;

describe("soft shadows at the party", () => {
  it("lie under everybody who can be seen, on whatever is under their feet, about as big as they are", () => {
    for (const [seconds, asks] of [[14, Infinity], [20, 9]] as const) {
      partyAt(seconds, asks);
      const shadows = new PartyShadows(materials());
      shadows.draw(chapterView.people, chapterView.clouds, everybody);
      const all = people(shadows);
      const shown = chapterView.people.filter((one) => !one.hidden);
      expect(all).toHaveLength(shown.length);
      for (const one of shown) {
        const shadow = under(all, one)!;
        expect(shadow, one.who).toBeDefined();
        const floor = PARTY_WORLD.supportHeight(one.x, one.z);
        expect(shadow.y - floor, one.who).toBeGreaterThan(0.02);
        expect(shadow.y - floor, one.who).toBeLessThan(0.09);
        expect(Math.abs(angleDelta(shadow.yaw, one.yaw)), one.who).toBeLessThan(1e-3);
        const { wide, long } = sizeOf(passenger(one.who));
        if (one.y - floor < 0.2) {
          expect(shadow.wide / wide, one.who).toBeGreaterThan(1.05);
          expect(shadow.wide / wide, one.who).toBeLessThan(1.7);
          expect(shadow.long / long, one.who).toBeGreaterThan(1.05);
          expect(shadow.long / long, one.who).toBeLessThan(1.7);
        }
      }
    }
  });

  it("wait for whoever is not ready to be drawn yet: nobody sees a shadow without anybody over it", () => {
    partyAt(3);
    const shadows = new PartyShadows(materials());
    const ready = new Set<WorldId>([COMES_FIRST]);
    shadows.draw(chapterView.people, chapterView.clouds, (world) => ready.has(world));
    const mine = chapterView.people.filter(({ world, hidden }) => world === COMES_FIRST && !hidden);
    expect(people(shadows)).toHaveLength(mine.length);
    for (const one of mine) expect(under(people(shadows), one), one.who).toBeDefined();
    ready.add("airfield");
    shadows.draw(chapterView.people, chapterView.clouds, (world) => ready.has(world));
    expect(people(shadows).length).toBeGreaterThan(mine.length + 4);
    // The clouds are there from the start.
    expect(clouds(shadows).length).toBeGreaterThan(0);
  });

  it("get smaller under whoever is in the air, and stay on the ground", () => {
    const { who } = GUESTS.find((guest) => guest.who.world === COMES_FIRST && !guest.flies)!;
    const { wide } = sizeOf(who);
    const shadows = new PartyShadows(materials());
    // On the way down from the cloud.
    partyAt(PARTY.first + PARTY.over + PARTY.hop * 0.4);
    shadows.draw(chapterView.people, chapterView.clouds, everybody);
    const high = person(who.id);
    expect(high.y).toBeGreaterThan(5);
    const small = under(people(shadows), high)!;
    expect(small.y).toBeLessThan(1.8);
    expect(small.wide / wide).toBeLessThan(0.9);
    partyAt(8);
    shadows.draw(chapterView.people, chapterView.clouds, everybody);
    expect(under(people(shadows), person(who.id))!.wide).toBeGreaterThan(small.wide * 1.4);
  });

  it("get smaller for a hop as well, and go with whoever walks up the great cloud's steps", () => {
    const shadows = new PartyShadows(materials());
    const one = Object.assign(newPerson("rosie", "forest"), { x: 3, z: 9, y: PARTY_WORLD.supportHeight(3, 9), hidden: false });
    const drawn = (over: Partial<Person>): Laid => {
      shadows.draw([Object.assign(one, over)], [], everybody);
      return people(shadows)[0];
    };
    const flat = drawn({ hop: 0 });
    expect(drawn({ hop: 0.5 }).wide).toBeLessThan(flat.wide * 0.95);
    expect(drawn({ hop: 0.5 }).y).toBe(flat.y);
    for (const { x, y, z } of PHOTO_PLACES.filter(({ row }) => row === 2 || row === 7)) expect(drawn({ hop: 0, x, y, z }).y - y).toBeCloseTo(flat.y - PARTY_WORLD.supportHeight(3, 9), 3);
  });

  it("grow under a cloud as it comes down, and are gone when it is back up in the sky", () => {
    const shadows = new PartyShadows(materials());
    const widest = new Map<string, number>();
    const shown = new PartyShown();
    let party = newParty(0, false);
    let before = 0;
    for (let i = 1; i <= 16 * FPS; i++) {
      party = tickParty(party, i / FPS, { milo: PARTY_START, hands: true, hopped: false, ready: () => true }).state;
      shown.go(party, PARTY_START, 1 / FPS, false, true);
      shadows.draw(chapterView.people, chapterView.clouds, everybody);
      const all = clouds(shadows);
      for (const world of GUEST_WORLDS) {
        const cloud = chapterView.clouds.find((one) => one.world === world)!;
        const shadow = under(all, cloud);
        if (!shadow) continue;
        widest.set(world, Math.max(widest.get(world) ?? 0, shadow.wide));
        const over = shadow.y - PARTY_WORLD.supportHeight(cloud.x, cloud.z);
        expect(over, world).toBeLessThan(0.12);
        // Never in the same plane as the small ones of those who are standing there already.
        expect(over, world).toBeGreaterThan(BLOB_SHADOW_LIFT + 0.02);
        if (world === COMES_FIRST) {
          // Without a jump.
          expect(Math.abs(shadow.wide - before)).toBeLessThan(1.6);
          before = shadow.wide;
        }
      }
    }
    expect(widest.size).toBe(GUEST_WORLDS.length);
    for (const [world, wide] of widest) {
      expect(wide, world).toBeGreaterThan(7);
      expect(wide, world).toBeLessThan(14);
    }
    // All of them are up again, and nobody sees a dark spot on the ground without knowing what it is of.
    expect(clouds(shadows)).toHaveLength(0);
    expect(Math.hypot(FAMILY_PLACES[COMES_FIRST].x, FAMILY_PLACES[COMES_FIRST].z)).toBeGreaterThan(10);
  });

  it("are as violet as the evening is, and leave the one that all characters share as it was, for every other island", () => {
    const shared = new THREE.MeshBasicMaterial({ color: "#24503a", map: new THREE.Texture(), transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const mine = eveningShade(shared);
    expect(`#${mine.color.getHexString()}`).toBe(PARTY_LOOK.blobShadow);
    expect(`#${shared.color.getHexString()}`).toBe("#24503a");
    expect(mine).not.toBe(shared);
    for (const like of ["map", "transparent", "opacity", "depthWrite", "polygonOffset", "polygonOffsetFactor"] as const) expect(mine[like], like).toBe(shared[like]);
  });

  it("have room for everybody, take two draws at the most, and give back what is theirs", () => {
    partyAt(1);
    const shadows = new PartyShadows(materials());
    shadows.draw(chapterView.people, chapterView.clouds, everybody);
    expect(shadows.group.children).toHaveLength(2);
    expect((shadows.group.children[0] as THREE.InstancedMesh).instanceMatrix.count).toBeGreaterThanOrEqual(PHOTO_PLACES.length);
    expect((shadows.group.children[1] as THREE.InstancedMesh).instanceMatrix.count).toBeGreaterThanOrEqual(GUEST_WORLDS.length);
    for (const mesh of shadows.group.children as THREE.InstancedMesh[]) {
      // Over all that is painted on the ground and under all lights, wherever the camera looks, and never where it was the last time.
      expect(mesh.renderOrder).toBe(2);
      expect(mesh.frustumCulled).toBe(false);
      const { version } = mesh.instanceMatrix;
      shadows.draw(chapterView.people, chapterView.clouds, everybody);
      expect(mesh.instanceMatrix.version).toBeGreaterThan(version);
      expect(mesh.geometry).not.toBe(getBlobGeometry());
    }
    let gone = 0;
    for (const mesh of shadows.group.children as THREE.InstancedMesh[]) mesh.geometry.addEventListener("dispose", () => gone++);
    shadows.dispose();
    expect(gone).toBe(2);
  });
});
