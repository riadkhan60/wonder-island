/**
 * When a child at the wheel could do with a word or a light. Driving about is
 * playing, and nobody is hurried on the way: the quiet clocks of the driving
 * games count only while the vehicle stands, or goes away from where it is
 * wanted.
 */

/** Slower than this, in metres per second, a vehicle is as good as standing. */
const CREEP = 1;

/** Whether a vehicle gets its driver anywhere: it moves, and not away from `goal`, where there is one. */
export function onItsWay(kart: { x: number; z: number; yaw: number; speed: number }, goal: { x: number; z: number } | null = null): boolean {
  if (Math.abs(kart.speed) < CREEP) return false;
  if (!goal) return true;
  // How much of its speed takes it nearer.
  return ((goal.x - kart.x) * Math.sin(kart.yaw) + (goal.z - kart.z) * Math.cos(kart.yaw)) * kart.speed >= 0;
}
