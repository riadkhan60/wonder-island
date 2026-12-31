/** What of the riding is drawn this frame, shared between the piece that runs the games and the pieces that draw, so that Milo sits exactly in Domino's saddle. */
import type { CastleFriendId } from "@/game/world/castle/layout";
import { newDrawnPony, type DrawnPony } from "./riding";

export const castleView = {
  /** Whether Domino is anywhere to be seen, and how she is drawn. */
  shown: false,
  domino: newDrawnPony(),
  /** The friends' ponies as they are drawn while a race is on; null the rest of the time. */
  riders: null as ReadonlyMap<CastleFriendId, DrawnPony> | null,
  /** When Milo last got down beside her, for the apple she is given; null when he has not. */
  thanked: null as number | null,
};
