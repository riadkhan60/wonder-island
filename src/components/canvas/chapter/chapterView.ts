/** What there is to be seen of the last chapter in this picture, over the sea as at the party: everybody, their clouds, and the great cloud. Whoever runs the chapter fills it in, and the pieces that draw it do not know which of the two it is. */
import type { DrawnCloud, DrawnGreat, DrawnPuff } from "./cloudMeshes";
import type { Person } from "./crowdMeshes";

export const chapterView = {
  people: [] as readonly Person[],
  clouds: [] as readonly DrawnCloud[],
  great: null as DrawnGreat | null,
  /** The small ones under those who drift about. */
  puffs: [] as readonly DrawnPuff[],
};

/** With nobody and nothing in it, as the scene is left. */
export function clearView(): void {
  chapterView.people = [];
  chapterView.clouds = [];
  chapterView.great = null;
  chapterView.puffs = [];
}
