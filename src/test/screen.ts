/** Where things are on the screen of a player, for tests of what a camera shows. */

/** The screens a game is looked at on: a wide one, two phones on their side, two phones and a tablet held upright. */
export const SCREENS = [[1280, 720], [844, 390], [640, 360], [360, 640], [390, 664], [768, 1024]] as const;

/** Where a point is on the screen: from -1 to 1 across it, and up it; and how far it is from the camera, straight ahead. (It is held against the camera that draws the picture in `canvas/lib/onScreen.test.ts`.) */
export { onScreen as seen } from "@/game/logic/onScreen";
