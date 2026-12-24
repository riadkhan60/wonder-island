import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { ACTIVITY_HOSTS, DROP_OFF, type ActivityGame } from "@/game/logic/activities";
import { planeAtHome } from "@/game/logic/airfieldSite";
import { beginGlide, glideOn, orbit, type Shot } from "@/game/logic/cameraGlide";
import { startHighLow } from "@/game/logic/highLow";
import { startLevelLoad } from "@/game/logic/levelLoad";
import { startPhotoFlight } from "@/game/logic/photoFlight";
import { startRingRace } from "@/game/logic/ringRace";
import { startSkyDrawing } from "@/game/logic/skyDrawing";
import { startWorldPost } from "@/game/logic/worldPost";
import { AIRFIELD_GAMES, type AirfieldGameId, type Point3 } from "@/game/world/types";
import { NPCS, supportHeight } from "@/game/world/airfield/layout";
import { getWorld } from "@/game/world/worlds";
import { SCREENS, seen } from "@/test/screen";
import { newShot } from "../peaks/shots";
import { isLow, lowShot } from "./lowShots";
import { flyShot } from "./planeRide";
import { isStanding, standShot } from "./standing";

const world = getWorld("airfield");
const FPS = 60;
/** Faster than this the picture whips round: half a turn in a second. */
const WHIPS = Math.PI;
const game = (id: AirfieldGameId, round: number): ActivityGame =>
  ({
    zooming: () => ({ id: "zooming", state: startRingRace(round, 5, 0) }),
    drawing: () => ({ id: "drawing", state: startSkyDrawing(round, 5, 0) }),
    posting: () => ({ id: "posting", state: startWorldPost(round, 5, 0) }),
    spotting: () => ({ id: "spotting", state: startPhotoFlight(round, 5, 0) }),
    landing: () => ({ id: "landing", state: startHighLow(round, 5, 0) }),
    balancing: () => ({ id: "balancing", state: startLevelLoad(round, 5, 0) }),
  })[id]() as ActivityGame;
/** What the camera is told to look at in a game. */
function shotOf(played: ActivityGame, wide: number, high: number): Shot {
  if (isLow(played)) return lowShot(played, wide, high, newShot());
  if (isStanding(played)) return standShot(played, wide, high, newShot());
  if (played.id !== "zooming") throw new Error(played.id);
  return flyShot(played.state.plane, played.state.plane.yaw, wide / high, newShot());
}
/** Milo as he is seen from behind on the island, wherever he is and whichever way the camera is turned. */
const following = (x: number, z: number, yaw: number, wide: number, high: number): Shot =>
  orbit({ x, y: supportHeight(x, z) + CAMERA.targetHeight, z }, yaw, CAMERA.pitch, wide < high ? CAMERA.portraitDistance : CAMERA.distance, newShot());

/** How fast the picture turns at the most, and where every frame has the camera, as it goes to Milo or with him. */
function glided(from: Shot, to: Shot, seconds: number, milo: Point3) {
  const glide = beginGlide(from, seconds, false);
  const frames = [from];
  for (let there = false; !there; ) {
    const out = newShot();
    there = glideOn(glide, to, 1 / FPS, out, milo, world);
    frames.push(out);
  }
  const way = ({ x, y, z, lookX, lookY, lookZ }: Shot) => [Math.atan2(lookX - x, lookZ - z), Math.atan2(y - lookY, Math.hypot(lookX - x, lookZ - z))];
  const most = Math.max(...frames.slice(1).map((next, i) => Math.hypot(angleDelta(way(frames[i])[0], way(next)[0]), way(next)[1] - way(frames[i])[1]))) * FPS;
  return { most, frames };
}

describe("the picture between the games and the island", () => {
  it("never whips round when a game is left and Milo is set down before its friend", () => {
    for (const id of AIRFIELD_GAMES) {
      const drop = DROP_OFF[id];
      // After the Ring Race he stays in Buttercup, and the camera behind her.
      if (!drop) { expect(id).toBe("zooming"); continue; }
      for (const [wide, high] of SCREENS) for (const round of [1, 2, 3]) {
        const { most } = glided(shotOf(game(id, round), wide, high), following(drop.x, drop.z, drop.yaw, wide, high), 1.4, { ...drop, y: supportHeight(drop.x, drop.z) + 1 });
        expect(most, `${id} ${round} on ${wide}x${high}`).toBeLessThan(WHIPS);
      }
    }
  });

  it("never whips round when a game begins, from whichever side of the friend it was asked for", () => {
    for (const id of AIRFIELD_GAMES) {
      const friend = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      for (let way = -Math.PI; way < Math.PI; way += Math.PI / 8) {
        // Beside Milo, towards the friend, as in every talk.
        const talk = orbit({ x: friend.x - Math.sin(way) * 1.2, y: friend.y + 1, z: friend.z - Math.cos(way) * 1.2 }, way + 0.55, 0.3, 7.4, newShot());
        expect(glided(talk, shotOf(game(id, 1), 844, 390), 1, friend).most, `${id} from ${way.toFixed(1)}`).toBeLessThan(WHIPS);
      }
    }
  });

  it("never whips round when he climbs into Buttercup, from wherever the camera looks at her, and he is in it all the while", () => {
    const { x, y, z, yaw } = planeAtHome();
    for (const [wide, high] of SCREENS) {
      const behind = flyShot(planeAtHome(), yaw, wide / high, newShot());
      for (let way = -Math.PI; way < Math.PI; way += Math.PI / 12) {
        // He stands at one of her wing tips, on either side.
        for (const side of [-1, 1]) {
          const milo = { x: x + Math.cos(yaw) * 2.6 * side, z: z - Math.sin(yaw) * 2.6 * side };
          const seat = { x, y: y + PLAYER.centerHeight + 1, z };
          const { most, frames } = glided(following(milo.x, milo.z, way, wide, high), behind, 1, seat);
          expect(most, `${way.toFixed(1)} on ${wide}x${high}`).toBeLessThan(WHIPS);
          for (const shot of frames) {
            const at = seen(seat, shot, wide / high);
            expect(at.far, `${way.toFixed(1)} on ${wide}x${high}`).toBeGreaterThan(2);
            // Her seat is a little way off from where he stood, and the camera looked, as he pressed the button.
            expect(Math.max(Math.abs(at.x), Math.abs(at.y)), `${way.toFixed(1)} on ${wide}x${high}`).toBeLessThan(0.75);
          }
        }
      }
    }
  });
});
