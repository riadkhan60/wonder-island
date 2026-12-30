import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bounds, corners, facesOf, paintedIn, reach } from "@/test/models";
import { FRIENDS, MILO } from "../lib/palette";
import { buildAlbatross, buildFlamingo, buildHeron, buildLobster, buildManatee, buildPuffin, buildPuffling, buildSeal } from "./harbourFriends";

const middle = (points: readonly THREE.Vector3[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
});
const sides = (points: readonly THREE.Vector3[]) => ({ left: points.filter((p) => p.x > 0.02).length, right: points.filter((p) => p.x < -0.02).length });

const BOTH_SIDES = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/**
 * How much of what a model has in one colour can be seen by someone standing
 * as high as it is: the share of its faces with nothing of the model in front
 * of them. Not all of it even at best, as the edge of a cheek curls under.
 */
function shown(geometry: THREE.BufferGeometry, colour: string): number {
  const mesh = new THREE.Mesh(geometry, BOTH_SIDES);
  const faces = facesOf(geometry).filter((face) => face.is(colour));
  return faces.filter(({ middle, looks }) => new THREE.Raycaster(middle.clone().addScaledVector(looks, 1e-3), looks.clone().setY(0).normalize()).intersectObject(mesh).length === 0).length / faces.length;
}
/** What someone meets who looks at a model along a line: how far off it is, and its colour. */
function seenAlong(geometry: THREE.BufferGeometry, from: THREE.Vector3, way: THREE.Vector3): { distance: number; colour: string } | null {
  const [hit] = new THREE.Raycaster(from, way.clone().normalize()).intersectObject(new THREE.Mesh(geometry, BOTH_SIDES));
  return hit ? { distance: hit.distance, colour: `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, hit.face!.a).getHexString()}` } : null;
}
/** The colour someone standing in front of a model sees at (x, y). */
const seenAt = (geometry: THREE.BufferGeometry, x: number, y: number) => seenAlong(geometry, new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1))?.colour ?? null;
/** A model without what it has in some colours. */
const without = (geometry: THREE.BufferGeometry, ...colours: string[]) =>
  new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(facesOf(geometry).filter((face) => !colours.some(face.is)).flatMap((face) => face.corners)), BOTH_SIDES);

const ALL = { puffin: buildPuffin(), albatross: buildAlbatross(), heron: buildHeron(), lobster: buildLobster(), manatee: buildManatee(), seal: buildSeal(), flamingo: buildFlamingo() };

describe("the friends of Puffin Harbour", () => {
  it("stand on the ground, face forward and keep inside the room they are given", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const box = bounds(corners(model.body));
      expect(Math.abs(box.min.y), who).toBeLessThan(0.03);
      expect(box.max.y, who).toBeLessThanOrEqual(model.height + 0.01);
      // The eyes are on the front of the head, one either side.
      expect(model.rig.eyes[1], who).toBeLessThan(model.height);
      const eyes = corners(model.eyes);
      expect(Math.min(...eyes.map((p) => p.z)) + model.rig.eyes[2], who).toBeGreaterThan(0);
      expect(sides(eyes).left, who).toBe(sides(eyes).right);
    }
  });

  it("gives Marnie a tall beak of three colours, slate by her face, a yellow band and orange at the tip", () => {
    const c = FRIENDS.puffin;
    const [slate, band, tip] = [c.slate, c.band, c.beak].map((colour) => paintedIn(ALL.puffin.body, colour));
    for (const part of [slate, band, tip]) expect(part.length).toBeGreaterThan(8);
    expect(middle(slate).z).toBeLessThan(middle(band).z);
    expect(middle(band).z).toBeLessThan(middle(tip).z);
    const box = bounds([...slate, ...band, ...tip]);
    // Tall and thin, as a puffin's is.
    expect(box.max.y - box.min.y).toBeGreaterThan((box.max.x - box.min.x) * 1.2);
    expect(paintedIn(ALL.puffin.body, c.shawl).length).toBeGreaterThan(20);
  });

  it("shows the pink of Marnie's cheeks whole, on the white of her face", () => {
    expect(shown(ALL.puffin.body, FRIENDS.puffin.cheek)).toBeGreaterThan(0.7);
  });

  it("changes the colour of Gulliver's and Flora's beaks along a clean ring, the tip going on from the rest of it", () => {
    expect(shown(ALL.albatross.body, FRIENDS.albatross.beakTip)).toBeGreaterThan(0.85);
    expect(shown(ALL.flamingo.body, FRIENDS.flamingo.beakTip)).toBeGreaterThan(0.85);
  });

  it("sets a captain's cap on Gulliver's head, with its blue band and gold badge at the front", () => {
    const c = FRIENDS.albatross;
    const eyes = ALL.albatross.rig.eyes[1];
    const band = paintedIn(ALL.albatross.body, c.capBand);
    const badge = paintedIn(ALL.albatross.body, c.badge);
    expect(band.length).toBeGreaterThan(20);
    expect(middle(band).y).toBeGreaterThan(eyes);
    expect(middle(badge).z).toBeGreaterThan(middle(band).z);
  });

  it("puts round purple glasses over both of Sylvie's eyes, and a satchel at her side", () => {
    const c = FRIENDS.heron;
    const rims = paintedIn(ALL.heron.body, c.rims);
    expect(sides(rims).left).toBeGreaterThan(20);
    expect(Math.abs(middle(rims.filter((p) => p.x > 0.02)).y - ALL.heron.rig.eyes[1])).toBeLessThan(0.05);
    expect(paintedIn(ALL.heron.body, c.satchel).length).toBeGreaterThan(8);
  });

  it("lays the strap of Sylvie's satchel on her back and the dark streaks on her neck, neither of them in the air", () => {
    const { strap, streak } = FRIENDS.heron;
    const bird = without(ALL.heron.body, strap, streak);
    const about = new THREE.Vector3(0, 1.1, -0.1);
    for (const p of paintedIn(ALL.heron.body, strap)) {
      const out = p.clone().sub(about).normalize();
      const [met] = new THREE.Raycaster(about.clone().add(out), out.clone().negate()).intersectObject(bird);
      expect(p.distanceTo(about) - met.point.distanceTo(about), p.toArray().map((v) => v.toFixed(2)).join()).toBeLessThan(0.05);
    }
    for (const p of paintedIn(ALL.heron.body, streak)) {
      const [met] = new THREE.Raycaster(p.clone().setZ(p.z + 0.03), new THREE.Vector3(0, 0, -1)).intersectObject(bird);
      expect(met.distance, p.toArray().map((v) => v.toFixed(2)).join()).toBeLessThan(0.055);
    }
  });

  it("ties Lottie's apron with a blue string all the way across her front, over its stripes", () => {
    for (let x = -0.25; x <= 0.25; x += 0.025) for (const y of [0.59, 0.6, 0.61]) expect(seenAt(ALL.lobster.body, x, y), `${x.toFixed(3)}, ${y}`).toBe(FRIENDS.lobster.stripe);
  });

  it("gives Lottie two big claws at the ends of her arms, two feelers and a striped apron", () => {
    const c = FRIENDS.lobster;
    const claw = paintedIn(ALL.lobster.arm, c.claw, c.clawTip);
    expect(claw.length).toBeGreaterThan(30);
    expect(paintedIn(ALL.lobster.body, c.stripe).length).toBeGreaterThan(20);
    const above = paintedIn(ALL.lobster.body, c.feeler).filter((p) => p.y > ALL.lobster.rig.eyes[1] + 0.1);
    expect(sides(above).left).toBeGreaterThan(5);
    expect(sides(above).right).toBeGreaterThan(5);
  });

  it("wraps Winnie in her yellow scarf, under a big whiskery muzzle and a rain hat", () => {
    const c = FRIENDS.manatee;
    const eyes = ALL.manatee.rig.eyes[1];
    const [muzzle, scarf, hat] = [c.muzzle, c.scarf, c.hat].map((colour) => paintedIn(ALL.manatee.body, colour));
    expect(middle(muzzle).y).toBeLessThan(eyes);
    expect(middle(muzzle).z).toBeGreaterThan(0.1);
    expect(middle(scarf).y).toBeLessThan(middle(muzzle).y);
    expect(middle(hat).y).toBeGreaterThan(eyes);
  });

  it("sits the crown of Winnie's rain hat on its brim, none of it looking out underneath in front", () => {
    const { body, rig } = ALL.manatee;
    for (const x of [-0.1, 0, 0.1]) {
      for (let y = rig.eyes[1]; y < 1.65; y += 0.01) {
        const seen = seenAlong(body, new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1))!;
        // Yellow so low can only be the front edge of the brim, half a metre out.
        if (seen.colour === FRIENDS.manatee.hat) expect(10 - seen.distance, `${x}, ${y.toFixed(2)}`).toBeGreaterThan(0.45);
      }
    }
  });

  it("shows every one of Hector's spots, none of them under the edge of his cap", () => {
    expect(shown(ALL.seal.body, FRIENDS.seal.spot)).toBeGreaterThan(0.7);
    const cap = paintedIn(ALL.seal.body, FRIENDS.seal.jersey).filter((p) => p.y > ALL.seal.rig.eyes[1]);
    expect(Math.max(...paintedIn(ALL.seal.body, FRIENDS.seal.spot).map((p) => p.y))).toBeLessThan(Math.min(...cap.map((p) => p.y)));
  });

  it("dresses Hector in a striped jersey, blue and white by turns, and a woolly cap with a bobble", () => {
    const c = FRIENDS.seal;
    const blue = paintedIn(ALL.seal.body, c.stripe).filter((p) => p.y < ALL.seal.rig.eyes[1] - 0.15);
    // Bands one over another, with white between them.
    const heights = [...new Set(blue.map((p) => Math.round(p.y * 20)))].sort((a, b) => a - b);
    expect(heights.length).toBeGreaterThan(2);
    const top = Math.max(...corners(ALL.seal.body).map((p) => p.y));
    expect(Math.max(...paintedIn(ALL.seal.body, c.bobble).map((p) => p.y))).toBeCloseTo(top, 2);
  });

  it("stands Flora on long thin legs, with a bent beak dark at its tip, a pencil and a straw hat with a teal ribbon", () => {
    const c = FRIENDS.flamingo;
    const legs = paintedIn(ALL.flamingo.body, c.legs);
    const box = bounds(legs);
    expect(box.max.y - box.min.y).toBeGreaterThan(ALL.flamingo.height * 0.25);
    expect(middle(paintedIn(ALL.flamingo.body, c.beakTip)).y).toBeLessThan(middle(paintedIn(ALL.flamingo.body, c.beak)).y);
    for (const colour of [c.pencil, c.hat, c.ribbon]) expect(middle(paintedIn(ALL.flamingo.body, colour)).y).toBeGreaterThan(ALL.flamingo.rig.eyes[1] - 0.05);
  });

  it("paints the brim of Flora's hat straw all the way round, with none of the ribbon's colour in it", () => {
    for (let turn = 0; turn < 12; turn++) {
      const from = new THREE.Vector3(Math.sin((turn / 6) * Math.PI) * 0.36, 5, 0.04 + Math.cos((turn / 6) * Math.PI) * 0.36);
      expect(seenAlong(ALL.flamingo.body, from, new THREE.Vector3(0, -1, 0))?.colour, `${turn}`).toBe(FRIENDS.flamingo.hat);
    }
  });

  it("gives a puffling a white shine in each of its dark eyes", () => {
    const faces = facesOf(buildPuffling());
    for (const side of [-1, 1]) {
      const eye = bounds(faces.filter((face) => face.is(MILO.eye) && face.middle.x * side > 0).map((face) => face.middle));
      const shine = faces.filter((face) => face.is("#ffffff") && face.middle.x * side > 0);
      expect(shine.length, `${side}`).toBeGreaterThan(5);
      for (const { middle: on } of shine) expect(eye.clone().expandByScalar(0.01).containsPoint(on)).toBe(true);
    }
    expect(shown(buildPuffling(), "#ffffff")).toBe(1);
  });

  it("makes a puffling a small grey ball of fluff with a pale face and a beak that is still dull", () => {
    const puffling = buildPuffling();
    const c = FRIENDS.puffling;
    const box = bounds(corners(puffling));
    expect(box.max.y - box.min.y).toBeLessThan(ALL.puffin.height * 0.6);
    expect(middle(paintedIn(puffling, c.face)).z).toBeGreaterThan(0);
    expect(paintedIn(puffling, c.beak).length).toBeGreaterThan(4);
    for (const bright of [FRIENDS.puffin.beak, FRIENDS.puffin.band]) expect(paintedIn(puffling, bright)).toHaveLength(0);
    expect(reach(corners(puffling))).toBeLessThan(0.5);
  });

  it("sets a puffling's pale face well proud of its fluff, so it still shows once the puffling is drawn more simply far off", () => {
    const puffling = buildPuffling();
    const front = (colour: string) => Math.max(...paintedIn(puffling, colour).filter((corner) => corner.y > 0.4 && Math.abs(corner.x) < 0.06).map((corner) => corner.z));
    expect(front(FRIENDS.puffling.face) - front(FRIENDS.puffling.body)).toBeGreaterThan(0.012);
  });

  it("have skins that face outwards: nothing is lit from inside", () => {
    for (const [who, model] of Object.entries(ALL)) {
      const faces = facesOf(model.body);
      const about = middle(corners(model.body));
      const outward = faces.filter((f) => f.looks.x * (f.middle.x - about.x) + f.looks.z * (f.middle.z - about.z) + f.looks.y * (f.middle.y - about.y) > 0);
      expect(outward.length / faces.length, who).toBeGreaterThan(0.6);
    }
  });
});
