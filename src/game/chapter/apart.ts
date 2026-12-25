/**
 * Keeps a crowd from standing in each other. Whoever is too near somebody is
 * pushed off a little, and so is the other one, the smaller of the two more.
 * Only those in the squares next to one's own are looked at, so that two
 * hundred of them cost next to nothing, many times a second on a phone.
 */

/** How far from the middle of the field anybody can be; whoever is further off is looked for at its edge. */
const REACH = 96;

export class Apart {
  /** The first one in each square, and after each of them the next one in the same square. */
  private readonly first: Int32Array;
  private readonly next: Int32Array;
  private readonly square: number;
  private readonly wide: number;
  /** How much each of them weighs against another. */
  private readonly weight: Float64Array;

  constructor(private readonly radius: ArrayLike<number>) {
    let most = 0;
    for (let i = 0; i < radius.length; i++) most = Math.max(most, radius[i]);
    this.square = 2 * most;
    this.wide = Math.ceil((2 * REACH) / this.square) + 2;
    this.first = new Int32Array(this.wide * this.wide);
    this.next = new Int32Array(radius.length);
    this.weight = Float64Array.from({ length: radius.length }, (_, i) => radius[i] ** 2);
  }

  /** Never one of the outermost squares, so that every square has neighbours. */
  private at(place: number): number {
    return Math.max(1, Math.min(this.wide - 2, 1 + Math.floor((place + REACH) / this.square)));
  }

  /**
   * Once round for everybody: whoever overlaps goes `share` of what is
   * missing. `slim` tells how much of their width each of them takes up just
   * now: less than 1 for somebody who squeezes past the others, and 0 for
   * whoever is not there at all.
   */
  push(x: Float64Array, z: Float64Array, share: number, slim?: Float64Array): void {
    const { first, next, wide, radius, weight } = this;
    first.fill(-1);
    for (let i = 0; i < radius.length; i++) {
      const mineIs = slim ? radius[i] * slim[i] : radius[i];
      if (mineIs === 0) continue;
      const [column, row] = [this.at(x[i]), this.at(z[i])];
      for (let c = column - 1; c <= column + 1; c++) {
        for (let r = row - 1; r <= row + 1; r++) {
          for (let j = first[c * wide + r]; j >= 0; j = next[j]) {
            const room = mineIs + (slim ? radius[j] * slim[j] : radius[j]);
            let dx = x[i] - x[j];
            let dz = z[i] - z[j];
            const far2 = dx * dx + dz * dz;
            if (far2 >= room * room) continue;
            let far = Math.sqrt(far2);
            if (far < 1e-6) {
              // On one spot: each to a side of their own.
              dx = Math.cos(i);
              dz = Math.sin(i);
              far = 1;
              x[i] += 1e-4 * dx;
              z[i] += 1e-4 * dz;
            }
            const push = (share * (room - Math.min(far, room))) / far;
            const mine = weight[j] / (weight[i] + weight[j]);
            x[i] += dx * push * mine;
            z[i] += dz * push * mine;
            x[j] -= dx * push * (1 - mine);
            z[j] -= dz * push * (1 - mine);
          }
        }
      }
      const square = this.at(x[i]) * wide + this.at(z[i]);
      next[i] = first[square];
      first[square] = i;
    }
  }
}
