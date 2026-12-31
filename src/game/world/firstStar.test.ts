import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { createLocomotion, stepLocomotion, tuningIn } from "@/game/logic/locomotion";
import { starsInReach } from "@/game/logic/proximity";
import { solids } from "./clearance";
import type { World } from "./types";
import { ALL_WORLDS } from "./worlds";

/**
 * The first star a child catches who pushes the stick forwards where Milo
 * landed, and does nothing else: by the rules he really walks by, on the real
 * ground. The camera looks the way he does, so forwards is straight up the
 * picture. A thin post he slides round. Null when seven seconds go by.
 */
function straightAhead(world: World, { off = 0, run = false, fps = 60 } = {}): string | null {
  const { spawn } = world;
  const way = spawn.yaw + (off * Math.PI) / 180;
  const state = createLocomotion(spawn.yaw);
  const walls = [...solids(world.id), { ...world.home, reach: world.home.radius }];
  const milo = { x: spawn.x, y: world.supportHeight(spawn.x, spawn.z), z: spawn.z };
  let grounded = true;
  for (let time = 0; time < 7; time += 1 / fps) {
    const onIce = world.slippery(milo.x, milo.z);
    const step = stepLocomotion(state, { moveX: Math.sin(way), moveZ: Math.cos(way), run, jump: false, grounded, inWater: false, onIce, height: milo.y }, 1 / fps, tuningIn(world));
    milo.x += step.dx;
    milo.z += step.dz;
    for (const wall of walls) {
      const [x, z] = [milo.x - wall.x, milo.z - wall.z];
      const into = (wall.reach + PLAYER.radius) / Math.hypot(x, z);
      if (into <= 1) continue;
      milo.x = wall.x + x * into;
      milo.z = wall.z + z * into;
    }
    const ground = world.supportHeight(milo.x, milo.z);
    // He keeps to the ground on a gentle way down, as the controller holds him to it.
    grounded = milo.y + step.dy <= ground + 0.3;
    milo.y = grounded ? ground : milo.y + step.dy;
    const [caught] = starsInReach({ ...milo, y: milo.y + PLAYER.centerHeight }, world.stars, [], PLAYER.collectRadius);
    if (caught) return caught;
  }
  return null;
}

describe.each(ALL_WORLDS.map((world) => [world.name, world] as const))("%s", (_, world) => {
  it("gives a child its first star who only pushes forwards", () => {
    const first = world.stars[0].id;
    for (const run of [false, true]) for (const fps of [60, 20]) expect(straightAhead(world, { run, fps }), `run ${run}, ${fps} fps`).toBe(first);
    // A thumb is never quite straight.
    for (const off of [-4, 4]) expect(straightAhead(world, { off }), `${off} degrees off`).toBe(first);
  });
  it("hangs it clear of the signpost, whose arrows would hide it in the first picture", () => {
    const { spawn, signpost, stars } = world;
    const [dx, dz] = [signpost.x - spawn.x, signpost.z - spawn.z];
    const forwards = dx * Math.sin(spawn.yaw) + dz * Math.cos(spawn.yaw);
    const aside = Math.abs(dx * Math.cos(spawn.yaw) - dz * Math.sin(spawn.yaw));
    const before = forwards < Math.hypot(stars[0].x - spawn.x, stars[0].z - spawn.z);
    expect(before ? aside : Infinity).toBeGreaterThan(1.5);
  });
});
