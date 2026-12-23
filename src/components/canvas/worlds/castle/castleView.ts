/** What of the riding is drawn this frame, shared between the piece that runs the games and the pieces that draw, so that Milo sits exactly in Domino's saddle. */
import { newDrawnPony } from "./riding";

export const castleView = {
  /** Whether Domino is anywhere to be seen, and how she is drawn. */
  shown: false,
  domino: newDrawnPony(),
  /** When Milo last got down beside her, for the apple she is given; null when he has not. */
  thanked: null as number | null,
};
