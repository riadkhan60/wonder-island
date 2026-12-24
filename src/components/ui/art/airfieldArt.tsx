/**
 * The little pictures of Skylark Airfield: a little glider, what each of its
 * six games is played with, a pinwheel, the airfield itself, and the planes.
 * Each fills a 48 by 48 sticker, in the colours of the 3D models;
 * `Stickers.tsx` puts them with the rest. The continents are drawn on the
 * cards of World Post as well, cut like the lawns of the World Garden.
 */
import { continent, type ContinentId } from "@/game/world/airfield/continents";
import type { NpcId } from "@/game/world/types";
import { FRIENDS } from "../../canvas/lib/palette";
import { CRATE_PAINTS, GARDEN, PAINT, PARACHUTE_CLOTH, PLANES, PLANE_TRIM, POSTAGE, RING, SMOKE, WATER } from "../../canvas/worlds/airfield/palette";

const EYE = "#3b2a33";
const INK = PAINT.ink;
const { glider } = FRIENDS;
const [RED, CREAM] = PARACHUTE_CLOTH.panels;

/** What a plane is painted: all over, and at her nose, her tail and the ends of her wings. */
interface Coat {
  color: string;
  tip: string;
}

/** The colours a friend's own plane has. */
export const coatOf = (pilot: NpcId): Coat => (pilot in PLANES ? PLANES[pilot as keyof typeof PLANES] : PLANES.milo);

interface LittlePlaneProps {
  x: number;
  y: number;
  /** At 1 she is about 36 across. */
  size?: number;
  /** How far her nose is turned down, in degrees. */
  turn?: number;
  coat?: Coat;
  /** Milo in her seat, his ears blown back. */
  pilot?: boolean;
}

/** A little plane from the side, flying to the right, with her middle at (x, y). */
export function LittlePlane({ x, y, size = 1, turn = 0, coat = PLANES.milo, pilot = false }: LittlePlaneProps) {
  const { color, tip } = coat;
  return (
    <g data-plane="" transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {pilot && (
        <>
          <path d="M-1.4-11.2Q-9.4-16.6-11.4-13.8Q-10.6-10.6-2-9.2Z" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M-0.4-12.6Q-6.8-20.2-9.4-18Q-9.4-14.4-2-10.4Z" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.9" strokeLinejoin="round" />
          <circle cx="0.6" cy="-9.4" r="4.8" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.9" />
          <circle cx="2.8" cy="-10" r="1" fill={EYE} />
          <circle cx="5" cy="-8.4" r="0.8" fill="#ff8fab" />
        </>
      )}
      <path d="M5.4-6.4 7.2-11.4Q10.6-10.4 11.4-6.2Z" fill={PLANE_TRIM.glass} stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
      <path d="M-16-3.6-19.2-12.4Q-18.6-14-16.2-13.6Q-12.2-12.4-8.6-5.6Z" fill={tip} stroke={tip} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M15.4-0.8Q15.4-6.8 8-7L-5-6.6Q-13-5.4-18.4-4.6Q-19.6-3-18-1.6Q-7.4 6 5.4 6.2Q15.4 6 15.4-0.8Z" fill={color} />
      <path d="M-14.6 0.4Q-5.6 6.1 5.4 6.2Q14.6 6 15.4 0.2Q3.6 3.8-14.6 0.4Z" fill={PLANE_TRIM.belly} />
      <path d="M-5.4-6.2Q0.4-4 6.4-6.2" fill="none" stroke={PLANE_TRIM.leather} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.4-6.8Q17-6.2 17-0.4T10.4 5.8Q12.4-0.4 10.4-6.8Z" fill={tip} />
      {/* The wing on this side, and one fin of her tail, a little in their own shade. */}
      <path d="M-6 0Q1-1.8 7.6 0.2L4 11.4Q-1.4 13.4-6.6 11.2Z" fill={color} />
      <path d="M-6 0Q1-1.8 7.6 0.2L4 11.4Q-1.4 13.4-6.6 11.2Z" fill="#1d2a55" opacity="0.1" />
      <path d="M-6.5 8.4Q-1 10.4 4.9 8.6L4 11.4Q-1.4 13.4-6.6 11.2Z" fill={tip} />
      <path d="M-18.6-3.4-11.6-2.6-12.8 1.6Q-16 3-18.8 1.6Z" fill={tip} />
      <ellipse cx="18.4" cy="-0.5" rx="1.5" ry="8.8" fill="#fff" stroke="#d6e4ef" strokeWidth="0.7" opacity="0.9" />
      <circle cx="18" cy="-0.5" r="1.9" fill={PLANE_TRIM.hub} stroke="#b9c5d3" strokeWidth="0.7" />
    </g>
  );
}

/** What a cloud is puffed up from. */
const PUFFS = [[-4.5, -0.5, 4.2], [1.5, -2.8, 5], [6, 0.6, 3.4]] as const;

/** A cloud with an edge of its own, to be seen on white as well: as large as the little plane that waits in it. */
export function LittleCloud({ x, y }: { x: number; y: number }) {
  return (
    <g data-cloud="" transform={`translate(${x} ${y}) scale(1.6)`}>
      {[{ fill: "#8fb1ea", grow: 0.9 }, { fill: "#fff", grow: 0 }].map(({ fill, grow }) => (
        <g key={fill} fill={fill}>
          {PUFFS.map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r + grow} />
          ))}
          <ellipse cx="0.5" cy="1.4" rx={9 + grow} ry={3.2 + grow} />
        </g>
      ))}
      <path d="M-6.5 2.9Q0.5 4.6 7.5 2.9" fill="none" stroke="#cfe0fa" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  );
}

/** A baby sugar glider with arms and legs held out, sailing on the skin between them. */
export function LittleGlider() {
  const { fur, face, belly, stripe, skin, hem, earInside, nose, paw, cheek } = glider;
  return (
    <>
      <path d="M31 34Q34.6 44 42.6 41.6Q45.6 40.2 45 36.6" fill="none" stroke={fur} strokeWidth="4.6" strokeLinecap="round" />
      <path d="M43 41.4Q45.6 40.2 45 36.4" fill="none" stroke={stripe} strokeWidth="4.6" strokeLinecap="round" />
      <path d="M6.6 15.4Q24 21 41.4 15.4Q42 27.6 35.6 40.4Q24 35.6 12.4 40.4Q6 27.6 6.6 15.4Z" fill={skin} stroke={hem} strokeWidth="1.8" strokeLinejoin="round" />
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
          <path d="M20 23 7 15.8M20 34 12.8 40" stroke={fur} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="6.2" cy="15.2" r="2.7" fill={paw} />
          <circle cx="12.2" cy="40.6" r="2.7" fill={paw} />
          <ellipse cx="15.2" cy="7.2" rx="4.6" ry="5.4" fill={fur} transform="rotate(-20 15.2 7.2)" />
          <ellipse cx="15.5" cy="7.8" rx="2.8" ry="3.6" fill={earInside} transform="rotate(-20 15.5 7.8)" />
        </g>
      ))}
      <ellipse cx="24" cy="29.6" rx="7" ry="9.2" fill={fur} />
      <ellipse cx="24" cy="30.6" rx="4.4" ry="6.8" fill={belly} />
      <ellipse cx="24" cy="16" rx="11.2" ry="10" fill={fur} />
      <path d="M24 17.4Q19.6 12.8 16 16.2Q15.2 21 18.6 23.6Q21 25.2 24 25.2Q27 25.2 29.4 23.6Q32.8 21 32 16.2Q28.4 12.8 24 17.4Z" fill={face} />
      <path d="M24 6Q26 7 25.7 10.4L24.9 18.2H23.1L22.3 10.4Q22 7 24 6Z" fill={stripe} />
      {[18.8, 29.2].map((x) => (
        <g key={x}>
          <circle cx={x} cy="16.2" r="2.4" fill={EYE} />
          <circle cx={x + 0.8} cy="15.4" r="0.9" fill="#fff" />
        </g>
      ))}
      <circle cx="16.2" cy="20.6" r="1.7" fill={cheek} opacity="0.9" />
      <circle cx="31.8" cy="20.6" r="1.7" fill={cheek} opacity="0.9" />
      <ellipse cx="24" cy="20" rx="1.7" ry="1.2" fill={nose} />
      <path d="M22 22q2 1.7 4 0" fill="none" stroke={stripe} strokeWidth="1.1" strokeLinecap="round" />
    </>
  );
}

/** Milo flying his plane through a gold ring. Ring Race. */
export function PlaneThroughRing() {
  const half = (side: 0 | 1) => `M25 4.5A11.5 19.5 0 0 ${side} 25 43.5`;
  const ring = (side: 0 | 1) => (
    <>
      <path d={half(side)} fill="none" stroke="#e09a10" strokeWidth="7" />
      <path d={half(side)} fill="none" stroke={RING.gold} strokeWidth="5" />
      <path d={half(side)} fill="none" stroke={RING.stripes[0]} strokeWidth="5" strokeDasharray="5.4 5.4" strokeDashoffset="2.7" />
    </>
  );
  return (
    <>
      <path d="M1.5 17.5h6M1 23.5h3.5M2 31h6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <g data-ring="behind">{ring(1)}</g>
      <LittlePlane x={26} y={26.5} size={0.98} turn={-7} pilot />
      <g data-ring="before">{ring(0)}</g>
    </>
  );
}

/** A number in the sky, on a puff of white. */
function Puff({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <g data-puff={n} transform={`translate(${x} ${y})`}>
      <circle cx="-3" cy="1.4" r="3.4" fill="#fff" />
      <circle cx="3" cy="1.4" r="3.4" fill="#fff" />
      <circle cx="0" cy="-0.6" r="5" fill="#fff" />
      <text y="3" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={INK}>
        {n}
      </text>
    </g>
  );
}

/** A kite half drawn in the sky with colored smoke, from number to number: on in twos. Sky Drawing. */
export function DrawnKite() {
  const puffs = [{ n: 3, x: 41, y: 21.5 }, { n: 5, x: 24, y: 42 }, { n: 7, x: 7, y: 21.5 }, { n: 9, x: 24, y: 6 }];
  const line = `M${puffs.slice(0, -1).map(({ x, y }) => `${x} ${y}`).join("L")}L13.4 15.8`;
  return (
    <>
      <path d="M41 21.5 24 42 7 21.5 24 6Z" fill="#fff" opacity="0.45" />
      <path d="M24 6 41 21.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 4" />
      <path d={line} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path data-smoke="" d={line} fill="none" stroke={SMOKE[0]} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      {puffs.map((puff) => (
        <Puff key={puff.n} {...puff} />
      ))}
      <LittlePlane x={15.6} y={13.8} size={0.38} turn={-42} />
    </>
  );
}

/** How a continent is laid in a picture: its longer side so long, its middle at the middle. */
function cutLands(id: ContinentId, long: number): string {
  const { lands } = continent(id);
  const all = lands.flat();
  const [xs, zs] = [all.map(({ x }) => x), all.map(({ z }) => z)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const scale = long / Math.max(right - left, bottom - top);
  const at = ({ x, z }: { x: number; z: number }) => `${(24 + (x - (left + right) / 2) * scale).toFixed(2)} ${(24 + (z - (top + bottom) / 2) * scale).toFixed(2)}`;
  return lands.map((land) => `M${land.map(at).join("L")}Z`).join("");
}

/** The lawn a continent is made of, or its snow. */
const lawnOf = (id: ContinentId): string => (id === "antarctica" ? GARDEN.snow : GARDEN.lawns[id]);
/** The flowers round it; round the snow it is the blue of ice. */
const edgeOf = (id: ContinentId): string => GARDEN.flowers[id] ?? "#8fb8e6";

/** A continent as it is cut in the World Garden, seen from above: its lawn, and a row of its own flowers round it. North is up. */
export function ContinentArt({ id }: { id: ContinentId }) {
  const d = cutLands(id, 41);
  return (
    <>
      <path d={d} fill={lawnOf(id)} stroke={INK} strokeWidth="4.6" strokeLinejoin="round" />
      <path d={d} fill={lawnOf(id)} stroke={edgeOf(id)} strokeWidth="2.6" strokeLinejoin="round" />
      <path data-land={id} d={d} fill={lawnOf(id)} />
    </>
  );
}

/** A parcel with a red ribbon, its middle at (x, y). */
export function Parcel({ x, y, size = 1, ribbon = POSTAGE.ribbons[0] }: { x: number; y: number; size?: number; ribbon?: string }) {
  return (
    <g data-parcel="" transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-6" y="-4.6" width="12" height="10" rx="1.2" fill={POSTAGE.paper} />
      <path d="M-6 3.4H6V4.2Q6 5.4 4.8 5.4H-4.8Q-6 5.4-6 4.2Z" fill={POSTAGE.paperDark} />
      <path d="M0-4.6V5.4M-6 0.4H6" stroke={ribbon} strokeWidth="2" />
      <path d="M0-4.6Q-4-8.4-4.4-5.6Q-4-4 0-4.6ZM0-4.6Q4-8.4 4.4-5.6Q4-4 0-4.6Z" fill={ribbon} stroke={ribbon} strokeWidth="0.8" strokeLinejoin="round" />
    </g>
  );
}

/** A parcel under its parachute, coming down on Africa. World Post. */
export function ParcelDrop() {
  return (
    <>
      <circle cx="24" cy="24" r="22.5" fill={WATER.shallow} />
      <g transform="translate(-3.5 2.5) translate(24 24) scale(0.92) translate(-24 -24)">
        <ContinentArt id="africa" />
      </g>
      <path d="M25.5 13.5 32 25M45.5 13.5 38 25M35.5 13.5V24" stroke="#fff" strokeWidth="1.1" />
      <path d="M24 14.5Q24.5 3.5 35.5 3T47 14.5Q43.5 11.9 39.5 14.5Q35.5 11.9 31.5 14.5Q27.5 11.9 24 14.5Z" fill={RED} />
      <path d="M31.5 14.5Q31.5 6 35.5 3Q39.5 6 39.5 14.5Q35.5 11.9 31.5 14.5Z" fill={CREAM} />
      <Parcel x={35} y={29.5} size={0.92} />
    </>
  );
}

/** A photo of the heart of flowers, taken from straight above, and the camera that took it. Photo Flight. */
export function PhotoOfHeart() {
  return (
    <>
      <g data-photo="" transform="rotate(-7 22 22)">
        <rect x="4" y="3.5" width="35" height="38" rx="2.4" fill="#1d2a55" opacity="0.15" />
        <rect x="3" y="2" width="35" height="38" rx="2.4" fill="#fff" />
        <rect x="6" y="5" width="29" height="27" rx="1" fill="#8fd45f" />
        <path d="M6 5h7.2v27H6ZM20.5 5h7.2v27h-7.2Z" fill="#7fc853" />
        <path d="M6 27.5Q18 24 24 32H35V29Q26 26 23 24.5T6 24Z" fill="#ecd9ae" />
        <path d="M20.5 24.6Q10 17.5 11.5 12.2Q14.5 7.4 20.5 12.5Q26.5 7.4 29.5 12.2Q31 17.5 20.5 24.6Z" fill="#f0405a" stroke="#ffd9e2" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      <path d="M27.5 31.5h3.5l1.4-2.7h6l1.4 2.7h3.7q1.7 0 1.7 1.7v10q0 1.7-1.7 1.7H27.5q-1.7 0-1.7-1.7v-10q0-1.7 1.7-1.7Z" fill="#37415f" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M26.3 34.5h18.4" stroke="#dfe6ee" strokeWidth="1.7" />
      <circle cx="35.5" cy="38.3" r="5.2" fill="#dfe6ee" />
      <circle cx="35.5" cy="38.3" r="3.5" fill="#4aa3e0" />
      <circle cx="34.3" cy="37.1" r="1.1" fill="#fff" />
    </>
  );
}

/** A number of the mast at the tower, on its plate. */
function HeightPlate({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <g data-plate={n} transform={`translate(${x} ${y})`}>
      <rect x="-11" y="-6.2" width="22" height="12.4" rx="2.2" fill="#fff" stroke={INK} strokeWidth="1.9" />
      <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>
        {n}
      </text>
    </g>
  );
}

/** Two planes, each as high as its number says, beside the mast. High and Low. */
export function TwoHeights() {
  return (
    <>
      <path d="M13 1.5V46.5" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M13 3V46" stroke={PAINT.red} strokeWidth="3.6" strokeDasharray="4.5 4.5" />
      <LittlePlane x={36.4} y={15} size={0.54} coat={PLANES.amelia} />
      <LittlePlane x={36.4} y={36.5} size={0.54} coat={PLANES.yasmin} />
      <HeightPlate n={640} x={13} y={13} />
      <HeightPlate n={460} x={13} y={34.5} />
    </>
  );
}

/** The big cargo plane level on her trestle: two crates near in are as good as one twice as far out. Level Load. */
export function LevelHolds() {
  /** How far a hold is from her middle, for its step. */
  const across = (step: number) => 1.6 + step * 7;
  const at = (end: "nose" | "tail", step: number) => 24 + (end === "nose" ? -1 : 1) * across(step);
  const crate = (end: "nose" | "tail", step: number, level: number, { wood, edge }: { wood: string; edge: string }) => (
    <rect data-crate={`${end}-${step}`} x={at(end, step) - 2.4} y={26.2 - level * 5.1} width="4.8" height="4.8" rx="0.7" fill={wood} stroke={edge} strokeWidth="0.9" />
  );
  return (
    <>
      <path d="M24 34 17.5 46M24 34 30.5 46M20 41.8h8" fill="none" stroke="#a9713c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      {/* Her tail, and an engine on her back. */}
      <path d="M38 14.5 42.5 4.5H46.5L45 16Z" fill={PAINT.red} stroke={PAINT.red} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M16.5 7.5Q16.5 5 19.5 5H27Q31.5 6 33 9.5L31 14H19.5Q16.5 14 16.5 11.5Z" fill={PAINT.redDeep} />
      <path d="M16.5 7.5Q16.5 5 19 5V14Q16.5 14 16.5 11.5Z" fill={PAINT.navy} />
      <ellipse cx="15.5" cy="9.5" rx="1.3" ry="7.5" fill="#fff" stroke="#d6e4ef" strokeWidth="0.7" opacity="0.9" />
      <path d="M8 13H43Q46.5 13.5 46.5 18Q46 32.5 38 34H8.5Q1.5 33 1.5 25.5Q2.5 14 8 13Z" fill={PAINT.cream} stroke="#d9c7a6" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8 13H43Q46.2 13.5 46.5 17H4.6Q6 13.5 8 13Z" fill={PAINT.red} />
      <path d="M2.7 19.5H4.4V25H1.5Q1.7 22 2.7 19.5Z" fill={PLANE_TRIM.glass} />
      {(["nose", "tail"] as const).flatMap((end) => [1, 2].map((step) => <rect key={`${end}${step}`} x={at(end, step) - 3.3} y="20" width="6.6" height="11.8" rx="1" fill="#e9d3ab" stroke={INK} strokeWidth="1" />))}
      <circle cx="24" cy="25.5" r="4" fill={PAINT.sky} />
      <path d="M21.7 26 26.5 23.2 24.8 28 23.9 26.3Z" fill="#fff" />
      {crate("nose", 2, 0, CRATE_PAINTS.rufus)}
      {crate("tail", 1, 0, CRATE_PAINTS.milo)}
      {crate("tail", 1, 1, CRATE_PAINTS.milo)}
    </>
  );
}

/** One of the cargo plane's holds, 48 wide and 24 high, with so many of Milo's crates standing in it; an empty one shows its floor alone. */
export function CratesInHold({ crates }: { crates: number }) {
  const { wood, edge } = CRATE_PAINTS.milo;
  return (
    <>
      <rect x="2" y="1.5" width="44" height="21" rx="3" fill="#e9d3ab" stroke={INK} strokeWidth="2" />
      {Array.from({ length: crates }, (_, i) => (
        <g key={i} transform={`translate(${24 + (i - (crates - 1) / 2) * 17 - 7.5} 6)`}>
          <rect data-crate="" width="15" height="15" rx="1.8" fill={wood} stroke={edge} strokeWidth="2.2" />
          <path d="M2.4 2.4 12.6 12.6" stroke={edge} strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </>
  );
}

/** One sail of a pinwheel, folded in to the middle, pointing up and round to the right. */
const SAIL_SHAPE = "M0 0L0-15.5Q8.5-13.5 9.5-6.5Q7-1.5 0 0Z";

/** A big pinwheel in its flowerpot, going round. */
export function BigPinwheel() {
  const sails = [PAINT.red, "#ffc93c", PAINT.sky, "#4cc27a"];
  return (
    <>
      <path d="M24 20V40" stroke="#fdfdfa" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M24 24V40" stroke={PAINT.red} strokeWidth="3.2" strokeDasharray="2.6 3.6" />
      <path d="M16.5 37.5h15L30 46H18Z" fill="#c26a42" stroke="#c26a42" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="15" y="35.5" width="18" height="4" rx="1.5" fill="#e08e63" />
      {sails.map((fill, i) => (
        <g key={fill} transform={`translate(24 18.5) rotate(${i * 90 + 18})`}>
          <path data-sail={i} fill={fill} d={SAIL_SHAPE} stroke={fill} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M0 0Q6-2 9.5-6.5Q7-1.5 0 0Z" fill="#1d2a55" opacity="0.14" />
          <path d="M1.6-12.6Q5-11.4 6.4-8.6" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        </g>
      ))}
      <circle cx="24" cy="18.5" r="2.9" fill="#fffaf0" stroke={PAINT.redDeep} strokeWidth="1.3" />
      <path d="M40.5 27.5Q44 21.5 41.5 14.5M7.5 9.5Q4 15.5 6.5 22.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** The airfield from the air: its tower, a hangar and the runway, with a plane over them. */
export function AirfieldView() {
  return (
    <>
      <ellipse cx="11" cy="9" rx="7" ry="2.8" fill="#fff" />
      <circle cx="9.5" cy="7" r="3.2" fill="#fff" />
      <circle cx="13.3" cy="6.6" r="2.3" fill="#fff" />
      <path d="M0 33Q12 28.5 24 30T48 31V48H0Z" fill="#8fd45f" />
      <path data-runway="" d="M22 31.5H26.5L37 48H12.5Z" fill="#5c6788" />
      <path d="M24.3 33v2.2M24.4 38v3M24.6 44v4" stroke="#fff" strokeWidth="1.7" />
      {/* The tower, with its red band and its glass all round. */}
      <g data-tower="">
        <path d="M6 41.5 7.2 22.5H13.8L15 41.5Z" fill={PAINT.cream} />
        <path d="M6.5 34 6.9 28H14.1L14.5 34Z" fill={PAINT.red} />
        <path d="M4.5 22.5 3.6 16H17.4L16.5 22.5Z" fill={PAINT.glass} stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M3 16.2Q10.5 9.5 18 16.2Z" fill={PAINT.red} stroke={PAINT.red} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M10.5 12V9" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
      {/* The hangar, half a barrel, open in front. */}
      <g data-hangar="">
        <path d="M31.5 41V34Q31.5 27 39 27T46.5 34V41Z" fill={PAINT.red} />
        <path d="M34 41V35Q34 30 39 30T44 35V41Z" fill="#fff6e6" />
        <path d="M36 41V36.5Q36 33 39 33T42 36.5V41Z" fill="#5a4a63" />
      </g>
      <LittlePlane x={32} y={13.5} size={0.72} turn={-9} pilot />
    </>
  );
}

/** A little propeller that sings, its middle at (x, y). */
export function SingingBlades({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="8" fill={PAINT.navy} />
      <circle r="8" fill="none" stroke="#ffd257" strokeWidth="1.6" />
      {[0, 120, 240].map((turn) => (
        <path key={turn} d="M0 0Q-4-3.5-1.6-6.6Q1-7.4 2.6-5Q2.6-2 0 0Z" fill="#ff8f5a" transform={`rotate(${turn})`} />
      ))}
      <circle r="1.7" fill={PAINT.cream} />
    </g>
  );
}

/** A star's two wings, spread behind it. */
export function StarWings() {
  return (
    <>
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
          <path d="M20 21Q9 11.5 1.5 14Q1 18.5 5 20.5Q2.5 22.5 4.5 25.5Q6.5 27.5 9.5 27Q8.5 30 11.5 31.5Q15.5 32.5 20 30Z" fill="#fff" stroke="#b9cdf2" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M6 20.8Q11 21.5 15 24M10 27Q13 27 16 28" fill="none" stroke="#b9cdf2" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      ))}
    </>
  );
}

/** Two soft clouds, one to either side of what lies between them. */
export function TwoClouds() {
  return (
    <>
      {[{ x: 9, y: 39, size: 1 }, { x: 39, y: 41, size: 0.85 }].map(({ x, y, size }) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <ellipse cx="0" cy="2.5" rx="10" ry="4" fill="#cfe0fa" />
          <circle cx="-4.5" cy="-0.5" r="4.2" fill="#fff" />
          <circle cx="1.5" cy="-2.8" r="5" fill="#fff" />
          <circle cx="6" cy="0.6" r="3.4" fill="#fff" />
          <ellipse cx="0.5" cy="1.2" rx="9" ry="3.2" fill="#fff" />
        </g>
      ))}
    </>
  );
}
