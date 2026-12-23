import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { lerp } from "@/game/core/math";
import { BUBBLE, bubbleAt, comeDown, rideLength, startBubble, tickBubble, type BubbleRide, type BubbleStopId } from "@/game/logic/bubbleRide";
import { ARCHES, BANNER_TOWER, BUBBLE_POOL, BUBBLE_STOPS, DEN, supportHeight, tallRounds } from "@/game/world/castle/layout";
import { CASTLE, CORNER_TOWERS, GATE_TOWERS, LIBRARY_SITE, SPAWN, TALL } from "@/game/world/castle/sites";
import { terrainHeight } from "@/game/world/castle/terrain";
import { corners, triangles } from "@/test/models";
import { sharedUniforms } from "../../lib/materials";
import { newShot } from "../peaks/shots";
import { FILM, FLOAT_SHOT, SMALL, SUDS_FROM, bubbleShot, drawBubbles, floating, newBubbles, newFloatEye, type Ball } from "./bubbleView";
import { SIZES } from "./castleModels";
import { LANDMARK_PIECES, hoopYaw } from "./landmarks";
import { BubbleField, getSoapMaterial } from "./soap";

const STARTS = BUBBLE_STOPS.map((s) => s.id);
const nobody = { x: 0, z: 60 };
const hoop = (id: BubbleStopId) => BUBBLE_STOPS.find((s) => s.id === id)!;
/** A whole ride, frame by frame, with everything that is drawn of it for whoever is there to see it: the three films first, in the order of the hoops, and then the bubble Milo is in. */
function float(from: BubbleStopId, { fps = 60, down = false, still = false } = {}) {
  const bubbles = newBubbles();
  let ride: BubbleRide = startBubble(from, 0);
  if (down) ride = comeDown(ride);
  const frames: { ride: BubbleRide | null; balls: Ball[]; time: number; there: number[] }[] = [];
  const see = (now: BubbleRide | null, time: number) => {
    const balls = drawBubbles(bubbles, { ride: now, time, dt: 1 / fps, milo: nobody, eye: now ? bubbleAt(now) : hoop(frames.length ? ride.to : from), still }).map((b) => ({ ...b }));
    frames.push({ ride: now, balls, time, there: bubbles.films.map((film) => film.size) });
  };
  see(null, 0);
  let time = 0;
  for (let over = false; !over && time < 60; ) {
    see(ride, time);
    time += 1 / fps;
    const step = tickBubble(ride, time);
    ride = step.ride;
    over = step.over;
  }
  for (let i = 0; i < fps * 3; i++) see(null, (time += 1 / fps));
  return frames;
}
const films = (balls: readonly Ball[]) => balls.slice(0, 3);

describe("the films in the hoops", () => {
  it("are three, each in the middle of its hoop and looking the way that does, inside the ring and as thin as a film", () => {
    BUBBLE_STOPS.forEach((stop, i) => {
      const film = float(stop.id)[0].balls[i];
      expect(film.x).toBe(stop.x);
      expect(film.z).toBe(stop.z);
      expect(film.y).toBeCloseTo(stop.y + BUBBLE.low + BUBBLE.middle, 5);
      expect(film.yaw).toBeCloseTo(hoopYaw(stop), 5);
      expect(film.wide).toBeGreaterThan(1.3);
      expect(film.wide).toBeLessThan(1.45);
      expect(film.deep).toBeLessThan(0.3);
    });
    // The ring is really there: something of the hoop stands just outside the film, all the way round.
    const ring = Object.values(LANDMARK_PIECES).flatMap((build) => corners(build()));
    for (const stop of BUBBLE_STOPS) {
      const near = ring.filter((p) => Math.hypot(p.x - stop.x, p.z - stop.z) < 1.7);
      for (let turn = 0; turn < 8; turn++) {
        const angle = (turn / 8) * Math.PI * 2;
        const [across, up] = [Math.cos(angle) * 1.45, Math.sin(angle) * 1.45];
        const at = new THREE.Vector3(stop.x + Math.cos(hoopYaw(stop)) * across, stop.y + BUBBLE.low + BUBBLE.middle + up, stop.z - Math.sin(hoopYaw(stop)) * across);
        expect(Math.min(...near.map((p) => p.distanceTo(at))), `${stop.id} ${turn}`).toBeLessThan(0.3);
      }
    }
  });

  it("are seen from near by, coming up in their rings as one gets nearer, and not from the drive", () => {
    const from = (far: number) => drawBubbles(newBubbles(), { ride: null, time: 0, dt: 0, milo: nobody, eye: { x: BUBBLE_STOPS[2].x - far, z: BUBBLE_STOPS[2].z }, still: true })[2].wide;
    expect(from(FILM.from + 1)).toBe(0);
    expect(from(FILM.from - 4)).toBeGreaterThan(0.2);
    expect(from(FILM.from - 4)).toBeLessThan(1.2);
    expect(from(40)).toBeCloseTo(FILM.wide, 5);
    // Where a child begins, behind Milo at the end of the drive, there is nothing of them to draw.
    for (const stop of BUBBLE_STOPS) expect(Math.hypot(stop.x - SPAWN.x, stop.z - SPAWN.z)).toBeGreaterThan(FILM.from);
    expect(drawBubbles(newBubbles(), { ride: null, time: 0, dt: 0, milo: SPAWN, eye: SPAWN, still: true }).every((b) => b.wide === 0)).toBe(true);
  });

  it("swell towards Milo when he comes to one, and lie flat again when he goes", () => {
    const bubbles = newBubbles();
    const see = (milo: { x: number; z: number }, seconds: number) => {
      let last: Ball[] = [];
      for (let i = 0; i < seconds * 60; i++) last = [...drawBubbles(bubbles, { ride: null, time: i / 60, dt: 1 / 60, milo, eye: hoop("den"), still: false })];
      return last.map((b) => b.deep);
    };
    const [flat] = see(nobody, 1);
    const near = see(BUBBLE_STOPS[0].stand, 2);
    expect(near[0]).toBeGreaterThan(flat * 1.8);
    expect(drawBubbles(bubbles, { ride: null, time: 0, dt: 0, milo: nobody, eye: hoop("courtyard"), still: true })[1].deep).toBeLessThan(flat * 1.3);
    expect(near[0]).toBeLessThan(0.8);
    // A few steps away it is flat again already.
    expect(see({ x: BUBBLE_STOPS[0].x, z: BUBBLE_STOPS[0].z - 4 }, 2)[0]).toBeLessThan(flat * 1.1);
  });

  it("become the bubble as he gets in, and there is a new one only once that has risen out of the hoop", () => {
    for (const from of STARTS) {
      const own = STARTS.indexOf(from);
      const frames = float(from);
      const first = frames.findIndex((f) => f.ride);
      expect(films(frames[first].balls)[own].wide).toBeLessThan(0.02);
      const ball = frames[first].balls[3];
      expect(ball.x).toBeCloseTo(BUBBLE_STOPS[own].x, 1);
      expect(ball.y).toBeCloseTo(BUBBLE_STOPS[own].y + BUBBLE.low + BUBBLE.middle, 1);
      // From a film to a ball in about a second, and never all at once.
      expect(ball.deep).toBeLessThan(0.5);
      const deep = frames.filter((f) => f.ride).map((f) => f.balls[3].deep);
      expect(deep[75]).toBeGreaterThan(BUBBLE.radius * 0.9);
      for (let i = 1; i < 80; i++) expect(deep[i] - deep[i - 1]).toBeLessThan(0.08);
      for (const { ride, there } of frames) {
        if (ride && ride.along < 6) expect(there[own]).toBeLessThan(0.05);
        if (ride && ride.along > 20) expect(there[own]).toBeGreaterThan(0.97);
      }
    }
  });

  it("never have the bubble float through one: they give way before it comes, and are back when it has gone", () => {
    for (const from of STARTS)
      for (const down of [false, true]) {
        const frames = float(from, { down });
        for (const { ride, balls } of frames) {
          if (!ride) continue;
          const ball = balls[3];
          for (const film of films(balls)) if (film.wide > 0.05) expect(Math.hypot(film.x - ball.x, film.y - ball.y, film.z - ball.z), `${from} at ${ride.along.toFixed(1)}`).toBeGreaterThan(BUBBLE.radius + film.wide * 0.6);
        }
        // Three seconds after he has got out all three are there again.
        for (const size of frames[frames.length - 1].there) expect(size).toBeGreaterThan(0.97);
      }
  });
});

describe("the bubble Milo floats in", () => {
  it("holds all of him, from his feet to the tips of his ears, however it wobbles", () => {
    for (const { ride, balls, time } of float("den")) {
      if (!ride || ride.along < 3) continue;
      const feet = floating(ride, time);
      const ball = balls[3];
      for (const [out, up] of [[0.3, 0.02], [PLAYER.radius, 0.5], [0.3, 1.25], [0.16, 1.7]]) {
        const y = feet.y + up - ball.y;
        const inside = Math.hypot(Math.hypot(feet.x - ball.x, feet.z - ball.z) + out, y);
        expect(inside, `${up} m up`).toBeLessThan(Math.min(ball.wide, ball.high, ball.deep));
      }
    }
  });

  it("bobs a little on the wind, with him standing in it, and not at all in a hoop or for whoever wants less motion", () => {
    let most = 0;
    for (const { ride, balls, time } of float("den")) {
      if (!ride) continue;
      const [calm, feet] = [bubbleAt(ride), floating(ride, time)];
      expect(balls[3].y - feet.y).toBeCloseTo(BUBBLE.middle, 6);
      expect([balls[3].x, balls[3].z, feet.x, feet.z, feet.yaw]).toEqual([calm.x, calm.z, calm.x, calm.z, calm.yaw]);
      most = Math.max(most, Math.abs(feet.y - calm.y));
      if (Math.min(ride.along, rideLength("den", "maze") - ride.along) < 2) expect(feet.y).toBe(calm.y);
      expect(floating(ride, time, true)).toEqual(calm);
    }
    expect(most).toBeGreaterThan(0.06);
    expect(most).toBeLessThan(0.15);
  });

  it("wobbles a little, as big in all as it was, and holds its shape for whoever wants less motion", () => {
    const shapes = (still: boolean) => float("den", { still }).filter((f) => f.ride && f.ride.along > 5 && f.ride.along < 150).map((f) => f.balls[3]);
    const lively = shapes(false);
    const high = lively.map((b) => b.high / BUBBLE.radius);
    expect(Math.max(...high)).toBeGreaterThan(1.015);
    expect(Math.min(...high)).toBeLessThan(0.985);
    for (const b of lively) {
      expect(Math.abs(b.high / BUBBLE.radius - 1)).toBeLessThan(0.05);
      expect((b.wide * b.high * b.deep) / BUBBLE.radius ** 3).toBeCloseTo(1, 1);
    }
    for (const b of shapes(true)) for (const size of [b.wide, b.high, b.deep]) expect(size).toBeCloseTo(BUBBLE.radius, 2);
  });
});

describe("the small bubbles over the pool", () => {
  const seen = (time: number, eye: { x: number; z: number } = BUBBLE_POOL, still = false) => drawBubbles(newBubbles(), { ride: null, time, dt: 0, milo: nobody, eye, still }).slice(3);

  it("rise from the suds, grow as they leave them, and are gone at the top, always a handful of them", () => {
    for (let time = 0; time < 40; time += 0.35) {
      const small = seen(time);
      expect(small.length).toBeLessThanOrEqual(SMALL.count);
      expect(small.filter((b) => b.wide > 0.05).length).toBeGreaterThan(SMALL.count / 2);
      for (const b of small) {
        expect(b.wide).toBeLessThan(0.45);
        expect(b.y).toBeGreaterThan(BUBBLE_POOL.y);
        expect(b.y).toBeLessThan(BUBBLE_POOL.y + SMALL.up + 0.6);
        expect(Math.hypot(b.x - BUBBLE_POOL.x, b.z - BUBBLE_POOL.z)).toBeLessThan(BUBBLE_POOL.radius + 1.6);
        // Low down it is still over the pool, and at the top it has all but gone.
        if (b.y < BUBBLE_POOL.y + 0.8) expect(Math.hypot(b.x - BUBBLE_POOL.x, b.z - BUBBLE_POOL.z)).toBeLessThan(BUBBLE_POOL.radius);
      }
    }
  });

  it("move without a jump, but for one that begins again when it is too small to be seen", () => {
    let before = seen(0);
    for (let time = 1 / 60; time < 25; time += 1 / 60) {
      const now = seen(time);
      now.forEach((b, i) => {
        const was = before[i];
        expect(Math.abs(b.wide - was.wide)).toBeLessThan(0.05);
        if (Math.min(b.wide, was.wide) < 0.03) return;
        expect(Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z)).toBeLessThan(0.05);
      });
      before = now;
    }
  });

  it("are only drawn from near by, and hang still for whoever wants less motion", () => {
    expect(seen(3, { x: BUBBLE_POOL.x + SUDS_FROM + 1, z: BUBBLE_POOL.z })).toHaveLength(0);
    expect(seen(3, BUBBLE_POOL, true)).toEqual(seen(9, BUBBLE_POOL, true));
  });
});

describe("what the bubbles are made of", () => {
  it("is seen through and hides nothing behind it, comes out of the mist like everything else, and can be drawn many at a time", () => {
    const soap = getSoapMaterial();
    expect(soap).toBe(getSoapMaterial());
    expect(soap.transparent).toBe(true);
    expect(soap.depthWrite).toBe(false);
    expect(soap.fog).toBe(true);
    for (const name of ["fogColor", "uTime"]) expect(soap.uniforms).toHaveProperty(name);
    expect(soap.vertexShader).toContain("instanceMatrix");
    // Its own clock, so that its colours can hold still for whoever wants less motion.
    expect(soap.uniforms.uTime).not.toBe(sharedUniforms.uTime);
  });

  it("puts each bubble where it is, as big as it is, and leaves out those that are not there", () => {
    const field = new BubbleField();
    const balls = [
      { x: 1, y: 2, z: 3, yaw: Math.PI / 2, wide: 1.4, high: 1.5, deep: 0.2 },
      { x: 9, y: 9, z: 9, yaw: 0, wide: 0, high: 0, deep: 0 },
      { x: -4, y: 5, z: 6, yaw: 0, wide: 0.3, high: 0.3, deep: 0.3 },
    ];
    field.draw(balls, 3);
    expect(field.mesh.count).toBe(2);
    expect(field.mesh.visible).toBe(true);
    const at = new THREE.Matrix4();
    const [place, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    field.mesh.getMatrixAt(0, at);
    at.decompose(place, turn, size);
    expect(place.toArray()).toEqual([1, 2, 3]);
    expect(size.x).toBeCloseTo(1.4, 5);
    expect(size.y).toBeCloseTo(1.5, 5);
    expect(size.z).toBeCloseTo(0.2, 5);
    // What is its front looks along +x after a quarter turn.
    expect(new THREE.Vector3(0, 0, 1).applyQuaternion(turn).x).toBeCloseTo(1, 5);
    field.mesh.getMatrixAt(1, at);
    expect(new THREE.Vector3().setFromMatrixPosition(at).toArray()).toEqual([-4, 5, 6]);
    field.draw([balls[1]], 4);
    expect(field.mesh.visible).toBe(false);
    // Room for the three films, the bubble Milo is in and the small ones, and a ball that is not dear to draw.
    expect(BubbleField.ROOM).toBeGreaterThanOrEqual(3 + 1 + SMALL.count);
    expect(triangles(field.mesh.geometry)).toBeLessThan(900);
    field.dispose();
  });
});

describe("the camera behind the bubble", () => {
  const SCREENS = [[1280, 720], [844, 390], [390, 664], [360, 640]] as const;
  const walls = tallRounds();

  it("keeps the whole bubble in the picture, with the way ahead over it and the ground he floats over in sight", () => {
    for (const from of STARTS)
      for (const down of [false, true]) {
        const eye = newFloatEye();
        const shot = newShot();
        for (const { ride } of float(from, { down })) {
          if (!ride) continue;
          const at = bubbleAt(ride);
          bubbleShot(at, eye, 1 / 60, shot);
          for (const [width, height] of SCREENS) {
            const camera = new THREE.PerspectiveCamera(viewAngle(width / height), width / height, 0.1, 400);
            camera.position.set(shot.x, shot.y, shot.z);
            camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
            camera.updateMatrixWorld();
            const middle = new THREE.Vector3(at.x, at.y + BUBBLE.middle, at.z);
            const away = middle.distanceTo(camera.position);
            const seen = middle.clone().project(camera);
            const half = Math.tan((camera.fov * Math.PI) / 360);
            const reach = BUBBLE.radius / Math.sqrt(away * away - BUBBLE.radius ** 2) / half;
            const where = `${from} at ${ride.along.toFixed(0)} on ${width}×${height}`;
            expect(Math.abs(seen.x) + reach / camera.aspect, where).toBeLessThan(0.98);
            expect(seen.y - reach, where).toBeGreaterThan(-0.86);
            expect(seen.y + reach, where).toBeLessThan(0.62);
            if (at.y < BUBBLE.high - 0.1) continue;
            const below = new THREE.Vector3(at.x + Math.sin(at.yaw) * 14, terrainHeight(0, 0), at.z + Math.cos(at.yaw) * 14).project(camera);
            expect(below.y, `${where}: the ground before him`).toBeGreaterThan(-0.95);
          }
        }
      }
  });

  it("is never inside a wall, a tower or an arch, nor in the bubble, and stays over the ground", () => {
    const arches = ARCHES.flatMap((arch) => arch.posts.map((post) => ({ x: post.x, z: post.z, reach: 0.4 })));
    for (const from of STARTS)
      for (const down of [false, true]) {
        const eye = newFloatEye();
        const shot = newShot();
        for (const { ride } of float(from, { down })) {
          if (!ride) continue;
          const at = bubbleAt(ride);
          bubbleShot(at, eye, 1 / 60, shot);
          const where = `${from} at ${ride.along.toFixed(1)}: ${shot.x.toFixed(1)}, ${shot.y.toFixed(1)}, ${shot.z.toFixed(1)}`;
          expect(Math.hypot(shot.x - at.x, shot.y - at.y - BUBBLE.middle, shot.z - at.z), where).toBeGreaterThan(BUBBLE.radius + 1);
          expect(shot.y, where).toBeGreaterThan(supportHeight(shot.x, shot.z) + 1.5);
          if (shot.y < FLOAT_SHOT.clearOf) for (const w of [...walls, ...arches]) expect(Math.hypot(shot.x - w.x, shot.z - w.z), where).toBeGreaterThan(w.reach + 0.25);
        }
      }
  });

  it("has nothing between it and the bubble: no tower, gatehouse, wall or roof, whatever its height", () => {
    const floor = terrainHeight(0, 0);
    // How far the roofs come out over the towers.
    const eaves = 0.4;
    const standing = [
      ...CORNER_TOWERS.map((t, i) => ({ name: `corner tower ${i}`, x: t.x, z: t.z, reach: t.radius + eaves, top: floor + TALL.corners[i] })),
      ...GATE_TOWERS.map((t) => ({ name: "gate tower", x: t.x, z: t.z, reach: t.radius + eaves, top: floor + TALL.gate })),
      // The wall over the gate, between its towers.
      ...[-2.4, -1.2, 0, 1.2, 2.4].map((x) => ({ name: "gatehouse", x, z: GATE_TOWERS[0].z, reach: SIZES.gate.deep + 0.3, top: floor + SIZES.gate.arch + 0.5 })),
      { name: "library", x: LIBRARY_SITE.x, z: LIBRARY_SITE.z, reach: LIBRARY_SITE.radius, top: floor + TALL.library },
      { name: "banner tower", x: BANNER_TOWER.x, z: BANNER_TOWER.z, reach: BANNER_TOWER.radius + eaves, top: floor + TALL.banner },
      { name: "den", x: DEN.x, z: DEN.z, reach: DEN.radius, top: DEN.y + TALL.den },
      ...walls.filter((w) => Math.min(Math.abs(w.x - CASTLE.west), Math.abs(w.x - CASTLE.east), Math.abs(w.z - CASTLE.south)) < 0.6).map((w) => ({ name: "wall", ...w, top: floor + CASTLE.high + 0.5 })),
    ];
    // Whatever does not stand in this list is lower than where the camera stops minding walls.
    expect(FLOAT_SHOT.clearOf).toBeGreaterThan(floor + Math.max(TALL.gate, TALL.hall, TALL.banner, TALL.den, TALL.stables) + 1);
    for (const from of STARTS)
      for (const down of [false, true]) {
        const eye = newFloatEye();
        const shot = newShot();
        for (const { ride } of float(from, { fps: 30, down })) {
          if (!ride) continue;
          const at = bubbleAt(ride);
          bubbleShot(at, eye, 1 / 30, shot);
          for (let share = 0; share <= 0.8; share += 0.1) {
            const [x, y, z] = [lerp(shot.x, at.x, share), lerp(shot.y, at.y + BUBBLE.middle, share), lerp(shot.z, at.z, share)];
            for (const t of standing) if (y < t.top + 0.3) expect(Math.hypot(x - t.x, z - t.z), `${from} at ${ride.along.toFixed(1)}: ${t.name}`).toBeGreaterThan(t.reach + 0.2);
          }
        }
      }
  });

  it("goes smoothly, and turns slowly", () => {
    for (const from of STARTS) {
      const eye = newFloatEye();
      let before: ReturnType<typeof newShot> | null = null;
      for (const { ride } of float(from)) {
        if (!ride) continue;
        const shot = bubbleShot(bubbleAt(ride), eye, 1 / 60, newShot());
        if (before) {
          expect(Math.hypot(shot.x - before.x, shot.y - before.y, shot.z - before.z) * 60, `${from} at ${ride.along.toFixed(1)}`).toBeLessThan(13);
          const turn = Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z) - Math.atan2(before.lookX - before.x, before.lookZ - before.z);
          expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 60).toBeLessThan(0.8);
        }
        before = shot;
      }
      expect(rideLength(from, startBubble(from, 0).to)).toBeGreaterThan(80);
    }
  });
});
