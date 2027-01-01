/**
 * What things are made of. The colours of every island have names, and most
 * of the names say it: a plank, a roof, a leaf, a lamp. At its end each palette
 * tells it here, and whatever is painted in one of these colours remembers it,
 * corner by corner (the attribute `made`, see `geometry.ts`). So the new look
 * can give wood its grain, let the sun through a leaf and have a lamp shine,
 * without any model having to say so. The old look never asks.
 */

/** Everything there is to be made of. The order is that of the numbers the corners carry: 0 is nothing in particular. */
export const SURFACES = [
  "nothing",
  /** Bare boards, posts and crates. */
  "wood",
  /** Boards under paint: doors, boats, carriages. */
  "painted",
  /** Trunks. */
  "bark",
  /** Rock as it grew: cliffs, boulders, pebbles. */
  "rock",
  /** Stone that was cut and laid: walls, quays, paving. */
  "stone",
  "brick",
  /** Roofs of tiles, slates or shingles. */
  "tiles",
  /** Thatch, hay, wicker, ropes and nests. */
  "straw",
  /** Smooth painted walls. */
  "plaster",
  /** Cloth that hangs or is stretched, and has the light at its back: sails, tents, flags, banners. */
  "cloth",
  "metal",
  /** A leaf with a shape of its own: fronds, ferns, lily pads, stalks. */
  "leaf",
  /** Many leaves drawn as one lump: the crowns of trees, bushes and hedges... */
  "crown",
  /** ...and the same with needles. */
  "needle",
  "petal",
  /** What stands up thin and by itself: grass and corn. */
  "blade",
  "moss",
  "snow",
  "sand",
  "earth",
  /** Lanterns and parcels. */
  "paper",
  /** What shines: lamps, lit windows, the light in a lighthouse. */
  "lamp",
  /** What glitters from inside. */
  "crystal",
  /** Cloth round something solid: cushions, sacks, the covers of books. */
  "cover",
] as const;

/** The number a corner carries for its surface may hold something else as well, in steps of this. */
export const SURFACE_ROOM = 32;

export type Surface = Exclude<(typeof SURFACES)[number], "nothing">;

/** One colour, or any list or group of them. */
type Swatches = string | readonly Swatches[] | { readonly [name: string]: Swatches };

const known = new Map<string, number>();

/** The colours that were said to be two different things: a slip in a palette, which a test looks for. */
export const clashing: string[] = [];

function tell(colors: Swatches, id: number): void {
  if (typeof colors !== "string") {
    for (const each of Object.values(colors)) tell(each as Swatches, id);
    return;
  }
  const before = known.get(colors);
  if (before === undefined) known.set(colors, id);
  else if (before !== id) clashing.push(`${colors}: ${SURFACES[before]} and ${SURFACES[id]}`);
}

/** Says what each of these colours stands for, on every island. */
export function surfaces(of: { readonly [surface in Surface]?: Swatches }): void {
  for (const [surface, colors] of Object.entries(of)) tell(colors, SURFACES.indexOf(surface as Surface));
}

/**
 * The number of what a colour stands for, or 0. Only a colour given the way
 * the palettes give it is known: the islands share this list, so where one of
 * them uses another's colour for something else, it writes it in capitals,
 * which is the same colour and stands for nothing.
 */
export function surfaceOf(color: unknown): number {
  return (typeof color === "string" && known.get(color)) || 0;
}
