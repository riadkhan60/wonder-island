/** Which strokes a surface is painted with, and how they lie on it. */
import type { Surface } from "../lib/surfaces";
import type { PictureName } from "./strokePictures";

/** How one face of a thing is painted. */
export interface Coat {
  readonly picture: PictureName;
  /** How strong the strokes are, from 0 to 1. */
  readonly firm: number;
  /** The picture goes on without a break after each of so many equal parts of it, across and along: so it can begin and end at the edges of a face. */
  readonly parts?: readonly [across: number, along: number];
  /** How much one thing painted so may be lighter or darker than the next, as a share of the most there is. */
  readonly own?: number;
}

export interface Rule {
  /**
   * Which way the strokes run on the whole of a thing: the longest way of it,
   * as the grain of a board does; the way it has grown, as bark does, however
   * short a stump is cut; or straight up, as rows of stones lie level.
   */
  readonly runs: "long" | "grown" | "up";
  /** For a face so wide across the strokes and so long along them, in metres; `end` is one that cuts through the grain. */
  readonly coat: (wide: number, long: number, end: boolean) => Coat;
}

/** From this width on, in metres, a face of wood is made of boards; anything narrower is a single one. */
export const BOARDED = 0.7;
/** What is no wider and no higher than this is a single stone, such as a tooth on top of a wall, or one of an arch, however it leans: it has no joints. The foot of a tower is only a little higher, and has some. */
const [ONE_WIDE, ONE_HIGH] = [1, 0.69];

const QUIET: Coat = { picture: "brush", firm: 0.3, own: 0.5 };
const GRAIN: Coat = { picture: "grain", firm: 0.7, own: 1 };
const BOARDS: Coat = { picture: "boards", firm: 0.9, parts: [4, 0], own: 0.6 };
const BRUSH: Coat = { picture: "brush", firm: 0.6, own: 0.5 };
const PAINTED: Coat = { picture: "painted", firm: 0.75, parts: [4, 0], own: 0.3 };
const BARK: Coat = { picture: "bark", firm: 1, own: 0.6 };
const STONE: Coat = { picture: "stone", firm: 0.9, parts: [0, 4], own: 0.3 };
const ONE_STONE: Coat = { picture: "plaster", firm: 0.6, own: 0.6 };
const BRICK: Coat = { picture: "brick", firm: 0.9, parts: [8, 8], own: 0.3 };
const TILES: Coat = { picture: "tiles", firm: 0.9, parts: [8, 4], own: 0.2 };
const STRAW: Coat = { picture: "straw", firm: 0.9, own: 0.3 };
const PLASTER: Coat = { picture: "plaster", firm: 0.36 };
const CLOTH: Coat = { picture: "cloth", firm: 0.5 };

/** What is built. All else is painted from its place alone, or not at all. */
export const RULES: Readonly<Partial<Record<Surface, Rule>>> = {
  wood: { runs: "long", coat: (wide, _, end) => (end ? QUIET : wide < BOARDED ? GRAIN : BOARDS) },
  painted: { runs: "long", coat: (wide, _, end) => (end ? QUIET : wide < BOARDED ? BRUSH : PAINTED) },
  bark: { runs: "grown", coat: (_wide, _long, end) => (end ? QUIET : BARK) },
  stone: { runs: "up", coat: (wide, long) => (wide < ONE_WIDE && long < ONE_HIGH ? ONE_STONE : STONE) },
  brick: { runs: "up", coat: () => BRICK },
  tiles: { runs: "up", coat: () => TILES },
  straw: { runs: "up", coat: () => STRAW },
  plaster: { runs: "up", coat: () => PLASTER },
  cloth: { runs: "up", coat: () => CLOTH },
  cover: { runs: "up", coat: () => CLOTH },
};
