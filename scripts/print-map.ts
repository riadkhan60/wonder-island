/**
 * Level-design helper: prints an ASCII map of a world and its steepest
 * walkable slopes.   pnpm tsx scripts/print-map.ts [forest|snow|beach|meadow|valley|savanna|jungle]
 */
import { slopeDegrees } from "../src/game/world/heights";
import { getWorld, isWorldId } from "../src/game/world/worlds";

const id = process.argv[2] ?? "forest";
if (!isWorldId(id)) throw new Error(`No such world: ${id}`);
const world = getWorld(id);

const marks = new Map<string, string>();
const mark = (x: number, z: number, ch: string) => marks.set(`${Math.round(x / 2)},${Math.round(z / 2)}`, ch);
for (const s of world.stars) mark(s.x, s.z, "*");
for (const g of world.hunt?.items ?? []) mark(g.x, g.z, "g");
for (const l of world.mission.littleOnes) mark(l.x, l.z, "c");
for (const b of world.bouncers) mark(b.x, b.z, "B");
for (const s of world.steps) mark(s.x, s.z, "=");
for (const n of world.npcs) mark(n.x, n.z, n.id[0].toUpperCase());
mark(world.home.x, world.home.z, "H");
mark(world.balloon.x, world.balloon.z, "Q");
mark(world.spawn.x, world.spawn.z, "S");

// Wide enough for the whole island: Dino Valley is about twice the size of the others.
let reach = 0;
for (let a = 0; a < 360; a += 5) reach = Math.max(reach, world.coastRadius((a * Math.PI) / 180));
const edge = Math.ceil((reach + 4) / 2) * 2;

let out = "";
for (let z = -edge; z <= edge; z += 2) {
  for (let x = -edge; x <= edge; x += 2) {
    const m = marks.get(`${x / 2},${z / 2}`);
    if (m) { out += m; continue; }
    const h = world.terrainHeight(x, z);
    const onPath = h > 0.3 && world.pathDistance(x, z) < 1;
    out += onPath ? ":" : world.slippery(x, z) ? "o" : h < -0.75 ? " " : h < 0 ? "~" : h < 0.6 ? "." : h < 2.2 ? "-" : h < 3.5 ? "+" : h < 5 ? "x" : "#";
  }
  out += "\n";
}
console.log(out);

const steep: { x: number; z: number; s: number; h: number }[] = [];
for (let x = -edge; x <= edge; x++) for (let z = -edge; z <= edge; z++) {
  const h = world.terrainHeight(x, z);
  if (h < 0.3) continue;
  steep.push({ x, z, s: slopeDegrees(world.terrainHeight, x, z), h });
}
steep.sort((a, b) => b.s - a.s);
console.log("steepest:", steep.slice(0, 8).map((p) => `(${p.x},${p.z}) ${p.s.toFixed(1)}deg h=${p.h.toFixed(2)}`).join("  "));
for (const n of world.npcs) {
  let worst = 0;
  for (let a = 0; a < 8; a++) worst = Math.max(worst, slopeDegrees(world.terrainHeight, n.x + Math.cos(a * 0.785) * 4.6, (n.stage?.z ?? n.z) + Math.sin(a * 0.785) * 4.6));
  console.log(n.id, "h", n.y.toFixed(2), "worst slope 4.6 around mat/friend", worst.toFixed(1));
}
for (const s of world.stars) console.log(s.id.padEnd(24), "ground", world.terrainHeight(s.x, s.z).toFixed(2), "y", s.y.toFixed(2), "r", Math.hypot(s.x, s.z).toFixed(1));
for (const l of world.mission.littleOnes) console.log(l.id.padEnd(24), "ground", l.y.toFixed(2), "slope", slopeDegrees(world.terrainHeight, l.x, l.z).toFixed(1));
for (const b of world.bouncers) console.log(b.id.padEnd(24), "ground", b.y.toFixed(2), "slope", slopeDegrees(world.terrainHeight, b.x, b.z).toFixed(1));
console.log("balloon ground", world.balloon.y.toFixed(2), "slope", slopeDegrees(world.terrainHeight, world.balloon.x, world.balloon.z).toFixed(1));
