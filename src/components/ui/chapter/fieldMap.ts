/**
 * The little map of Friendship Field, worked out as so many colours: grass
 * where there are buds, and the picture itself wherever flowers are open. A
 * child sees on it what it is going to be, and where there is still to run.
 */
import { FIELD } from "@/game/chapter/fieldPlaces";
import { paintPicture, pictureOf } from "@/game/chapter/flowerPictures";
import { MEADOW, type Meadow } from "@/game/chapter/flowers";
import type { Point2 } from "@/game/world/types";
import { GRASS } from "../../canvas/chapter/fieldPalette";

/** One square of colour for every cell of flowers. */
export const MAP = { across: MEADOW.across } as const;

/** So many rows of a picture's colours are got ready in one step; and it is painted anew no sooner than so many seconds after the last time. */
const ROWS = 8;
const AGAIN = 0.2;

const [RED, GREEN, BLUE] = [1, 3, 5].map((at) => parseInt(GRASS.deep.slice(at, at + 2), 16));

export class FieldMap {
  /** Row by row from the far side of the field, four bytes for each square. */
  readonly pixels = new Uint8ClampedArray(4 * MAP.across * MAP.across);
  private readonly colours = new Uint8ClampedArray(4 * MAP.across * MAP.across);
  /** The how-manieth picture its colours are of, and how many rows of them there are. */
  private picture = -1;
  private rows = 0;
  /** What it was painted from last, and how long ago. */
  private meadow: Meadow | null = null;
  private changes = -1;
  private since = AGAIN;

  /** Moves it on by so many seconds. Says whether it is another picture than before, which is to be shown. */
  step(picture: number, meadow: Meadow, dt: number): boolean {
    if (picture !== this.picture) Object.assign(this, { picture, rows: 0, meadow: null });
    this.since += dt;
    if (this.rows < MAP.across) {
      paintPicture(pictureOf(picture), MAP.across, this.colours, this.rows, Math.min(MAP.across, this.rows + ROWS));
      this.rows += ROWS;
      return false;
    }
    if (meadow === this.meadow && (meadow.changes === this.changes || this.since < AGAIN)) return false;
    Object.assign(this, { meadow, changes: meadow.changes, since: 0 });
    this.paint(meadow.bloom);
    return true;
  }

  private paint(bloom: Uint8Array): void {
    const { pixels, colours } = this;
    for (let cell = 0, at = 0; cell < bloom.length; cell++, at += 4) {
      const open = bloom[cell] / 255;
      pixels[at] = RED + (colours[at] - RED) * open;
      pixels[at + 1] = GREEN + (colours[at + 1] - GREEN) * open;
      pixels[at + 2] = BLUE + (colours[at + 2] - BLUE) * open;
      pixels[at + 3] = 255;
    }
  }
}

/** Milo's head on the map is not to be cut off by its rim. */
const RIM = 0.42;

/** Where on the map somebody is, from its top left corner, as shares of its size. */
export function onFieldMap({ x, z }: Point2): { x: number; y: number } {
  const shrink = Math.min(1, (2 * FIELD.flowers * RIM) / Math.max(1, Math.hypot(x, z))) / (2 * FIELD.flowers);
  return { x: 0.5 + x * shrink, y: 0.5 + z * shrink };
}
