import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HERD, type Bell } from "@/game/logic/lambRoundUp";
import { MARMOTS, SLED } from "@/game/logic/sledRace";
import { apart } from "@/test/colours";
import { MILO } from "../../lib/palette";
import { SLED_HANDS, SLED_SEAT, buildLamb, buildMarmot, buildRacer, buildSled, type Racer } from "./creatures";
import { LAMB, LAMB_BELLS, MARMOT, RACERS, SLED_TRIM } from "./palette";

const BELLS: Bell[] = ["blue", "yellow"];
const RIDERS: Racer[] = ["milo", "barley", "bramble", "clover"];

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

function same(color: THREE.Color, wanted: string): boolean {
  const other = new THREE.Color(wanted);
  return Math.abs(color.r - other.r) < 1e-4 && Math.abs(color.g - other.g) < 1e-4 && Math.abs(color.b - other.b) < 1e-4;
}

/** The corners of a model painted in any of these colours. */
function painted(geometry: THREE.BufferGeometry, ...wanted: string[]): THREE.Vector3[] {
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < colors.count; i++) {
    color.fromBufferAttribute(colors, i);
    if (wanted.some((each) => same(color, each))) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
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

/** How many corners there are on each side of the model's middle. */
function sides(found: THREE.Vector3[]): { left: number; right: number } {
  return { left: found.filter((corner) => corner.x < -1e-3).length, right: found.filter((corner) => corner.x > 1e-3).length };
}

const nearest = (point: THREE.Vector3, others: THREE.Vector3[]) => Math.min(...others.map((other) => other.distanceTo(point)));

/** How many of a model's faces are painted one colour at one corner and another at the next, where the first is `colour`: its edge is blurred there. */
function blurred(geometry: THREE.BufferGeometry, colour: string): number {
  const { color } = geometry.attributes;
  const index = geometry.index!;
  let count = 0;
  for (let i = 0; i < index.count; i += 3) {
    const own = [0, 1, 2].filter((k) => same(new THREE.Color().fromBufferAttribute(color, index.getX(i + k)), colour)).length;
    if (own === 1 || own === 2) count++;
  }
  return count;
}

/** True when every corner has its mirror image on the other side of the model's middle. */
function mirrored(found: THREE.Vector3[]): boolean {
  return found.every((corner) => nearest(new THREE.Vector3(-corner.x, corner.y, corner.z), found) < 1e-3);
}

describe("the sleds of the race", () => {
  it("keeps every sled inside the room the race gives it, with its runners on the snow", () => {
    for (const rider of RIDERS) {
      const box = bounds(buildSled(rider));
      expect(box.min.x, rider).toBeGreaterThanOrEqual(-SLED.halfWidth - 1e-3);
      expect(box.max.x, rider).toBeLessThanOrEqual(SLED.halfWidth + 1e-3);
      expect(box.min.z, rider).toBeGreaterThanOrEqual(-SLED.halfLength - 1e-3);
      expect(box.max.z, rider).toBeLessThanOrEqual(SLED.halfLength + 1e-3);
      expect(box.min.y, rider).toBeGreaterThan(-0.006);
      expect(box.min.y, rider).toBeLessThan(0.01);
    }
  });

  it("slides each sled on two runners in its rider's darker colour, flat on the snow and curling up at the front", () => {
    for (const rider of RIDERS) {
      const runners = painted(buildSled(rider), RACERS[rider].dark);
      for (const side of [-1, 1]) {
        const own = runners.filter((corner) => corner.x * side > 0.25);
        const onTheSnow = own.filter((corner) => corner.y < 0.03).map((corner) => corner.z);
        expect(Math.min(...onTheSnow), `${rider} ${side}`).toBeLessThan(-SLED.halfLength + 0.25);
        expect(Math.max(...onTheSnow), `${rider} ${side}`).toBeGreaterThan(0.3);
        const front = own.filter((corner) => corner.z > SLED.halfLength - 0.2);
        expect(Math.max(...front.map((corner) => corner.y)), `${rider} ${side}`).toBeGreaterThan(SLED_SEAT.y + 0.05);
        // It curls up all the way from the snow to the bar across the front, with no gap on the way.
        const curl = own.filter((corner) => corner.z > SLED.halfLength - 0.3).map((corner) => corner.y);
        for (let y = 0.05; y <= 0.301; y += 0.05) {
          expect(Math.min(...curl.map((height) => Math.abs(height - y))), `${rider} ${side} at ${y.toFixed(2)}`).toBeLessThan(0.035);
        }
      }
    }
  });

  it("gives each sled a seat of slats in its rider's colour, flat at the height its rider sits", () => {
    for (const rider of RIDERS) {
      const sled = buildSled(rider);
      let onTheSeat = 0;
      let looked = 0;
      for (let x = -0.4; x <= 0.401; x += 0.1) {
        for (let z = -0.6; z <= 0.401; z += 0.05) {
          looked++;
          const hit = fromAbove(sled, x, z);
          if (hit && same(hit.color, RACERS[rider].color) && Math.abs(hit.point.y - SLED_SEAT.y) < 0.012) onTheSeat++;
        }
      }
      // Most of it is seat, with a little gap between one slat and the next.
      expect(onTheSeat / looked, rider).toBeGreaterThan(0.7);
      expect(onTheSeat / looked, rider).toBeLessThan(0.97);
    }
  });

  it("ties a rope to the front of each sled, for its rider to hold in both hands", () => {
    for (const rider of RIDERS) {
      const rope = painted(buildSled(rider), SLED_TRIM.rope);
      expect(rope.length, rider).toBeGreaterThan(30);
      expect(sides(rope).left, rider).toBe(sides(rope).right);
      expect(Math.max(...rope.map((corner) => corner.z)), rider).toBeGreaterThan(SLED.halfLength - 0.2);
      for (const side of [-1, 1]) {
        const [x, y, z] = SLED_HANDS[rider];
        const hand = new THREE.Vector3(side * x, y, z);
        expect(nearest(hand, rope), `${rider} ${side}`).toBeLessThan(0.04);
      }
    }
  });

  it("brings Milo's rope to either side of his round tummy, where his short arms reach, and a marmot's in front of its own", () => {
    expect(SLED_HANDS.milo[0]).toBeGreaterThan(0.24);
    for (const { id } of MARMOTS) expect(SLED_HANDS[id][0], id).toBeLessThan(0.2);
  });

  it("draws a sled in under 900 triangles", () => {
    for (const rider of RIDERS) expect(triangles(buildSled(rider)), rider).toBeLessThan(900);
  });
});

describe("the marmots of the race", () => {
  it("sits each marmot on its seat, facing down the run, nose first", () => {
    for (const { id } of MARMOTS) {
      const marmot = buildMarmot(id);
      const box = bounds(marmot);
      expect(box.min.y, id).toBeGreaterThan(-0.02);
      expect(box.min.y, id).toBeLessThan(0.01);
      const eyes = painted(marmot, MILO.eye);
      expect(sides(eyes).left, id).toBeGreaterThan(10);
      expect(sides(eyes).left, id).toBe(sides(eyes).right);
      const nose = painted(marmot, MARMOT.nose);
      expect(Math.max(...nose.map((corner) => corner.z)), id).toBeGreaterThan(Math.max(...eyes.map((corner) => corner.z)));
      // Its bottom rests on the seat: looking up from under its middle, there is its fur, at the seat's height.
      const bottom = seen(marmot, new THREE.Vector3(0, -5, 0), new THREE.Vector3(0, 1, 0))!;
      expect(Math.abs(bottom.point.y), id).toBeLessThan(0.02);
      expect(Math.min(...[MARMOT.fur, MARMOT.furShade].map((fur) => apart(bottom.color, fur))), id).toBeLessThan(0.05);
      // A short tail lies on the seat behind it.
      const tail = painted(marmot, MARMOT.furShade).filter((corner) => corner.y < 0.15);
      expect(Math.min(...tail.map((corner) => corner.z)), id).toBeLessThan(-0.25);
    }
  });

  it("gives each marmot two white front teeth under its nose", () => {
    for (const { id } of MARMOTS) {
      const marmot = buildMarmot(id);
      const teeth = painted(marmot, MARMOT.teeth);
      expect(sides(teeth).left, id).toBeGreaterThanOrEqual(4);
      expect(sides(teeth).left, id).toBe(sides(teeth).right);
      const nose = painted(marmot, MARMOT.nose);
      const eyes = painted(marmot, MILO.eye);
      for (const tooth of teeth) {
        expect(tooth.y, id).toBeLessThan(Math.min(...nose.map((corner) => corner.y)));
        expect(Math.abs(tooth.x), id).toBeLessThan(0.05);
      }
      expect(Math.max(...teeth.map((corner) => corner.z)), id).toBeGreaterThan(Math.max(...eyes.map((corner) => corner.z)));
      // Seen from the front, they show: nothing hides them.
      for (const side of [-1, 1]) {
        const tooth = teeth.filter((corner) => corner.x * side > 0);
        const middle = tooth.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(tooth.length);
        const hit = seen(marmot, new THREE.Vector3(middle.x, middle.y, 5), new THREE.Vector3(0, 0, -1))!;
        expect(same(hit.color, MARMOT.teeth), `${id} ${side}`).toBe(true);
      }
    }
  });

  it("gives each marmot a pale tummy with a clear edge, seen from in front between its paws", () => {
    for (const { id } of MARMOTS) {
      const marmot = buildMarmot(id);
      expect(blurred(marmot, MARMOT.belly), id).toBe(0);
      for (const [x, y] of [[0, 0.12], [0, 0.23], [0, 0.35], [-0.09, 0.2], [0.09, 0.2]]) {
        const hit = seen(marmot, new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1))!;
        expect(same(hit.color, MARMOT.belly), `${id} at ${x}, ${y}`).toBe(true);
      }
    }
  });

  it("puts a bobble hat in its own colour on each marmot's head, with its ears poking out underneath", () => {
    for (const { id } of MARMOTS) {
      const marmot = buildMarmot(id);
      const eyeTop = Math.max(...painted(marmot, MILO.eye).map((corner) => corner.y));
      const hat = painted(marmot, RACERS[id].color, RACERS[id].dark);
      expect(hat.length, id).toBeGreaterThan(60);
      for (const corner of hat) expect(corner.y, id).toBeGreaterThan(eyeTop);
      // The bobble is the very top of it.
      const top = corners(marmot).reduce((high, corner) => (corner.y > high.y ? corner : high));
      expect(painted(marmot, SLED_TRIM.bobble).some((corner) => corner.equals(top)), id).toBe(true);
      // Its ears show at the sides, below the brim.
      const ears = painted(marmot, MARMOT.earInside);
      expect(sides(ears).left, id).toBeGreaterThan(4);
      expect(sides(ears).left, id).toBe(sides(ears).right);
      const brim = Math.min(...hat.map((corner) => corner.y));
      expect(Math.min(...ears.map((corner) => corner.y)), id).toBeLessThan(brim);
    }
  });

  it("rides each marmot on a sled of its own colour, holding the rope in both paws", () => {
    for (const { id } of MARMOTS) {
      const racer = buildRacer(id);
      const box = bounds(racer);
      expect(box.min.x, id).toBeGreaterThanOrEqual(-SLED.halfWidth - 1e-3);
      expect(box.max.x, id).toBeLessThanOrEqual(SLED.halfWidth + 1e-3);
      expect(box.min.z, id).toBeGreaterThanOrEqual(-SLED.halfLength - 1e-3);
      expect(box.max.z, id).toBeLessThanOrEqual(SLED.halfLength + 1e-3);
      // It sits down on the seat: not sunk into it, and not floating over it.
      const sitting = painted(racer, MARMOT.fur, MARMOT.furShade, MARMOT.belly);
      expect(Math.min(...sitting.map((corner) => corner.y)), id).toBeGreaterThan(SLED_SEAT.y - 0.03);
      expect(Math.min(...sitting.map((corner) => corner.y)), id).toBeLessThan(SLED_SEAT.y + 0.03);
      // Its paws are where the rope is held.
      const rope = painted(racer, SLED_TRIM.rope);
      const paws = painted(racer, MARMOT.paw).filter((corner) => corner.y > SLED_SEAT.y + 0.15);
      for (const side of [-1, 1]) {
        const [x, y, z] = SLED_HANDS[id];
        const hand = new THREE.Vector3(side * x, y, z);
        expect(nearest(hand, paws.filter((corner) => corner.x * side > 0)), `${id} ${side}`).toBeLessThan(0.06);
        expect(nearest(hand, rope), `${id} ${side}`).toBeLessThan(0.04);
      }
    }
  });

  it("makes the three marmots alike but for their colours", () => {
    const [barley, ...others] = MARMOTS.map(({ id }) => buildRacer(id));
    for (const other of others) {
      expect(other.attributes.position.count).toBe(barley.attributes.position.count);
      expect(corners(other).every((corner, i) => corner.distanceTo(corners(barley)[i]) < 1e-6)).toBe(true);
    }
  });

  it("draws a marmot on its sled in under 2,600 triangles", () => {
    for (const { id } of MARMOTS) expect(triangles(buildRacer(id)), id).toBeLessThan(2600);
  });
});

describe("the lambs of the round-up", () => {
  it("stands every lamb on four little hooves, small enough that no fence ever pokes into it", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const box = bounds(lamb);
      expect(box.min.y, bell).toBeGreaterThan(-0.006);
      expect(box.min.y, bell).toBeLessThan(0.02);
      for (const corner of corners(lamb)) expect(Math.hypot(corner.x, corner.z), bell).toBeLessThan(HERD.lambRadius - 0.02);
      const hooves = painted(lamb, LAMB.hoof).filter((corner) => corner.y < 0.08);
      for (const [x, z] of [
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        expect(hooves.filter((corner) => corner.x * x > 0.03 && corner.z * z > 0.03).length, `${bell} ${x} ${z}`).toBeGreaterThan(5);
      }
    }
  });

  it("grows each leg out of the fleece, no open end of it looking out at the top, and none of its hooves open round the leg", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const legs = painted(lamb, LAMB.face).filter((corner) => corner.y < 0.45);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const leg = legs.filter((corner) => corner.x * x > 0.03 && corner.z * z > 0.03);
        const top = Math.max(...leg.map((corner) => corner.y));
        const foot = new THREE.Vector3(x * 0.11, 0, z > 0 ? 0.13 : -0.17);
        for (const corner of leg.filter((each) => each.y > top - 0.001)) {
          const out = new THREE.Vector3(corner.x, 0, corner.z).normalize();
          const hit = seen(lamb, corner.clone().addScaledVector(out, 1), out.negate())!;
          expect(same(hit.color, LAMB.face), `${bell} ${x} ${z}`).toBe(false);
        }
        // Looking down beside the leg, there is the top of the hoof and not the ground inside it.
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI) / 3;
          const [px, pz] = [foot.x + 0.05 * Math.sin(angle), foot.z + 0.05 * Math.cos(angle)];
          const hit = seen(lamb, new THREE.Vector3(px, 0.2, pz), new THREE.Vector3(0, -1, 0));
          expect(hit !== null && hit.point.y > 0.03, `${bell} ${x} ${z} ${i}`).toBe(true);
        }
      }
    }
  });

  it("shows the pink inside of both its ears to anyone in front of it", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const pink = painted(lamb, LAMB.earInside);
      for (const side of [-1, 1]) {
        const own = pink.filter((corner) => corner.x * side > 0);
        const middle = own.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(own.length);
        const hit = seen(lamb, new THREE.Vector3(middle.x, middle.y, 5), new THREE.Vector3(0, 0, -1))!;
        expect(same(hit.color, LAMB.earInside), `${bell} ${side}`).toBe(true);
      }
    }
  });

  it("faces the way it trots, with a woolly tail behind", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const eyes = painted(lamb, MILO.eye);
      expect(sides(eyes).left, bell).toBeGreaterThan(10);
      expect(sides(eyes).left, bell).toBe(sides(eyes).right);
      for (const eye of eyes) expect(eye.z, bell).toBeGreaterThan(0.25);
      const wool = painted(lamb, LAMB.wool, LAMB.woolShade);
      expect(Math.min(...wool.map((corner) => corner.z)), bell).toBeLessThan(-0.33);
    }
  });

  it("wraps each lamb in a fluffy fleece over a taupe face and legs", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      expect(painted(lamb, LAMB.wool, LAMB.woolShade).length, bell).toBeGreaterThan(200);
      // From above, and from either side, it is mostly fleece.
      for (const [x, z] of [
        [0, 0],
        [0.1, -0.15],
        [-0.1, 0.05],
      ]) {
        const hit = fromAbove(lamb, x, z)!;
        expect(same(hit.color, LAMB.wool) || same(hit.color, LAMB.woolShade), `${bell} from above at ${x}, ${z}`).toBe(true);
      }
      for (const side of [-1, 1]) {
        const hit = seen(lamb, new THREE.Vector3(side * 5, 0.45, -0.05), new THREE.Vector3(-side, 0, 0))!;
        expect(same(hit.color, LAMB.wool) || same(hit.color, LAMB.woolShade), `${bell} from the side`).toBe(true);
      }
      // Its legs show under the fleece, and its face shows in front.
      expect(painted(lamb, LAMB.face).filter((corner) => corner.y < 0.2).length, bell).toBeGreaterThan(12);
      const eyes = painted(lamb, MILO.eye);
      const eyeY = eyes.reduce((sum, eye) => sum + eye.y, 0) / eyes.length;
      const face = seen(lamb, new THREE.Vector3(0, eyeY, 5), new THREE.Vector3(0, 0, -1))!;
      expect(same(face.color, LAMB.face) || same(face.color, LAMB.faceShade), bell).toBe(true);
    }
  });

  it("shows the colour of its pen from every side: a bell under its chin, a collar round its neck and a bow on its head", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const colours = [LAMB_BELLS[bell].bell, LAMB_BELLS[bell].shade];
      const marked = painted(lamb, ...colours);
      const isMarked = (color: THREE.Color) => colours.some((each) => same(color, each));
      const eyes = painted(lamb, MILO.eye);
      const eyeY = Math.min(...eyes.map((eye) => eye.y));
      // The bell hangs in front, under its chin: looking at the lamb's front, below its face, the bell is what shows.
      const underChin = marked.filter((corner) => corner.y < eyeY - 0.08 && corner.z > 0.2);
      expect(underChin.length, bell).toBeGreaterThan(20);
      const bellY = underChin.reduce((sum, corner) => sum + corner.y, 0) / underChin.length;
      expect(isMarked(seen(lamb, new THREE.Vector3(0, bellY, 5), new THREE.Vector3(0, 0, -1))!.color), `${bell} from the front`).toBe(true);
      // The collar goes right round its neck.
      expect(mirrored(marked), bell).toBe(true);
      expect(marked.some((corner) => Math.abs(corner.x) > 0.09 && corner.y < eyeY), bell).toBe(true);
      // The bow sits on top of its head, where Milo, herding it from behind, sees it over its back; and so does anyone above.
      const bow = marked.filter((corner) => corner.y > eyeY + 0.05);
      expect(bow.length, bell).toBeGreaterThan(20);
      const middle = bow.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(bow.length);
      const behind = new THREE.Vector3(0, 0.55, -1);
      expect(isMarked(seen(lamb, middle.clone().addScaledVector(behind, 4), behind.clone().negate())!.color), `${bell} from behind`).toBe(true);
      expect(isMarked(fromAbove(lamb, middle.x, middle.z)!.color), `${bell} from above`).toBe(true);
    }
  });

  it("hangs a round little bell from the front of its collar, touching it", () => {
    for (const bell of BELLS) {
      const lamb = buildLamb(bell);
      const eyeY = Math.min(...painted(lamb, MILO.eye).map((eye) => eye.y));
      // The bell itself is in the bright colour; its collar and the inside of its mouth are in the darker one.
      const body = painted(lamb, LAMB_BELLS[bell].bell).filter((corner) => corner.y < eyeY - 0.08 && corner.z > 0.15);
      expect(body.length, bell).toBeGreaterThan(20);
      const bottom = Math.min(...body.map((corner) => corner.y));
      const top = Math.max(...body.map((corner) => corner.y));
      const mouth = Math.max(...body.map((corner) => Math.abs(corner.x)));
      // It is rounded like a bell, not pointed like a cone: well up its side it is still more than half as wide as at its mouth.
      const shoulder = body.filter((corner) => corner.y > bottom + 0.55 * (top - bottom) && corner.y < bottom + 0.85 * (top - bottom));
      expect(shoulder.length, bell).toBeGreaterThan(4);
      expect(Math.max(...shoulder.map((corner) => Math.abs(corner.x))), bell).toBeGreaterThan(0.5 * mouth);
      // Its top touches the collar, so it hangs from it rather than floating in front of the lamb.
      const crown = body.find((corner) => corner.y === top)!;
      const collar = painted(lamb, LAMB_BELLS[bell].shade).filter((corner) => corner.y > top - 0.03 && corner.y < eyeY);
      expect(nearest(crown, collar), bell).toBeLessThan(0.035);
    }
  });

  it("makes the blue-belled and the yellow-belled lambs alike but for their bells", () => {
    const [blue, yellow] = BELLS.map((bell) => buildLamb(bell));
    expect(yellow.attributes.position.count).toBe(blue.attributes.position.count);
    expect(corners(yellow).every((corner, i) => corner.distanceTo(corners(blue)[i]) < 1e-6)).toBe(true);
    const bluePaint = new THREE.Color();
    const yellowPaint = new THREE.Color();
    for (let i = 0; i < blue.attributes.position.count; i++) {
      bluePaint.fromBufferAttribute(blue.attributes.color, i);
      yellowPaint.fromBufferAttribute(yellow.attributes.color, i);
      const bluish = same(bluePaint, LAMB_BELLS.blue.bell) || same(bluePaint, LAMB_BELLS.blue.shade);
      if (!bluish && !bluePaint.equals(yellowPaint)) throw new Error(`corner ${i} differs, but is not part of the bell`);
    }
  });

  it("draws a lamb, soft legs and bright eyes and all, in under 1,950 triangles", () => {
    for (const bell of BELLS) expect(triangles(buildLamb(bell)), bell).toBeLessThan(1950);
  });
});
