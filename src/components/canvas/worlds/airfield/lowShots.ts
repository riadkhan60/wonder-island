/**
 * How the three games are seen that are flown low at Skylark Airfield: Sky
 * Drawing, World Post and Photo Flight. The camera stands in the south and
 * looks steeply down, as on a map that lies on a table, so that north is up on
 * the screen and Buttercup goes where the stick points. Sky Drawing's picture
 * is seen whole, and stands still. The garden and the island are bigger than a
 * screen: there the view goes along with her, but never as far as she does, so
 * that she is at the edge of the picture when she is at the edge of her sky.
 * Nothing here knows about React.
 */
import type { ActivityGame } from "@/game/logic/activities";
import type { LowField } from "@/game/logic/lowFlight";
import { photoField } from "@/game/logic/photoFlight";
import { PLANE } from "@/game/logic/plane";
import { SKY_FIELD } from "@/game/logic/skyDrawing";
import { POST_FIELD } from "@/game/logic/worldPost";
import type { ShotRuntime } from "@/game/state/runtime";
import { BASE_HEIGHT } from "@/game/world/airfield/terrain";
import { boxOf, roomOn, screenOf, shotInto } from "../funfair/rooms";
import { MIDDLE } from "./planeRide";

export type LowGame = Extract<ActivityGame, { id: "drawing" }> | Extract<ActivityGame, { id: "posting" }> | Extract<ActivityGame, { id: "spotting" }>;
export const isLow = (game: ActivityGame): game is LowGame => game.id === "drawing" || game.id === "posting" || game.id === "spotting";

/** She is drawn so many times as big there as anywhere else, as a toy on a map: big enough for a child to see from up there which way she goes. */
export const LOW_SIZE = 1.8;

/** So steeply the camera looks down, in radians, from no nearer than this to anything. */
const LOOK = { pitch: 1.12, nearest: 12 } as const;

/** So far to either side, and so far up and down the map. */
interface Half {
  x: number;
  z: number;
}

/** What is to be seen at once of a game: so much of what lies `y` high, and how far from the middle of it she gets; without that, the picture stands still. */
interface View {
  y: number;
  wide: { shows: Half; roams?: Half };
  tall: { shows: Half; roams?: Half };
}

const VIEWS: Record<LowGame["id"], View> = {
  drawing: { y: SKY_FIELD.height, wide: { shows: { x: 24.5, z: 32 } }, tall: { shows: { x: 30.5, z: 24 } } },
  posting: { y: 0, wide: { shows: { x: 26.5, z: 26.5 }, roams: { x: 23.5, z: 21.5 } }, tall: { shows: { x: 27, z: 22 }, roams: { x: 24, z: 18 } } },
  spotting: { y: BASE_HEIGHT, wide: { shows: { x: 20, z: 19 }, roams: { x: 8, z: 6 } }, tall: { shows: { x: 20, z: 15 }, roams: { x: 8, z: 6 } } },
};

/** The sky a game is flown in. */
export const lowField = (game: LowGame): LowField => (game.id === "drawing" ? SKY_FIELD : game.id === "posting" ? POST_FIELD : photoField(game.state.round));

/** Where the camera is to be, for a screen that is so many pixels wide and high. */
export function lowShot(game: LowGame, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const screen = screenOf(width, height);
  const { y, ...views } = VIEWS[game.id];
  const { shows, roams } = views[screen === "tall" ? "tall" : "wide"];
  const field = lowField(game);
  const { plane } = game.state;
  // The middle of the picture goes the rest of the way that she does not go in it.
  const x = field.x + (roams ? (plane.x - field.x) * (1 - roams.x / field.halfX) : 0);
  const z = field.z + (roams ? (plane.z - field.z) * (1 - roams.z / field.halfZ) : 0);
  const points = boxOf({ west: x - shows.x, east: x + shows.x, low: y, high: y, north: z - shows.z, south: z + shows.z });
  if (roams) {
    const up = field.height + MIDDLE * LOW_SIZE;
    const [wing, tail] = [PLANE.wing * LOW_SIZE, 1.4 * LOW_SIZE];
    points.push(...boxOf({ west: x - roams.x - wing, east: x + roams.x + wing, low: up, high: up, north: z - roams.z - tail, south: z + roams.z + tail }));
  }
  return shotInto(points, { ...LOOK, room: roomOn("beside", screen, height, 2) }, width / height, out);
}
