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
