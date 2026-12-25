/**
 * What the ground of Friendship Field is told of its flowers: one small sheet
 * that says how far they are open in every cell of the field, and one with the
 * picture whose colours they have. Both are laid over the whole field, and
 * whatever draws flowers reads them (see `fieldFlowers.ts`).
 *
 * When a new picture is sown all flowers close first; then the new picture is
 * painted, a few rows at a time so that nothing is held up by it; and only
 * then do flowers open again. So no flower is ever seen in the colour of the
 * other picture.
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { MEADOW, type Meadow } from "@/game/chapter/flowers";
import { BANDS, paintPicture, pictureOf } from "@/game/chapter/flowerPictures";

export const SHEET = {
  /** So many pixels the picture is wide: each covers a little over half a metre. */
  pixels: 256,
  /** So many seconds it takes until all flowers are closed; so many rows of a new picture are painted in a second; and so long they take to come back. */
  closes: 0.8,
  rows: 400,
  back: 0.5,
} as const;

/** Six bands of flowers all round a picture that is done, from so many metres from the middle to so many; and how many seconds it takes to open round the field, and to close. */
export const RAINBOW = {
  from: 80.6,
  to: 85.4,
  opens: 2.6,
  closes: 0.6,
  /** From the innermost to the outermost. */
  colours: BANDS.map((colour) => `#${colour.toString(16).padStart(6, "0")}`).reverse(),
} as const;

/** What everything that shows flowers is given: the two sheets, and how far round the rainbow is open, from 0 to 1. */
export const fieldUniforms = {
  uBloom: { value: null as THREE.Texture | null },
  uPicture: { value: null as THREE.Texture | null },
  uRainbow: { value: 0 },
};

function sheet(data: Uint8Array, pixels: number, format: THREE.PixelFormat, space: string): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, pixels, pixels, format, THREE.UnsignedByteType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = space;
  texture.needsUpdate = true;
  return texture;
}

/** How the flowers go over from one picture to the next. */
type Turn = "open" | "closes" | "paints" | "back";

export class FlowerSheets {
  readonly bloom: THREE.DataTexture;
  readonly picture: THREE.DataTexture;
  /** How far round the rainbow is open, from 0 to 1. */
  rainbow: number;
  private readonly shown = new Uint8Array(MEADOW.across * MEADOW.across);
  private readonly painted = new Uint8Array(SHEET.pixels * SHEET.pixels * 4);
  /** What was in flower when the flowers began to close. */
  private readonly before = new Uint8Array(this.shown.length);
  private turn: Turn = "open";
  /** How far it is with that, in seconds, or in rows. */
  private far = 0;
  private changes = NaN;

  /** The field as it was left: with everything in it from the first moment on. */
  constructor(
    meadow: Meadow,
    private nth: number,
  ) {
    paintPicture(pictureOf(nth), SHEET.pixels, this.painted);
    this.shown.set(meadow.bloom);
    this.changes = meadow.changes;
    this.rainbow = meadow.share >= 1 ? 1 : 0;
    this.bloom = sheet(this.shown, MEADOW.across, THREE.RedFormat, THREE.NoColorSpace);
    this.picture = sheet(this.painted, SHEET.pixels, THREE.RGBAFormat, THREE.SRGBColorSpace);
  }

  /** On to the next moment, `dt` seconds later: the how-manieth picture grows here now, and what is open of it. */
  go(meadow: Meadow, nth: number, dt: number): void {
    if (nth !== this.nth) {
      this.nth = nth;
      // Those that are closing already go on doing so.
      if (this.turn !== "closes") {
        this.before.set(this.shown);
        this.turn = "closes";
        this.far = 0;
      }
    }
    switch (this.turn) {
      case "open":
        if (meadow.changes !== this.changes) this.show(meadow.bloom, 1);
        this.changes = meadow.changes;
        break;
      case "closes":
        this.far += dt;
        this.show(this.before, smoothstep(SHEET.closes, 0, this.far));
        if (this.far >= SHEET.closes) this.next("paints");
        break;
      case "paints":
        this.paint(Math.max(1, Math.round(SHEET.rows * dt)));
        if (this.far >= SHEET.pixels) this.next("back");
        break;
      case "back":
        this.far += dt;
        this.show(meadow.bloom, smoothstep(0, SHEET.back, this.far));
        this.changes = meadow.changes;
        if (this.far >= SHEET.back) this.next("open");
        break;
    }
    const round = meadow.share >= 1 && this.turn === "open";
    this.rainbow = round ? Math.min(1, this.rainbow + dt / RAINBOW.opens) : Math.max(0, this.rainbow - dt / RAINBOW.closes);
  }

  private next(turn: Turn): void {
    this.turn = turn;
    this.far = 0;
  }

  /** Lets as much be seen of what is in flower. */
  private show(flowers: Uint8Array, share: number): void {
    for (let cell = 0; cell < flowers.length; cell++) this.shown[cell] = Math.round(flowers[cell] * share);
    this.bloom.needsUpdate = true;
  }

  /** Paints the next so many rows of the new picture, and sends no more than those to the graphics card. */
  private paint(rows: number): void {
    const to = Math.min(SHEET.pixels, this.far + rows);
    paintPicture(pictureOf(this.nth), SHEET.pixels, this.painted, this.far, to);
    const row = SHEET.pixels * 4;
    for (let i = this.far; i < to; i++) this.picture.addUpdateRange(i * row, row);
    this.picture.needsUpdate = true;
    this.far = to;
  }

  dispose(): void {
    this.bloom.dispose();
    this.picture.dispose();
  }
}
