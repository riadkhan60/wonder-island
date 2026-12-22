/**
 * The corners of a row of prickles round a middle point: tips at `outer`,
 * the notches between them at `inner`, from one angle round to another
 * (in degrees, clockwise from 3 o'clock). `squash` flattens the ring.
 */
export function spikePoints(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  count: number,
  from: number,
  to: number,
  squash = 1,
): string {
  const points: string[] = [];
  for (let i = 0; i <= count * 2; i++) {
    const radius = i % 2 === 0 ? inner : outer;
    const angle = ((from + ((to - from) * i) / (count * 2)) * Math.PI) / 180;
    points.push(`${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius * squash).toFixed(2)}`);
  }
  return points.join(" ");
}
