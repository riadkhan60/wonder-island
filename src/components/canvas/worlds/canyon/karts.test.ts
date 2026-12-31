import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { KART } from "@/game/logic/kart";
import { CUP_FIELD, CUP_WORLDS, familyOf, type RacerId } from "@/game/logic/cupField";
import { MARMOTS } from "@/game/logic/sledRace";
import { GRID } from "@/game/world/canyon/circuit";
import { apart, lightness, seen as weighed, strength } from "@/test/colours";
import { miloBody, skeleton } from "@/test/miloBody";
import { difference, frameAround, picture } from "@/test/pictures";
import { heldPose } from "../../characters/miloRide";
import { CROWD_TOLERANCE, detailFor, sightScale } from "../../lib/detail";
import { FRIENDS as FRIEND_COLOURS, MILO } from "../../lib/palette";
import { simplifierReady } from "../../lib/simplify";
import { MARMOT, RACERS as SLED_COLOURS } from "../peaks/palette";
import {
  KART_BASKETS,
  KART_DETAIL,
  KART_HANDS,
  KART_SEAT,
  KART_TUB,
  KART_WHEELS,
  SMALL_LEVELS,
  buildBaskets,
  buildDriver,
  buildFamily,
  buildKart,
  buildRacerKart,
  buildRider,
  buildWheel,
  familySeats,
  familyShapes,
  familySteps,
  kartLook,
  racerShapes,
  racerSteps,
  seatFriend,
  wheelShapes,
  type Driver,
} from "./karts";
import { GROUND, JACKRABBIT, KART_BASKET, KART_TEAMS, KART_TRIM, KARTS, MEERKAT, TORTOISE } from "./palette";

/** A kart of every kind: Milo's, the canyon's three racers', a marmot's, and a friend's from the first world and from the canyon. */
const DRIVERS: Driver[] = ["milo", "skip", "pepper", "monty", "barley", "olive", "juno"];
/** The canyon's own racers, who sit in their karts in helmets. */
const RACER_IDS = ["skip", "pepper", "monty"] as const;
type CanyonRacer = (typeof RACER_IDS)[number];
/** Every friend of every world that has joined the Cup, and the world they come from. */
const FRIENDS = CUP_WORLDS.flatMap((world) => world.npcs.map((npc) => ({ id: npc.id as RacerId, world: world.id, species: npc.species })));
const WHEELS = ["front", "rear"] as const;

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

/** How far out from the middle of the kart any part of a model reaches, seen from above. */
const farOut = (geometry: THREE.BufferGeometry) => corners(geometry).reduce((most, corner) => Math.max(most, Math.hypot(corner.x, corner.z)), 0);

function same(color: THREE.Color, wanted: string): boolean {
  const other = new THREE.Color(wanted);
  return Math.abs(color.r - other.r) < 1e-4 && Math.abs(color.g - other.g) < 1e-4 && Math.abs(color.b - other.b) < 1e-4;
}

/** The corners of a model painted in any of these colours. */
function painted(geometry: THREE.BufferGeometry, ...wanted: string[]): THREE.Vector3[] {
  const colors = geometry.attributes.color;
  const found: THREE.Vector3[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < colors.count; i++) {
    color.fromBufferAttribute(colors, i);
    if (wanted.some((each) => same(color, each))) found.push(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i));
  }
  return found;
}

const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const raycaster = new THREE.Raycaster();

/** The first thing seen looking from `from` along `direction`, and its colour. */
function seen(geometry: THREE.BufferGeometry, from: THREE.Vector3, direction: THREE.Vector3): { point: THREE.Vector3; color: THREE.Color } | null {
  raycaster.set(from, direction.clone().normalize());
  const hit = raycaster.intersectObject(new THREE.Mesh(geometry, material))[0];
  if (!hit || !hit.face) return null;
  return { point: hit.point, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
}

const fromAbove = (geometry: THREE.BufferGeometry, x: number, z: number) => seen(geometry, new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
const fromFront = (geometry: THREE.BufferGeometry, x: number, y: number) => seen(geometry, new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1));
const fromBehind = (geometry: THREE.BufferGeometry, x: number, y: number) => seen(geometry, new THREE.Vector3(x, y, -10), new THREE.Vector3(0, 0, 1));

/** How many corners there are on each side of the model's middle. */
function sides(found: THREE.Vector3[]): { left: number; right: number } {
  return { left: found.filter((corner) => corner.x < -1e-3).length, right: found.filter((corner) => corner.x > 1e-3).length };
}

const nearest = (point: THREE.Vector3, others: THREE.Vector3[]) => Math.min(...others.map((other) => other.distanceTo(point)));
const middleOf = (found: THREE.Vector3[]) => found.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(found.length);

/** A wheel where it goes on the kart: on one side, at the front or the back, standing on the ground. */
function placed(which: (typeof WHEELS)[number], side: number): THREE.BufferGeometry {
  const { x, z, radius } = KART_WHEELS[which];
  return buildWheel(which).translate(side * x, radius, z);
}

/** Where the hand on one side holds the handlebars. */
const hand = (side: number) => new THREE.Vector3(side * KART_HANDS[0], KART_HANDS[1], KART_HANDS[2]);
/** The same place, measured from the seat under the driver. */
const handFromSeat = (side: number) => new THREE.Vector3(side * KART_HANDS[0], KART_HANDS[1] - KART_SEAT.y, KART_HANDS[2] - KART_SEAT.z);
/** A driver's model moved from their seat to where the seat is in the kart. */
const seated = (geometry: THREE.BufferGeometry) => geometry.clone().translate(0, KART_SEAT.y, KART_SEAT.z);

/** Milo sitting with both paws on the handlebars, measured from the seat under him. */
function miloSitting() {
  const grips = [handFromSeat(-1).toArray(), handFromSeat(1).toArray()] as const;
  return heldPose("sit", grips, { steer: 0, speed: 0, time: 0, cheer: 0 });
}

describe("the karts", () => {
  it("keeps every kart inside the reach of its bumpers, its body riding clear of the ground", () => {
    for (const driver of DRIVERS) {
      const kart = buildKart(driver);
      expect(farOut(kart), driver).toBeLessThanOrEqual(KART.radius + 1e-3);
      expect(bounds(kart).min.y, driver).toBeGreaterThan(0.05);
    }
    for (const which of WHEELS) {
      for (const side of [-1, 1]) {
        const wheel = placed(which, side);
        expect(farOut(wheel), `${which} ${side}`).toBeLessThanOrEqual(KART.radius + 1e-3);
        expect(Math.abs(bounds(wheel).min.y), `${which} ${side}`).toBeLessThan(0.005);
      }
    }
  });

  it("leaves room round the front wheels for them to steer, and keeps the body out of the back ones", () => {
    const kart = buildKart("milo");
    const front = KART_WHEELS.front;
    const sweep = Math.hypot(front.width / 2, front.radius);
    const rear = KART_WHEELS.rear;
    for (const corner of corners(kart)) {
      for (const side of [-1, 1]) {
        if (corner.y < front.radius * 2 + 0.01) expect(Math.hypot(corner.x - side * front.x, corner.z - front.z), `front ${side}`).toBeGreaterThan(sweep + 0.01);
        const across = Math.abs(corner.x - side * rear.x) < rear.width / 2 + 0.01;
        if (across) expect(Math.hypot(corner.y - rear.radius, corner.z - rear.z), `rear ${side}`).toBeGreaterThan(rear.radius + 0.01);
      }
    }
  });

  it("rolls each kart on four dark tyres, the back ones bigger, each with a cream hub and a bar across it that shows it turning", () => {
    expect(KART_WHEELS.rear.radius).toBeGreaterThan(KART_WHEELS.front.radius + 0.02);
    expect(KART_WHEELS.rear.width).toBeGreaterThan(KART_WHEELS.front.width);
    for (const which of WHEELS) {
      const wheel = buildWheel(which);
      const { radius, width } = KART_WHEELS[which];
      const box = bounds(wheel);
      expect(box.max.y, which).toBeCloseTo(radius, 2);
      expect(box.min.y, which).toBeCloseTo(-radius, 2);
      expect(box.max.x - box.min.x, which).toBeLessThan(width + 0.04);
      for (const side of [-1, 1]) {
        const from = (y: number, z: number) => seen(wheel, new THREE.Vector3(side * 3, y, z), new THREE.Vector3(-side, 0, 0))!;
        expect(same(from(radius * 0.85, 0).color, KART_TRIM.tyre), `${which} ${side} tyre`).toBe(true);
        expect(same(from(radius * 0.4, 0).color, KART_TRIM.cream), `${which} ${side} hub`).toBe(true);
        // The bar goes one way across the hub and not the other, so a turning wheel is seen to turn.
        expect(same(from(0, radius * 0.4).color, KART_TRIM.metal), `${which} ${side} bar`).toBe(true);
      }
      expect(same(fromFront(wheel, 0, 0)!.color, KART_TRIM.tyre), which).toBe(true);
    }
  });

  it("paints each kart in its driver's colour, more than any other, seen from above and from behind", () => {
    for (const driver of DRIVERS) {
      const kart = buildKart(driver);
      const { color, dark } = kartLook(driver);
      for (const [name, look] of [
        ["above", new THREE.Vector3(0, -1, 0)],
        ["behind", new THREE.Vector3(0, -0.45, 1)],
      ] as const) {
        const counts = new Map<string, number>();
        for (let x = -0.6; x <= 0.601; x += 0.05) {
          for (let along = -0.9; along <= 0.901; along += 0.05) {
            // Rays start far off, above the kart or behind it and up, across a grid square to the way they look.
            const from = name === "above" ? new THREE.Vector3(x, 10, along) : new THREE.Vector3(x, along + 4.5, -10);
            const hit = seen(kart, from, look);
            if (!hit) continue;
            const key = same(hit.color, color) || same(hit.color, dark) ? "own" : `#${hit.color.getHexString()}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
        const own = counts.get("own") ?? 0;
        for (const [key, count] of counts) if (key !== "own") expect(own, `${driver} from ${name}: ${key}`).toBeGreaterThan(count);
      }
      // The back of the seat, which the camera sees most of as it follows a kart, is in the driver's colour.
      for (const x of [-0.18, 0, 0.18]) {
        for (const y of [0.45, 0.6]) {
          const hit = fromBehind(kart, x, y)!;
          expect(same(hit.color, color) || same(hit.color, dark), `${driver} the seat's back at ${x} ${y}`).toBe(true);
        }
      }
    }
  });

  it("sets a seat at the height the driver sits, with a back to lean on", () => {
    for (const driver of DRIVERS) {
      const kart = buildKart(driver);
      const seat = fromAbove(kart, 0, KART_SEAT.z)!;
      expect(same(seat.color, KART_TRIM.seat), driver).toBe(true);
      expect(Math.abs(seat.point.y - KART_SEAT.y), driver).toBeLessThan(0.006);
      // Looking back from where the driver sits, the back of the seat is just behind them.
      const back = seen(kart, new THREE.Vector3(0, KART_SEAT.y + 0.25, KART_SEAT.z), new THREE.Vector3(0, 0, -1))!;
      expect(same(back.color, KART_TRIM.seat), driver).toBe(true);
      expect(back.point.z, driver).toBeLessThan(KART_SEAT.z - 0.35);
      expect(back.point.z, driver).toBeGreaterThan(KART_SEAT.z - 0.45);
    }
  });

  it("steers each kart with handlebars, a rubber grip at each end where the driver holds it, curving forward in the middle", () => {
    for (const driver of DRIVERS) {
      const kart = buildKart(driver);
      const grips = painted(kart, KART_TRIM.tyre);
      expect(sides(grips).left, driver).toBeGreaterThan(8);
      expect(sides(grips).left, driver).toBe(sides(grips).right);
      for (const side of [-1, 1]) {
        const own = grips.filter((corner) => corner.x * side > 0);
        expect(nearest(hand(side), own), `${driver} ${side}`).toBeLessThan(0.05);
        for (const corner of own) expect(corner.distanceTo(hand(side)), `${driver} ${side}`).toBeLessThan(0.13);
        // Each grip is centred on the hand: along the grip, it reaches as far one side of the hand as the other.
        const far = own.reduce((a, b) => (b.distanceTo(hand(side)) > a.distanceTo(hand(side)) ? b : a));
        const axis = far.clone().sub(hand(side)).normalize();
        const reach = own.map((corner) => corner.clone().sub(hand(side)).dot(axis));
        expect(Math.abs(Math.max(...reach) + Math.min(...reach)), `${driver} ${side}`).toBeLessThan(0.005);
      }
      // The bar's middle is well in front of the hands, out of the way of the driver's tummy.
      const bar = painted(kart, KART_TRIM.metal).filter((corner) => Math.abs(corner.x) < 0.04 && Math.abs(corner.y - KART_HANDS[1]) < 0.08);
      expect(bar.length, driver).toBeGreaterThan(0);
      for (const corner of bar) expect(corner.z, driver).toBeGreaterThan(KART_HANDS[2] + 0.07);
    }
  });

  it("fits Milo: his paws reach the grips, his feet rest on the floor, and the handlebars stay in front of him", () => {
    const pose = miloSitting();
    const bones = skeleton(pose);
    for (const [i, side] of [
      [0, -1],
      [1, 1],
    ]) {
      expect(bones.paw(i).distanceTo(handFromSeat(side)), `paw ${i}`).toBeLessThan(0.035);
    }
    const kart = buildKart("milo");
    for (const i of [0, 1]) {
      const sole = bones.sole(i).add(new THREE.Vector3(0, KART_SEAT.y, KART_SEAT.z));
      const floor = fromAbove(kart, sole.x, sole.z)!;
      expect(floor.point.y, `foot ${i}`).toBeLessThan(sole.y + 0.01);
      expect(floor.point.y, `foot ${i}`).toBeGreaterThan(sole.y - 0.04);
    }
    // Nothing of him (but his arms, which reach the grips) is at or in front of the bar and its column, where they are.
    const milo = miloBody(pose).flatMap(({ points }) => points.map((point) => point.clone().add(new THREE.Vector3(0, KART_SEAT.y, KART_SEAT.z))));
    const steering = painted(kart, KART_TRIM.metal).filter((corner) => corner.z > KART_SEAT.z && corner.y > KART_SEAT.y);
    expect(steering.length).toBeGreaterThan(20);
    for (const corner of steering) {
      const there = milo.filter((point) => Math.abs(point.x - corner.x) < 0.05 && Math.abs(point.y - corner.y) < 0.05);
      for (const point of there) expect(point.z, `${corner.toArray().map((n) => n.toFixed(2))}`).toBeLessThan(corner.z - 0.03);
    }
  });

  it("seats Milo where the driving rules say the middle of his body is", () => {
    const body = miloBody(miloSitting())[0].points.map((point) => point.y);
    const middle = KART_SEAT.y + (Math.min(...body) + Math.max(...body)) / 2;
    expect(Math.abs(middle - KART.seat)).toBeLessThan(0.06);
  });

  it("flies a pennant in the driver's colour on a tall whip, up above even Milo's ears", () => {
    const ears = Math.max(...miloBody(miloSitting()).flatMap(({ points }) => points.map((point) => point.y))) + KART_SEAT.y;
    for (const driver of DRIVERS) {
      const kart = buildKart(driver);
      const flag = painted(kart, kartLook(driver).color).filter((corner) => corner.y > 1.4);
      expect(flag.length, driver).toBeGreaterThanOrEqual(3);
      expect(Math.max(...flag.map((corner) => corner.y)), driver).toBeGreaterThan(ears + 0.05);
      // The whip runs all the way up from the kart to the pennant: looking at it from the side, it is there at every height.
      const pole = painted(kart, KART_TRIM.cream).filter((corner) => corner.y > 1.4);
      expect(pole.length, driver).toBeGreaterThan(0);
      const { x, z } = middleOf(pole);
      for (let y = 0.7; y < Math.min(...flag.map((corner) => corner.y)); y += 0.1) {
        const hit = seen(kart, new THREE.Vector3(x - 3, y, z), new THREE.Vector3(1, 0, 0));
        expect(hit && same(hit.color, KART_TRIM.cream), `${driver} at ${y.toFixed(1)}`).toBe(true);
      }
    }
  });

  it("paints the karts of each world's friends in their world's own colour, every world's unlike the others' and all of them unlike Milo's red", () => {
    for (const { id, world } of FRIENDS) expect(kartLook(id), id).toEqual(KART_TEAMS[world]);
    const teams = Object.entries(KART_TEAMS);
    expect(teams.map(([world]) => world).sort()).toEqual(CUP_WORLDS.map((world) => world.id).sort());
    for (const [world, { color, dark }] of teams) {
      // The trim is a shade darker, as it is on every kart.
      expect(lightness(dark), world).toBeLessThan(lightness(color) - 0.04);
      expect(apart(dark, color), world).toBeLessThan(0.15);
      for (const [other, look] of teams) if (other !== world) expect(apart(color, look.color), `${world} and ${other}`).toBeGreaterThan(0.09);
    }
    // Milo's is the one red kart, so that a child can always find their own: what comes near his red is not half as strong.
    const hue = (colour: string) => Math.atan2(weighed(colour)[2], weighed(colour)[1]);
    for (const id of CUP_FIELD) {
      const { color } = kartLook(id);
      expect(apart(color, KARTS.milo.color), id).toBeGreaterThan(0.14);
      if (Math.abs(hue(color) - hue(KARTS.milo.color)) < 0.4) expect(strength(color), id).toBeLessThan(strength(KARTS.milo.color) / 2);
    }
    // The canyon's racers and the marmots race in the colours they are known by.
    for (const id of RACER_IDS) expect(kartLook(id), id).toEqual(KARTS[id]);
    for (const { id } of MARMOTS) expect(kartLook(id), id).toEqual(SLED_COLOURS[id]);
  });

  it("makes every kart alike but for its colours", () => {
    const [milo, ...others] = DRIVERS.map((driver) => corners(buildKart(driver)));
    for (const other of others) {
      expect(other.length).toBe(milo.length);
      expect(other.every((corner, i) => corner.distanceTo(milo[i]) < 1e-6)).toBe(true);
    }
  });

  it("draws a kart in under 1,500 triangles, and a wheel in under 170", () => {
    for (const driver of DRIVERS) expect(triangles(buildKart(driver)), driver).toBeLessThan(1500);
    for (const which of WHEELS) expect(triangles(buildWheel(which)), which).toBeLessThan(170);
  });
});

/** The colours of each of the canyon's racers: their fur, skin or shell, and their nose. */
const COATS: Record<CanyonRacer, { coat: string[]; nose: string; paw: string }> = {
  skip: { coat: [JACKRABBIT.fur, JACKRABBIT.shade, JACKRABBIT.belly], nose: JACKRABBIT.nose, paw: JACKRABBIT.belly },
  pepper: { coat: [MEERKAT.fur, MEERKAT.shade, MEERKAT.belly], nose: MEERKAT.nose, paw: MEERKAT.patch },
  monty: { coat: [TORTOISE.skin, TORTOISE.shade, TORTOISE.belly, TORTOISE.shell, TORTOISE.shellDark], nose: TORTOISE.nose, paw: TORTOISE.skin },
};

describe("the canyon's racers", () => {
  it("sits each racer on their seat, facing forward, nose first, all of them inside the kart's reach", () => {
    for (const id of RACER_IDS) {
      const racer = buildDriver(id);
      const box = bounds(racer);
      expect(box.min.y, id).toBeGreaterThan(-0.02);
      expect(box.min.y, id).toBeLessThan(0.02);
      // What it sits on is its own body, at the seat: its coat, shaded a little darker underneath.
      const bottom = seen(racer, new THREE.Vector3(0, -5, 0), new THREE.Vector3(0, 1, 0))!;
      expect(Math.abs(bottom.point.y), id).toBeLessThan(0.03);
      expect(Math.min(...COATS[id].coat.map((coat) => apart(bottom.color, coat))), id).toBeLessThan(0.06);
      const eyes = painted(racer, MILO.eye);
      expect(sides(eyes).left, id).toBeGreaterThan(10);
      expect(sides(eyes).left, id).toBe(sides(eyes).right);
      const nose = painted(racer, COATS[id].nose);
      expect(Math.max(...nose.map((corner) => corner.z)), id).toBeGreaterThan(Math.max(...eyes.map((corner) => corner.z)));
      expect(farOut(buildRacerKart(id)), id).toBeLessThanOrEqual(KART.radius + 1e-3);
    }
  });

  it("keeps each racer in front of the back of their seat, not through it", () => {
    for (const id of RACER_IDS) {
      const kart = buildKart(id);
      const back = seen(kart, new THREE.Vector3(0, KART_SEAT.y + 0.25, KART_SEAT.z), new THREE.Vector3(0, 0, -1))!.point.z;
      const top = Math.max(...painted(kart, KART_TRIM.seat).map((corner) => corner.y));
      for (const corner of corners(seated(buildDriver(id)))) {
        if (Math.abs(corner.x) < 0.24 && corner.y > KART_SEAT.y + 0.05 && corner.y < top - 0.05) expect(corner.z, id).toBeGreaterThan(back - 0.01);
      }
    }
  });

  it("puts each racer's hands on the grips of their handlebars", () => {
    for (const id of RACER_IDS) {
      const racer = buildDriver(id);
      const paws = painted(racer, COATS[id].paw).filter((corner) => corner.y > 0.15 && corner.z > 0.15);
      for (const side of [-1, 1]) {
        // Each paw is wrapped round its grip: the grip runs through the middle of it.
        const paw = paws.filter((corner) => corner.x * side > 0 && corner.distanceTo(handFromSeat(side)) < 0.1);
        expect(paw.length, `${id} ${side}`).toBeGreaterThan(10);
        expect(middleOf(paw).distanceTo(handFromSeat(side)), `${id} ${side}`).toBeLessThan(0.025);
      }
    }
  });

  it("reaches each racer's own arm to each grip: the left one to the left, the right one to the right", () => {
    for (const id of RACER_IDS) {
      const racer = buildDriver(id);
      for (const side of [-1, 1]) {
        // Looked at from outside, the forearm is there behind the hand, on its own side of the body.
        const wrist = handFromSeat(side).add(new THREE.Vector3(0, 0.055, -0.12));
        const hit = seen(racer, wrist.clone().setX(side * 5), new THREE.Vector3(-side, 0, 0));
        expect((hit?.point.x ?? 0) * side, `${id} ${side}`).toBeGreaterThan(0.2);
      }
    }
  });

  it("gives each racer a helmet in their kart's colour, on top of their head above their eyes, with a cream stripe over the top", () => {
    for (const id of RACER_IDS) {
      const racer = buildDriver(id);
      const eyeTop = Math.max(...painted(racer, MILO.eye).map((corner) => corner.y));
      const helmet = painted(racer, KARTS[id].color, KARTS[id].dark);
      expect(helmet.length, id).toBeGreaterThan(60);
      for (const corner of helmet) expect(corner.y, id).toBeGreaterThan(eyeTop);
      const stripe = painted(racer, KART_TRIM.cream);
      expect(stripe.length, id).toBeGreaterThan(10);
      for (const corner of stripe) expect(corner.y, id).toBeGreaterThan(eyeTop);
      // Seen from above, the stripe runs over the middle of the helmet, front to back.
      const { z } = middleOf(helmet);
      for (const along of [-0.06, 0, 0.06]) expect(same(fromAbove(racer, 0, z + along)!.color, KART_TRIM.cream), `${id} ${along}`).toBe(true);
    }
  });

  it("stands Skip's long ears up through his helmet, pink inside and black at the tips", () => {
    const skip = buildDriver("skip");
    const helmetTop = Math.max(...painted(skip, KARTS.skip.color, KARTS.skip.dark).map((corner) => corner.y));
    const tips = painted(skip, JACKRABBIT.earTip);
    expect(sides(tips).left).toBeGreaterThan(4);
    expect(sides(tips).left).toBe(sides(tips).right);
    // The very top of him is the tip of an ear, far above his helmet.
    const top = corners(skip).reduce((high, corner) => (corner.y > high.y ? corner : high));
    expect(tips.some((corner) => corner.equals(top))).toBe(true);
    expect(top.y).toBeGreaterThan(helmetTop + 0.38);
    const pink = painted(skip, JACKRABBIT.earInside);
    for (const side of [-1, 1]) {
      const own = pink.filter((corner) => corner.x * side > 0);
      expect(own.length, `${side}`).toBeGreaterThan(4);
      expect(Math.max(...own.map((corner) => corner.y)), `${side}`).toBeGreaterThan(helmetTop + 0.1);
      const { x, y } = middleOf(own);
      expect(same(fromFront(skip, x, y)!.color, JACKRABBIT.earInside), `${side}`).toBe(true);
      // From behind, each ear's black tip shows above the helmet.
      const tip = middleOf(tips.filter((corner) => corner.x * side > 0));
      expect(same(fromBehind(skip, tip.x, tip.y)!.color, JACKRABBIT.earTip), `${side}`).toBe(true);
      // And walking up the middle of the ear from the helmet to the tip, the back of it is furry all the way, with no gap and no pink showing.
      const middle = middleOf(own);
      for (let y = helmetTop + 0.02; y < tip.y; y += 0.02) {
        const x = middle.x + ((tip.x - middle.x) * (y - middle.y)) / (tip.y - middle.y);
        const hit = fromBehind(skip, x, y);
        expect(hit !== null && (same(hit.color, JACKRABBIT.fur) || same(hit.color, JACKRABBIT.earTip)), `${side} at ${y.toFixed(2)}`).toBe(true);
      }
    }
  });

  it("holds each racer's head up on a neck, with no daylight between it and the body, from any side", () => {
    for (const id of RACER_IDS) {
      const racer = buildDriver(id);
      const chin = middleOf(painted(racer, MILO.eye)).y - 0.05;
      for (let turn = 0; turn < 8; turn++) {
        const way = new THREE.Vector3(Math.sin((turn * Math.PI) / 4), 0, Math.cos((turn * Math.PI) / 4));
        for (let y = 0.3; y < chin; y += 0.01) {
          // The neck of each leans a little forward from the body to the head.
          const middle = new THREE.Vector3(0, y, id === "monty" ? Math.max(-0.02, Math.min(0.1, (y - 0.5) * 0.55)) : 0);
          expect(seen(racer, middle.clone().addScaledVector(way, 5), way.clone().negate()), `${id} at ${y.toFixed(2)}, ${turn}`).not.toBeNull();
        }
      }
    }
  });

  it("gives Skip and Pepper a pale tummy with a clear edge, seen from in front between their arms", () => {
    for (const [id, colour, half] of [["skip", JACKRABBIT.belly, 0.1], ["pepper", MEERKAT.belly, 0.07]] as const) {
      const racer = buildDriver(id);
      const index = racer.index!;
      const own = (i: number) => same(new THREE.Color().fromBufferAttribute(racer.attributes.color, index.getX(i)), colour);
      for (let i = 0; i < index.count; i += 3) expect(new Set([own(i), own(i + 1), own(i + 2)]).size, `${id}, face ${i / 3}`).toBe(1);
      for (const [x, y] of [[0, 0.2], [0, 0.32], [0, 0.45], [-half, 0.3], [half, 0.3]]) expect(same(fromFront(racer, x, y)!.color, colour), `${id} at ${x}, ${y}`).toBe(true);
    }
  });

  it("rings Pepper's eyes with dark patches, and stands her thin tail up beside her seat, dark at its tip, where it shows from behind", () => {
    const pepper = buildDriver("pepper");
    const eyes = painted(pepper, MILO.eye);
    for (const side of [-1, 1]) {
      const eye = middleOf(eyes.filter((corner) => corner.x * side > 0));
      const size = Math.max(...eyes.filter((corner) => corner.x * side > 0).map((corner) => Math.abs(corner.x - eye.x)));
      for (const [dx, dy] of [
        [side * (size + 0.015), 0],
        [-side * (size + 0.012), -0.01],
        [0, -(size + 0.015)],
      ]) {
        expect(same(fromFront(pepper, eye.x + dx, eye.y + dy)!.color, MEERKAT.patch), `${side} ${dx.toFixed(2)} ${dy.toFixed(2)}`).toBe(true);
      }
    }
    const inKart = buildRacerKart("pepper");
    const seatTop = Math.max(...painted(buildKart("pepper"), KART_TRIM.seat).map((corner) => corner.y));
    const tip = painted(inKart, MEERKAT.patch).filter((corner) => corner.z < KART_SEAT.z - 0.15);
    expect(tip.length).toBeGreaterThan(4);
    expect(Math.max(...tip.map((corner) => corner.y))).toBeGreaterThan(seatTop + 0.08);
    const { x, y } = middleOf(tip);
    expect(same(fromBehind(inKart, x, y)!.color, MEERKAT.patch)).toBe(true);
  });

  it("carries Monty's shell on his back, its dark plates showing from behind over his seat, with his head out in front on a neck", () => {
    const monty = buildDriver("monty");
    const shell = painted(monty, TORTOISE.shell, TORTOISE.shellDark);
    const eyes = painted(monty, MILO.eye);
    // His head is out in front of all the rest of him: his shell, and his pale front.
    const body = painted(monty, TORTOISE.shell, TORTOISE.shellDark, TORTOISE.belly);
    expect(Math.max(...eyes.map((corner) => corner.z))).toBeGreaterThan(Math.max(...body.map((corner) => corner.z)) + 0.05);
    expect(Math.min(...shell.map((corner) => corner.z))).toBeLessThan(-0.2);
    const inKart = buildRacerKart("monty");
    const seatTop = Math.max(...painted(buildKart("monty"), KART_TRIM.seat).map((corner) => corner.y));
    let plates = 0;
    let looked = 0;
    // Across the middle of his back, clear of the whip that stands up behind his seat.
    for (let x = -0.12; x <= 0.121; x += 0.03) {
      for (let y = seatTop + 0.03; y < seatTop + 0.2; y += 0.03) {
        const hit = fromBehind(inKart, x, y);
        if (!hit) continue;
        looked++;
        expect(same(hit.color, TORTOISE.shell) || same(hit.color, TORTOISE.shellDark), `${x.toFixed(2)} ${y.toFixed(2)}`).toBe(true);
        if (same(hit.color, TORTOISE.shellDark)) plates++;
      }
    }
    expect(looked).toBeGreaterThan(20);
    expect(plates / looked).toBeGreaterThan(0.15);
    expect(plates / looked).toBeLessThan(0.75);
  });

  it("draws each racer in their kart in under 3,600 triangles", () => {
    for (const id of RACER_IDS) expect(triangles(buildRacerKart(id)), id).toBeLessThan(3600);
  });
});

describe("the whole field of the Canyon Cup", () => {
  it("seats every racer in a kart of their own, facing forward, both eyes up over the front of its tub where a child sees them", () => {
    expect(new Set(CUP_FIELD).size).toBe(CUP_FIELD.length);
    for (const id of CUP_FIELD) {
      const driver = seated(buildDriver(id));
      const eyes = painted(driver, MILO.eye);
      expect(sides(eyes).left, id).toBeGreaterThan(5);
      expect(sides(eyes).right, id).toBeGreaterThan(5);
      expect(middleOf(eyes).z, id).toBeGreaterThan(middleOf(corners(driver)).z);
      // The highest of the dark on each side is an eye (lower down, a smile may be drawn in the same dark).
      for (const side of [-1, 1]) expect(Math.max(...eyes.filter((corner) => corner.x * side > 0).map((corner) => corner.y)), `${id} ${side}`).toBeGreaterThan(KART_TUB.top + 0.3);
    }
  });

  it("keeps every racer inside the reach of their kart's bumpers, with room to spare, and none of them reaching down through the floor of its tub", () => {
    for (const id of CUP_FIELD) {
      const driver = seated(buildDriver(id));
      expect(farOut(driver), id).toBeLessThanOrEqual(KART.radius - 0.03);
      // A friend sits down in the kart, legs and all inside it: what is cut off is hidden a little way down inside the tub.
      expect(bounds(driver).min.y, id).toBeGreaterThan(KART_TUB.top - 0.06);
    }
  });

  it("makes every friend about as big in their kart as the canyon's racers are in theirs, none of them wider than it or towering over it", () => {
    const tall = (id: RacerId) => bounds(seated(buildDriver(id))).max.y - KART_TUB.top;
    const racers = RACER_IDS.map(tall);
    for (const { id } of FRIENDS) {
      const box = bounds(seated(buildDriver(id)));
      expect(box.max.y - KART_TUB.top, id).toBeGreaterThan(0.45);
      expect(box.max.y - KART_TUB.top, id).toBeLessThan(Math.max(...racers) + 0.4);
      expect(Math.max(-box.min.x, box.max.x), id).toBeLessThan(0.52);
    }
    // Most of them are more or less as tall as the canyon's racers.
    const near = FRIENDS.filter(({ id }) => Math.abs(tall(id) - Math.min(...racers)) < 0.45);
    expect(near.length).toBeGreaterThan(FRIENDS.length * 0.75);
  });

  it("reaches each friend's arms forward to the handlebars, unless they hang from shoulders down inside the kart", () => {
    let reaching = 0;
    for (const { id, species } of FRIENDS) {
      const { arms } = seatFriend(species);
      expect(arms.length, id).toBeLessThanOrEqual(2);
      if (arms.length === 0) continue;
      reaching++;
      for (const { shoulder, hand } of arms) {
        expect(shoulder.y + KART_SEAT.y, id).toBeGreaterThan(KART_TUB.top);
        expect(hand.z, id).toBeGreaterThan(shoulder.z + 0.05);
        // Pointing at the grips: the paw comes forward and to the height of the grips as far as the arm is long.
        const grip = handFromSeat(Math.sign(shoulder.x));
        const toGrip = grip.clone().sub(shoulder).setX(0);
        const along = hand.clone().sub(shoulder).setX(0);
        expect(along.clone().normalize().dot(toGrip.clone().normalize()), id).toBeGreaterThan(0.95);
        // And no further: a long front leg is drawn up, so its hoof comes to rest on the handlebars, not in the air in front of its owner's nose.
        expect(along.length(), id).toBeLessThan(toGrip.length() + 0.09);
      }
    }
    expect(reaching).toBeGreaterThan(FRIENDS.length * 0.8);
  });

  it("half closes Percy's fan while he drives, so that he sits as big at the wheel as the others, with his feathers up behind his head", () => {
    // With his fan spread there would only be room for him at half the size of the rest.
    const others = FRIENDS.filter(({ species }) => species !== "peacock").map(({ species }) => seatFriend(species).scale);
    others.sort((a, b) => a - b);
    expect(seatFriend("peacock").scale).toBeGreaterThanOrEqual(others[Math.floor(others.length / 2)] - 1e-9);
    const percy = seated(buildDriver("percy"));
    const { fan, fanShade, body } = FRIEND_COLOURS.peacock;
    const top = (colour: string) => Math.max(...painted(percy, colour).map((corner) => corner.y));
    expect(top(fan)).toBeGreaterThan(top(body));
    expect(Math.max(...[fan, fanShade].flatMap((colour) => painted(percy, colour).map((corner) => Math.abs(corner.x))))).toBeLessThan(0.52);
  });

  it("puts each marmot's paws on the grips of their handlebars, as on the rope of their sled", () => {
    for (const { id } of MARMOTS) {
      const marmot = buildDriver(id);
      for (const side of [-1, 1]) {
        const paw = painted(marmot, MARMOT.paw).filter((corner) => corner.x * side > 0 && corner.distanceTo(handFromSeat(side)) < 0.1);
        expect(paw.length, `${id} ${side}`).toBeGreaterThan(10);
        expect(middleOf(paw).distanceTo(handFromSeat(side)), `${id} ${side}`).toBeLessThan(0.025);
      }
    }
  });

  it("draws each racer in their kart in under 6,500 triangles", () => {
    for (const id of CUP_FIELD) expect(triangles(buildRacerKart(id)), id).toBeLessThan(6500);
  });
});

/** Every grown-up who has little ones: the kind of little ones they are and how many. */
const FAMILIES = CUP_WORLDS.map((world) => ({ host: world.mission.host as RacerId, kind: world.mission.kind, count: world.mission.littleOnes.length }));
type Family = (typeof FAMILIES)[number];

const riderModels = new Map<string, THREE.BufferGeometry>();
/** A family's little ones, each in its own seat in their grown-up's kart. */
function riders({ kind, count }: Family): THREE.BufferGeometry[] {
  if (!riderModels.has(kind)) riderModels.set(kind, buildRider(kind));
  return familySeats(count).map((seat) => riderModels.get(kind)!.clone().translate(...seat));
}

const boxOf = (points: THREE.Vector3[]) => new THREE.Box3().setFromPoints(points);
/** What shows of a little one: what of it is up over the rim of its basket. */
const showing = (rider: THREE.BufferGeometry) => corners(rider).filter((corner) => corner.y > KART_BASKETS.rim);

/** The baskets a family rides in: one on each side of the kart and one on its nose, told apart by how far out to the side they are. */
function basketsOf({ kind, count }: Family) {
  const all = corners(buildBaskets(kind, count));
  return { left: boxOf(all.filter((corner) => corner.x < -0.3)), right: boxOf(all.filter((corner) => corner.x > 0.3)), nose: boxOf(all.filter((corner) => Math.abs(corner.x) <= 0.3)) };
}

describe("the little ones riding in their grown-up's kart", () => {
  it("gives every little one of a family a seat of its own, two by two along the sides of the kart and any odd one out on its nose", () => {
    expect(new Set(FAMILIES.map(({ count }) => count))).toEqual(new Set([3, 5]));
    for (const count of [1, 2, 3, 4, 5]) {
      const seats = familySeats(count).map((seat) => new THREE.Vector3(...seat));
      expect(seats.length, `${count}`).toBe(count);
      seats.forEach((seat, i) => {
        expect(seat.y, `${count} ${i}`).toBeCloseTo(KART_BASKETS.rim, 6);
        for (const other of seats.slice(i + 1)) expect(seat.distanceTo(other), `${count} ${i}`).toBeGreaterThan(0.2);
      });
      const middle = seats.filter((seat) => Math.abs(seat.x) < 1e-6);
      expect(middle.length, `${count}`).toBe(count % 2);
      // On the nose, out in front of the front wheels' axle.
      for (const seat of middle) expect(seat.z, `${count}`).toBeGreaterThan(KART_WHEELS.front.z);
      // The rest are out along the sides, beyond the wheels, each with a twin on the other side.
      for (const seat of seats.filter((seat) => Math.abs(seat.x) >= 1e-6)) {
        expect(Math.abs(seat.x), `${count}`).toBeGreaterThan(KART_WHEELS.rear.x + KART_WHEELS.rear.width / 2);
        expect(seats.some((other) => other.distanceTo(new THREE.Vector3(-seat.x, seat.y, seat.z)) < 1e-6), `${count}`).toBe(true);
      }
    }
  });

  it("keeps every little one clear of their grown-up, of each other and of the kart itself, and inside the reach of its bumpers", () => {
    for (const family of FAMILIES) {
      const driver = corners(seated(buildDriver(family.host)));
      const kart = corners(buildKart(family.host));
      for (const rider of riders(family)) expect(farOut(rider), family.host).toBeLessThanOrEqual(KART.radius - 0.03);
      const shown = riders(family).map((rider) => boxOf(showing(rider)));
      shown.forEach((box, i) => {
        const name = `${family.host} ${i}`;
        expect(driver.filter((corner) => box.clone().expandByScalar(0.02).containsPoint(corner)).length, name).toBe(0);
        expect(kart.filter((corner) => box.clone().expandByScalar(0.01).containsPoint(corner)).length, name).toBe(0);
        for (const other of shown.slice(i + 1)) expect(box.intersectsBox(other), name).toBe(false);
      });
    }
  });

  it("sits each little one down in a basket, what is below its rim inside the basket, facing forward with both eyes up over the rim", () => {
    for (const family of FAMILIES) {
      const { left, right, nose } = basketsOf(family);
      riders(family).forEach((rider, i) => {
        const name = `${family.host} ${i}`;
        const all = corners(rider);
        const middle = middleOf(all);
        const basket = middle.x < -0.3 ? left : middle.x > 0.3 ? right : nose;
        expect(basket.isEmpty(), name).toBe(false);
        expect(basket.max.y, name).toBeGreaterThanOrEqual(KART_BASKETS.rim - 1e-6);
        expect(basket.max.y, name).toBeLessThan(KART_BASKETS.rim + 0.03);
        // Cut off a little way down inside the basket, as a friend is inside the tub of their kart.
        expect(Math.min(...all.map((corner) => corner.y)), name).toBeGreaterThan(KART_BASKETS.rim - 0.06);
        for (const corner of all.filter((corner) => corner.y <= KART_BASKETS.rim)) {
          expect(corner.x, name).toBeGreaterThanOrEqual(basket.min.x);
          expect(corner.x, name).toBeLessThanOrEqual(basket.max.x);
          expect(corner.z, name).toBeGreaterThanOrEqual(basket.min.z);
          expect(corner.z, name).toBeLessThanOrEqual(basket.max.z);
        }
        const eyes = painted(rider, MILO.eye);
        for (const side of [-1, 1]) {
          const these = eyes.filter((corner) => (corner.x - middle.x) * side > 1e-3);
          expect(these.length, `${name} ${side}`).toBeGreaterThan(5);
          expect(Math.max(...these.map((corner) => corner.y)), `${name} ${side}`).toBeGreaterThan(KART_BASKETS.rim + 0.03);
        }
        expect(middleOf(eyes).z, name).toBeGreaterThan(middleOf(showing(rider)).z);
      });
    }
  });

  it("makes the little ones little beside their grown-up, but big enough for a child to see", () => {
    for (const family of FAMILIES) {
      const grownUp = bounds(seated(buildDriver(family.host)));
      riders(family).forEach((rider, i) => {
        const name = `${family.host} ${i}`;
        const shown = boxOf(showing(rider));
        expect(shown.max.y - KART_BASKETS.rim, name).toBeGreaterThan(0.08);
        expect(shown.max.y - KART_BASKETS.rim, name).toBeLessThan(0.2);
        expect(shown.max.y, name).toBeLessThan(grownUp.max.y - 0.25);
        // As big as its seat has room for: about as long as that is, or with its arms out over the rim about as wide.
        expect(Math.max(shown.max.x - shown.min.x, shown.max.z - shown.min.z), name).toBeGreaterThan(0.2);
      });
    }
  });

  it("hangs the baskets on the kart's side pods and nose, off the ground, clear of its wheels and of the grown-up, and inside the reach of its bumpers", () => {
    for (const family of FAMILIES) {
      const all = corners(buildBaskets(family.kind, family.count));
      for (const corner of all) expect(Math.hypot(corner.x, corner.z), family.host).toBeLessThanOrEqual(KART.radius - 0.03);
      expect(Math.min(...all.map((corner) => corner.y)), family.host).toBeGreaterThan(0.12);
      for (const which of WHEELS) {
        for (const side of [-1, 1]) {
          const wheel = bounds(placed(which, side));
          expect(all.filter((corner) => wheel.containsPoint(corner)).length, `${family.host} ${which} ${side}`).toBe(0);
        }
      }
      const driver = corners(seated(buildDriver(family.host)));
      const kart = corners(buildKart(family.host));
      const { left, right, nose } = basketsOf(family);
      for (const [name, basket] of Object.entries({ left, right, nose })) {
        expect(driver.filter((corner) => basket.clone().expandByScalar(0.01).containsPoint(corner)).length, `${family.host} ${name}`).toBe(0);
      }
      // Each side basket against the outside of the kart beside it.
      for (const [side, basket] of [[-1, left], [1, right]] as const) {
        const beside = kart.filter((corner) => corner.x * side > 0 && corner.y >= basket.min.y && corner.y <= basket.max.y && corner.z >= basket.min.z && corner.z <= basket.max.z);
        const widest = Math.max(...beside.map((corner) => corner.x * side));
        const inner = side < 0 ? -basket.max.x : basket.min.x;
        expect(Math.abs(inner - widest), `${family.host} ${side}`).toBeLessThan(0.02);
      }
      // The nose basket sits down on the nose.
      const under = kart.filter((corner) => corner.x >= nose.min.x && corner.x <= nose.max.x && corner.z >= nose.min.z && corner.z <= nose.max.z);
      expect(Math.max(...under.map((corner) => corner.y)), family.host).toBeGreaterThan(nose.min.y);
    }
  });

  it("fits five beaver kits in Bea's baskets", () => {
    const bea = FAMILIES.find((family) => family.host === "bea");
    expect(bea).toEqual({ host: "bea", kind: "beaverkit", count: 5 });
    const kits = riders(bea!);
    const middles = kits.map((kit) => middleOf(corners(kit)));
    // Two along each side of her kart, and one on its nose.
    expect(middles.filter((middle) => middle.x < -0.3).length).toBe(2);
    expect(middles.filter((middle) => middle.x > 0.3).length).toBe(2);
    expect(middles.filter((middle) => Math.abs(middle.x) <= 0.3).length).toBe(1);
    // Each shows its little round ears up over the rim, one on each side of its head.
    kits.forEach((kit, i) => {
      const ears = painted(kit, FRIEND_COLOURS.beaverkit.earInside).filter((corner) => corner.y > KART_BASKETS.rim);
      for (const side of [-1, 1]) expect(ears.filter((corner) => (corner.x - middles[i].x) * side > 0).length, `${i} ${side}`).toBeGreaterThan(3);
    });
  });

  it("paints the baskets in wicker, with a soft blanket over the top for the little ones to sit in", () => {
    const geometry = buildBaskets("kit", 5);
    const blanket = painted(geometry, KART_BASKET.blanket);
    expect(blanket.length).toBeGreaterThan(20);
    for (const corner of blanket) expect(corner.y).toBeGreaterThan(KART_BASKETS.rim - 0.04);
    expect(painted(geometry, KART_BASKET.wicker).length).toBeGreaterThan(20);
    expect(painted(geometry, KART_BASKET.wicker, KART_BASKET.weave, KART_BASKET.blanket).length).toBe(geometry.attributes.position.count);
  });

  it("draws a family riding with their grown-up, the baskets and every little one in its seat, in under 9,000 triangles", () => {
    for (const family of FAMILIES) {
      const geometry = buildFamily(family.kind, family.count);
      const parts = [buildBaskets(family.kind, family.count), ...riders(family)];
      expect(geometry.attributes.position.count, family.host).toBe(parts.reduce((sum, part) => sum + part.attributes.position.count, 0));
      expect(bounds(geometry).equals(parts.reduce((box, part) => box.union(bounds(part)), new THREE.Box3())), family.host).toBe(true);
      expect(triangles(geometry), family.host).toBeLessThan(9000);
    }
  });
});

/** The colour of one corner of a model. */
const colourAt = (geometry: THREE.BufferGeometry, i: number) => new THREE.Color().fromBufferAttribute(geometry.attributes.color, i);

/**
 * The ways the race camera sees a kart: from behind, from behind and to one side, from the side and from in
 * front, all from a little above.
 */
const SIGHTS = [new THREE.Vector3(0, 0.3, -1), new THREE.Vector3(-0.7, 0.3, -0.7), new THREE.Vector3(1, 0.25, 0), new THREE.Vector3(0.3, 0.3, 1)];

/**
 * Each level further off looks just as the model does close up from where it takes over: seen against the
 * road from every side, a pixel twice its error across, as it is from the distance it is first drawn at (see
 * `detailFor`), no more than one pixel in 25 shows a colour that pixel or one beside it does not show close up:
 * one in 16 at the last level but one, where a racer is no more than two or three hundred pixels in all, and
 * one in 8 at the very last, where they are twenty or thirty.
 */
function looksTheSame(levels: THREE.BufferGeometry[], name: string) {
  for (const from of SIGHTS) {
    for (let i = 1; i < levels.length; i++) {
      const frame = frameAround(levels[0], from, 2 * KART_DETAIL[i]);
      const changed = difference(picture(levels[0], frame, GROUND.tarmac), picture(levels[i], frame, GROUND.tarmac));
      expect(changed, `${name} level ${i} from ${from.toArray()}`).toBeLessThan(i < SMALL_LEVELS ? 1 / 25 : i < KART_DETAIL.length - 1 ? 1 / 16 : 1 / 8);
    }
  }
}

/** Each level within twice its error of the model as made, which is how far the simpler shapes may move here and there. */
function keepsItsSize(levels: THREE.BufferGeometry[], name: string) {
  const made = bounds(levels[0]).clone();
  levels.forEach((level, i) => {
    const box = bounds(level);
    for (const axis of ["x", "y", "z"] as const) {
      expect(Math.abs(box.min[axis] - made.min[axis]), `${name} level ${i} ${axis}`).toBeLessThanOrEqual(2 * KART_DETAIL[i] + 1e-5);
      expect(Math.abs(box.max[axis] - made.max[axis]), `${name} level ${i} ${axis}`).toBeLessThanOrEqual(2 * KART_DETAIL[i] + 1e-5);
    }
  });
}

/** Close up, a model is drawn just as it is made: the same triangles, and the same size give or take a hundredth of a millimetre. */
function asMade(level: THREE.BufferGeometry, made: THREE.BufferGeometry, name: string) {
  expect(triangles(level), name).toBe(triangles(made));
  const [box, other] = [bounds(level).clone(), bounds(made).clone()];
  expect(box.min.distanceTo(other.min), name).toBeLessThan(1e-4);
  expect(box.max.distanceTo(other.max), name).toBeLessThan(1e-4);
}

describe("the field far off: each racer and family drawn simpler the further off they are", () => {
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
  });

  const made = new Map<RacerId, THREE.BufferGeometry[]>();
  /** A racer at each level of detail, made once for all the tests. */
  const levelsOf = (id: RacerId) => {
    if (!made.has(id)) made.set(id, racerShapes(id));
    return made.get(id)!;
  };

  it("draws each racer close up just as they are made, and simpler at each level further off: far off, in under a third of the triangles, the whole field in under 80,000", () => {
    expect(KART_DETAIL[0]).toBe(0);
    for (let i = 1; i < KART_DETAIL.length; i++) expect(KART_DETAIL[i]).toBeGreaterThan(KART_DETAIL[i - 1]);
    let [field, specks] = [0, 0];
    for (const id of CUP_FIELD) {
      const levels = levelsOf(id);
      expect(levels.length, id).toBe(KART_DETAIL.length);
      asMade(levels[0], buildRacerKart(id), id);
      expect(triangles(levels[1]), id).toBeLessThan(0.8 * triangles(levels[0]));
      expect(triangles(levels[2]), id).toBeLessThan(triangles(levels[0]) / 3);
      expect(triangles(levels[3]), id).toBeLessThan(triangles(levels[2]));
      field += triangles(levels[3]);
      // And next to nothing where they are only a speck of their colours, but for the hedgehogs' many spines.
      expect(triangles(levels[4]), id).toBeLessThan(700);
      specks += triangles(levels[4]);
    }
    expect(field).toBeLessThan(80_000);
    expect(specks).toBeLessThan(30_000);
  }, 60_000);

  it("draws all of the field that Milo sees from the grid, with every family riding, in under 210,000 triangles on the highest setting, wherever on it he starts", () => {
    // The camera stands behind him and looks along the grid, at a picture 1280 x 720 dots big.
    const [back, up, wide] = [CAMERA.distance, 3, 16 / 9];
    const sight = { scale: sightScale(720, CAMERA.fov), tolerance: CROWD_TOLERANCE };
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)) * wide);
    const wheels = WHEELS.map((which) => wheelShapes(which).map(triangles));
    const families = new Map(CUP_FIELD.flatMap((id) => { const family = familyOf(id); return family ? [[id, familyShapes(family.kind, family.count).map(triangles)] as const] : []; }));
    const costs: number[] = [];
    for (let start = 0; start < GRID.length; start += 9) {
      const others = GRID.filter((_, place) => place !== start);
      let cost = 0;
      CUP_FIELD.forEach((id, i) => {
        const [along, side] = [others[i].along - (GRID[start].along - back), others[i].side - GRID[start].side];
        if (Math.abs(Math.atan2(side, along)) > half + 0.15) return;
        const level = detailFor(KART_DETAIL, Math.hypot(along, side, up), sight, 0);
        const drawn = [levelsOf(id).map(triangles), ...(families.has(id) ? [families.get(id)!] : []), ...wheels, ...wheels];
        for (const shapes of drawn) cost += shapes[Math.min(level, shapes.length - 1)];
      });
      costs.push(cost);
    }
    expect(Math.max(...costs)).toBeGreaterThan(50_000);
    expect(Math.max(...costs)).toBeLessThan(210_000);
  }, 60_000);

  it("keeps each racer's size, and draws them looking just as they do close up from where each simpler shape takes over", () => {
    for (const id of CUP_FIELD) {
      keepsItsSize(levelsOf(id), id);
      looksTheSame(levelsOf(id), id);
    }
  }, 240_000);

  it("flies the whip and its pennant at every level, however far off, so every racer's colour still flies high over the field", () => {
    for (const id of ["skip", "pepper", "monty", "barley", "olive", "juno", "ruby"] as const) {
      const levels = levelsOf(id);
      // Up over the drivers' heads, where only the whip's top and its pennant are: how much of the pennant there is, both sides of it, and how far it reaches.
      const pennant = (level: THREE.BufferGeometry) => {
        const points = corners(level);
        const order: number[] = [];
        const index = level.index!;
        for (let k = 0; k < index.count; k += 3) {
          const triangle = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
          if (triangle.every((corner) => points[corner].y > 1.9 && same(colourAt(level, corner), kartLook(id).color))) order.push(...triangle);
        }
        const box = new THREE.Box3();
        let area = 0;
        for (let k = 0; k < order.length; k += 3) {
          const [a, b, c] = [points[order[k]], points[order[k + 1]], points[order[k + 2]]];
          for (const corner of [a, b, c]) box.expandByPoint(corner);
          area += new THREE.Triangle(a, b, c).getArea();
        }
        return { area, box };
      };
      const close = pennant(levels[0]);
      expect(close.area, id).toBeGreaterThan(0.02);
      levels.forEach((level, i) => {
        const { area, box } = pennant(level);
        // Whole while it can still be made out, and most of it even where it is only a speck of colour two dots across.
        expect(area, `${id} level ${i}`).toBeGreaterThan((i < SMALL_LEVELS ? 0.95 : 0.75) * close.area);
        const moved = Math.max(box.min.distanceTo(close.box.min), box.max.distanceTo(close.box.max));
        expect(moved, `${id} level ${i}`).toBeLessThan(i < SMALL_LEVELS ? 0.03 : 2 * KART_DETAIL[i]);
        // And the whip all the way up to it: at every height, a cream triangle of it reaching across that height.
        const { x, z } = middleOf(painted(level, KART_TRIM.cream).filter((corner) => corner.y > 1.9));
        const points = corners(level);
        const index = level.index!;
        const whip: THREE.Vector3[][] = [];
        for (let k = 0; k < index.count; k += 3) {
          const triangle = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
          if (!same(colourAt(level, triangle[0]), KART_TRIM.cream)) continue;
          const at = triangle.map((corner) => points[corner]);
          if (at.every((corner) => Math.hypot(corner.x - x, corner.z - z) < 0.05)) whip.push(at);
        }
        for (let y = 0.7; y < 1.9; y += 0.1) {
          const across = whip.some((at) => Math.min(...at.map((corner) => corner.y)) < y && Math.max(...at.map((corner) => corner.y)) > y);
          expect(across, `${id} level ${i} at ${y.toFixed(1)}`).toBe(true);
        }
      });
    }
  });

  it("keeps both of every racer's eyes at the middle level, where a child can still see them", () => {
    for (const id of CUP_FIELD) {
      const { left, right } = sides(painted(levelsOf(id)[1], MILO.eye));
      expect(Math.min(left, right), id).toBeGreaterThanOrEqual(5);
    }
  });

  it("draws every level with just where each corner is, how it is lit and its colour, each corner shared by the triangles that meet there", () => {
    for (const level of [...levelsOf("olive"), ...familyShapes("kit", 5)]) {
      expect(level.index).not.toBeNull();
      expect(Object.keys(level.attributes).sort()).toEqual(["color", "normal", "position"]);
      expect(level.attributes.position.count).toBeLessThan(triangles(level) * 1.5);
    }
  });

  it("rolls each kart on wheels drawn simpler far off as well, the same size and looking just the same from where each simpler wheel takes over", () => {
    // Down to very little already at the last but one of the racers' levels, and drawn no simpler than that.
    expect(SMALL_LEVELS).toBe(KART_DETAIL.length - 2);
    for (const which of WHEELS) {
      const levels = wheelShapes(which);
      expect(levels.length, which).toBe(SMALL_LEVELS);
      asMade(levels[0], buildWheel(which), which);
      expect(triangles(levels[2]), which).toBeLessThan(0.6 * triangles(levels[0]));
      keepsItsSize(levels, which);
      looksTheSame(levels, which);
    }
  });

  it("builds a racer's shapes and a family's a short step at a time, making just what they are made all at once", () => {
    /** Takes every step of some work, counting them, and gives what it makes and how many steps it took. */
    const stepped = (work: Generator<void, THREE.BufferGeometry[], void>) => {
      let steps = 0;
      for (;;) {
        const step = work.next();
        if (step.done) return { shapes: step.value, steps };
        steps++;
      }
    };
    const alike = (a: THREE.BufferGeometry[], b: THREE.BufferGeometry[], name: string) => {
      expect(a.length, name).toBe(b.length);
      a.forEach((shape, i) => {
        expect(Array.from(shape.index!.array), `${name} level ${i}`).toEqual(Array.from(b[i].index!.array));
        for (const attribute of ["position", "normal", "color"]) expect(Array.from(shape.getAttribute(attribute).array), `${name} level ${i} ${attribute}`).toEqual(Array.from(b[i].getAttribute(attribute).array));
      });
    };
    for (const id of ["olive", "skip", "barley"] as const) {
      const { shapes, steps } = stepped(racerSteps(id));
      expect(steps, id).toBeGreaterThanOrEqual(5);
      alike(shapes, levelsOf(id), id);
    }
    const { shapes, steps } = stepped(familySteps("kit", 5));
    expect(steps).toBeGreaterThanOrEqual(4);
    alike(shapes, familyShapes("kit", 5), "kits");
  });

  it("builds just the shapes as made where the browser cannot make them simpler", () => {
    const work = racerSteps("olive", false);
    let step = work.next();
    while (!step.done) step = work.next();
    expect(step.value).toHaveLength(1);
    asMade(step.value[0], buildRacerKart("olive"), "olive");
  });

  it("draws each family close up just as they are made, looking just as they are from where each simpler shape takes over, and far off in under a sixth of the triangles, every little one still in its seat", () => {
    const basket = [KART_BASKET.wicker, KART_BASKET.weave, KART_BASKET.blanket];
    for (const family of FAMILIES) {
      const levels = familyShapes(family.kind, family.count);
      expect(levels.length, family.host).toBe(SMALL_LEVELS);
      asMade(levels[0], buildFamily(family.kind, family.count), family.host);
      expect(triangles(levels[1]), family.host).toBeLessThan(0.5 * triangles(levels[0]));
      expect(triangles(levels[2]), family.host).toBeLessThan(triangles(levels[0]) / 6);
      keepsItsSize(levels, family.host);
      looksTheSame(levels, family.host);
      levels.forEach((level, i) => {
        const little = corners(level).filter((corner, k) => corner.y > KART_BASKETS.rim && !basket.some((colour) => same(colourAt(level, k), colour)));
        for (const seat of familySeats(family.count)) {
          const near = little.filter((corner) => corner.distanceTo(new THREE.Vector3(...seat)) < 0.15);
          expect(near.length, `${family.host} level ${i} seat ${seat}`).toBeGreaterThan(3);
        }
      });
    }
  }, 60_000);
});
