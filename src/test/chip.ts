/**
 * What the graphics chip has of a list of numbers: all of it as it was when
 * the list was first drawn, and since then whatever it was sent. Tests use it
 * to see that it never draws from old numbers, and how much is sent for that.
 */
import type * as THREE from "three";

export class OnTheChip {
  readonly numbers: number[];
  private version: number;

  constructor(private readonly list: THREE.BufferAttribute) {
    this.numbers = Array.from(list.array);
    this.version = list.version;
  }

  /** Draws a picture, and says how many numbers had to be sent for it. */
  draw(): number {
    const { list, numbers } = this;
    if (list.version === this.version) return 0;
    this.version = list.version;
    const parts = list.updateRanges.length > 0 ? list.updateRanges : [{ start: 0, count: list.array.length }];
    let sent = 0;
    for (const { start, count } of parts) {
      for (let i = start; i < start + count; i++) numbers[i] = list.array[i];
      sent += count;
    }
    list.clearUpdateRanges();
    return sent;
  }
}

/**
 * What the graphics chip has of a picture that is made of numbers: nothing
 * before it is first drawn, and nothing again when a phone has taken the
 * graphics away. If parts of it were named, three sends no more than those,
 * even where the chip has nothing else of it.
 */
export class PictureOnTheChip {
  numbers: number[] = [];
  private version = 0;

  constructor(private readonly picture: THREE.DataTexture) {}

  /** Draws with it, and says how many numbers had to be sent for that. */
  draw(): number {
    const { picture } = this;
    const from = picture.image.data as unknown as ArrayLike<number>;
    if (picture.version === this.version) return 0;
    this.version = picture.version;
    if (this.numbers.length === 0) this.numbers = new Array<number>(from.length).fill(0);
    const parts = picture.updateRanges.length > 0 ? picture.updateRanges : [{ start: 0, count: from.length }];
    let sent = 0;
    for (const { start, count } of parts) {
      for (let i = start; i < start + count; i++) this.numbers[i] = from[i];
      sent += count;
    }
    picture.clearUpdateRanges();
    picture.onUpdate?.(picture);
    return sent;
  }

  /** The graphics are taken away, and given back empty. */
  lose(canvas: EventTarget): void {
    this.numbers = [];
    this.version = 0;
    canvas.dispatchEvent(new Event("webglcontextrestored"));
  }
}
