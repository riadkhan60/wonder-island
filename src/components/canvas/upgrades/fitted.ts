/** Fitting a picture to a stretch of a thing. */

/** Of where a corner is on its picture this many pictures fit in what it carries, to either side of the middle. */
export const REACH = 63;

/** How a picture is laid along one way of a face: so many pictures to a metre, from this place on. */
export interface Run {
  readonly by: number;
  readonly from: number;
}

/** Pictures are squeezed and drawn out no more than this to have whole boards or rows on a face. */
const [SQUEEZED, DRAWN_OUT] = [1.45, 0.7];

/**
 * Fits a picture of this size to a stretch from `low` to `high`, all in
 * metres: with `parts` to a picture, a whole number of those from its one end
 * to the other, beginning with the one that `skip`, from 0 to 1, falls on.
 * Without, true to size, and wherever chance has it.
 */
export function fitted(low: number, high: number, size: number, parts: number, skip: number): Run {
  const long = Math.max(1e-6, high - low);
  const most = (2 * REACH) / long;
  if (!parts) {
    const by = Math.min(1 / size, most);
    return { by, from: (low + high) / 2 - (skip - 0.5) / by };
  }
  const whole = Math.max(1, Math.round((long / size) * parts));
  const by = Math.min(SQUEEZED / size, Math.max(DRAWN_OUT / size, whole / parts / long), most);
  // As many whole pictures aside as bring the middle of it near to where the numbers begin.
  const aside = Math.floor((long * by) / 2) - Math.floor(skip * parts) / parts;
  return { by, from: low + aside / by };
}
