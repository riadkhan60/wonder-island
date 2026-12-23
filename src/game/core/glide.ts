/**
 * Going from one place to another the soft way: getting going over `ease`
 * seconds, on evenly at `speed`, and slowing down over as long again. A way
 * too short for that is gone at the same pace of getting going, half of it
 * quicker and quicker and half of it slower and slower.
 */

/** How long it takes. */
export function glideTime(length: number, speed: number, ease: number): number {
  if (length <= 0) return 0;
  return length >= speed * ease ? length / speed + ease : 2 * Math.sqrt((length * ease) / speed);
}

/** How far it has got, so many seconds after it began. */
export function glideAt(after: number, length: number, speed: number, ease: number): number {
  const time = glideTime(length, speed, ease);
  if (after <= 0) return 0;
  if (after >= time) return length;
  const pull = speed / ease;
  const soft = Math.min(ease, time / 2);
  if (after <= soft) return (pull * after * after) / 2;
  if (after > time - soft) return length - (pull * (time - after) * (time - after)) / 2;
  return speed * (after - ease / 2);
}
