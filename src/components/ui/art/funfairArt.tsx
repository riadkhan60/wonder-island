/**
 * The little pictures of Lantern Fair: a batling, what each of its six games
 * is played with, a soft animal pumped up, a paper lantern, and the fair
 * itself. Each fills a 48 by 48 sticker, in the colours of the 3D models;
 * `Stickers.tsx` puts them with the rest. Two more are drawn on the buttons of
 * the games: a part of a turn, and a tile as it is turned.
 */
import type { Turn } from "@/game/logic/bigWheel";
import { WHOLE, cornersOf, tileSquares, type TileKind } from "@/game/logic/stageShapes";
import { FRIENDS } from "../../canvas/lib/palette";
import { TILE_COLOURS } from "../../canvas/worlds/funfair/palette";

const EYE = "#3b2a33";
const CREAM = "#fff3dc";
const GOLD = "#ffcf4d";
const INK = "#3d3a78";
const [ROSE, ORANGE, SUN, LEAF, TEAL, BLUE, VIOLET] = ["#ef4f7d", "#ff8a2e", "#ffc93c", "#4fb06d", "#16a0a6", "#3f7fe4", "#8a4fd6"];
const { batling } = FRIENDS;

/** A paper lantern hanging from the point (x, y): a round shade with a light in it. */
export function PaperLantern({ x, y, size = 1, fill = "#ff9d5c", pale = "#ffeeda" }: { x: number; y: number; size?: number; fill?: string; pale?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M0 0v2" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="0" cy="8.4" rx="6.4" ry="6" fill={fill} />
      <ellipse cx="0" cy="8.4" rx="3" ry="5.6" fill={pale} />
      <rect x="-3.2" y="1.6" width="6.4" height="1.9" rx="0.9" fill="#8a4a3c" />
      <rect x="-2.4" y="13.4" width="4.8" height="1.6" rx="0.8" fill="#8a4a3c" />
    </g>
  );
}

/** A baby bat with her wings held out, light violet, with big pink ears. */
export function Batling() {
  return (
    <>
      <ellipse cx="24" cy="44.6" rx="10" ry="1.7" fill="#1d2a55" opacity="0.12" />
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
          {/* A wing: three points at its foot, and a finger down to each. */}
          <path d="M17 26Q9 19 3 20.5Q.8 28 3.4 35.4Q6.4 32.4 8.6 36.6Q11.4 33.6 14 38Q15.4 34.6 18 34.4Z" fill={batling.wing} stroke={batling.wing} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M16.4 27.4Q9 21.6 3.6 21.4M15.6 28.6Q9 26.6 4 33.4M16 30Q11 29.6 8.8 35" fill="none" stroke={batling.fluff} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M12.4 15.6Q8.6 6 11.4 2.4Q18.4 4.2 21 11Z" fill={batling.fur} stroke={batling.fur} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M13.8 13.6Q11.2 7.4 12.4 4.8Q17 6.8 18.6 11Z" fill={batling.earInside} />
        </g>
      ))}
      <path d="M20.4 42.4v2M27.6 42.4v2" stroke={batling.foot} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="24" cy="34.6" rx="8.8" ry="8.8" fill={batling.fur} />
      <ellipse cx="24" cy="36.6" rx="5.2" ry="5.8" fill={batling.fluff} />
      <circle cx="24" cy="19.8" r="12.4" fill={batling.fur} />
      <path d="M24 13.8Q19.4 9.8 15.6 13.8Q12.6 18.6 16 23.8Q19.6 28.6 24 28.8Q28.4 28.6 32 23.8Q35.4 18.6 32.4 13.8Q28.6 9.8 24 13.8Z" fill={batling.face} />
      {[19, 29].map((x) => (
        <g key={x}>
          <circle cx={x} cy="19" r="2.6" fill={EYE} />
          <circle cx={x + 0.9} cy="18" r="0.95" fill="#fff" />
        </g>
      ))}
      <circle cx="16.4" cy="23.6" r="1.8" fill={batling.cheek} opacity="0.9" />
      <circle cx="31.6" cy="23.6" r="1.8" fill={batling.cheek} opacity="0.9" />
      <path d="M22.6 22.2Q24 21.4 25.4 22.2Q25 23.8 24 23.8Q23 23.8 22.6 22.2Z" fill={batling.nose} />
      <path d="M22 25q2 1.7 4 0" fill="none" stroke={batling.nose} strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** Milo in his clear ball, rolling down the marble run. Marble Run Laps. */
export function MarbleBall() {
  return (
    <>
      {/* The run: a violet trough between two cream lips, coming down round the bend. */}
      <path d="M1.5 24Q10 41 46.5 40.5V47H8Q1.5 45 1.5 24Z" fill="#6f4fb8" />
      <path d="M1.8 23.5Q10.5 40 46.5 39.6" fill="none" stroke={CREAM} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M33.5 41.6l3.2 1.9-3.2 1.9M39.5 41.6l3.2 1.9-3.2 1.9" fill="none" stroke={GOLD} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.6 12.5h6.5M4.6 17.5h3.6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      <circle cx="27" cy="20.6" r="16.4" fill="#d9f4ff" />
      <path d="M22.2 13.8Q19.4 5.6 22.2 5.2Q25.4 6 25.6 12.6ZM29.6 12.6Q31 5.6 34 6.2Q36 7.4 33 14Z" fill="#fff7ec" stroke="#eedcc7" strokeWidth="1" strokeLinejoin="round" />
      <path d="M21.4 31.4Q27.6 27.6 34 31.4L33 34.4Q27.6 36.8 22.2 34.4Z" fill="#ff7a66" />
      <circle cx="27.8" cy="21.8" r="9.4" fill="#fff7ec" stroke="#eedcc7" strokeWidth="1" />
      {[24.4, 31.4].map((x) => (
        <g key={x}>
          <circle cx={x} cy="20.8" r="1.7" fill={EYE} />
          <circle cx={x + 0.6} cy="20.2" r="0.6" fill="#fff" />
        </g>
      ))}
      <ellipse cx="27.9" cy="24" rx="1.3" ry="0.95" fill="#ff8fab" />
      <path d="M26.1 26q1.8 1.3 3.6 0" fill="none" stroke="#c98a8a" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="27" cy="20.6" r="16.4" fill="none" stroke="#38c6f4" strokeWidth="2.8" />
      <path d="M15.8 14.4Q18 9.6 21.6 7.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** Three hills in a row, each lower than the one before, and the red car at the top of the first. Build the Coaster. */
export function CoasterHills() {
  /** The top of the track: from the start, over three hills, each a step lower. */
  const track = "M3 12.5H11.5Q15.5 13 17 27Q18.3 36 20 27Q21.5 20.5 24 20.5T28 28Q29.5 36.5 31.2 31Q32.7 27 34.7 27T38.5 32.5Q40.5 37.5 45.5 37.5";
  return (
    <>
      <path d={`${track}V45H3Z`} fill={BLUE} />
      <path d="M3 45V12.5H11.5Q15.5 13 17 27Q17.7 32 18.5 31.7V45Z" fill={ROSE} />
      <path d="M18.5 45V31.7Q19.3 31.5 20 27Q21.5 20.5 24 20.5T28 28Q28.9 33 29.7 33.6V45Z" fill={SUN} />
      <path d="M29.7 45V33.6Q30.5 33.2 31.2 31Q32.7 27 34.7 27T38.5 32.5Q40.5 37.5 45.5 37.5V45Z" fill={TEAL} />
      <path d={track} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d={track} fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" strokeDasharray="0.1 2.6" />
      {/* The car, ready to go. */}
      <circle cx="5.4" cy="10.6" r="1.9" fill={INK} />
      <circle cx="12.2" cy="10.6" r="1.9" fill={INK} />
      <path d="M2.5 3.5h3.2v2.6h6.2q2.9.4 2.9 4H3.6Q2.5 10 2.5 8.5Z" fill="#e8434f" />
      <path d="M8 8.2h5.5" stroke={GOLD} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M21 13.5q3.2-4.5 7.5-3.2M26.8 8l2.3 2.5-3 1.9" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** A ball rolling off the wall to the hole on the green, with a lantern beside it. Lantern Golf. */
export function GolfGreen() {
  return (
    <>
      <rect x="2.5" y="9" width="43" height="36" rx="5" fill="#b97a48" />
      <rect x="6" y="12.5" width="36" height="29" rx="2.5" fill="#7fd6a4" />
      <path d="M13.5 10.8h14" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="29.8" cy="31.5" rx="6.2" ry="4" fill="#fff" />
      <ellipse cx="29.8" cy="31.5" rx="4.2" ry="2.6" fill="#3f6b57" />
      {/* The way it goes: up to the wall, and off it again just as steeply. */}
      <path d="M12.7 32 20.5 14.8 27 29.2" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 3.5" />
      <path d="M41 30.5V8Q39.5 3 35 4.5" fill="none" stroke="#7a4b2c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <PaperLantern x={34.6} y={4.4} size={0.95} fill="#ff7fa3" pale="#ffe9ee" />
      <circle cx="12" cy="34.5" r="4.5" fill="#fff" stroke="#dfe6ea" strokeWidth="1" />
      <circle cx="10.7" cy="33.2" r="0.7" fill="#c9d3da" />
      <circle cx="13.4" cy="33.9" r="0.7" fill="#c9d3da" />
      <circle cx="11.5" cy="36.1" r="0.7" fill="#c9d3da" />
    </>
  );
}

/** Two pegs with their numbers, and the hoops on them. Hoop Toss. */
export function HoopPegs() {
  return (
    <>
      <rect x="3" y="36" width="42" height="8.5" rx="2.5" fill="#c98a55" />
      <path d="M4.5 38h39" stroke="#e6b27c" strokeWidth="1.6" strokeLinecap="round" />
      {[{ x: 14, colour: ROSE, worth: "5" }, { x: 34, colour: TEAL, worth: "2" }].map(({ x, colour, worth }) => (
        <g key={worth}>
          <path d={`M${x} 36V11`} stroke={colour} strokeWidth="4" strokeLinecap="round" />
          <path d={`M${x} 32V11`} stroke={CREAM} strokeWidth="4" strokeLinecap="butt" strokeDasharray="3 3.4" />
          <circle cx={x} cy="8.5" r="2.7" fill={GOLD} />
          <circle cx={x} cy="40.3" r="6" fill="#fff" stroke={colour} strokeWidth="1.7" />
          <text x={x} y="44.2" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={INK}>
            {worth}
          </text>
        </g>
      ))}
      <ellipse cx="14" cy="32" rx="8.5" ry="2.7" fill="none" stroke={BLUE} strokeWidth="2.9" />
      <ellipse cx="34" cy="32" rx="8.5" ry="2.7" fill="none" stroke={ORANGE} strokeWidth="2.9" />
      <ellipse cx="34" cy="27" rx="8.5" ry="2.7" fill="none" stroke={VIOLET} strokeWidth="2.9" />
      {/* One more on its way. */}
      <ellipse cx="21" cy="17.5" rx="8.3" ry="3.4" fill="none" stroke={LEAF} strokeWidth="2.9" transform="rotate(-24 21 17.5)" />
    </>
  );
}

const CABINS = [
  { angle: 0, fill: ROSE },
  { angle: 90, fill: SUN },
  { angle: 180, fill: TEAL },
  { angle: 270, fill: BLUE },
] as const;

/** A big wheel round (x, y), its cabins hanging level from it. */
function Wheel({ x, y, r, rim = VIOLET, cabin = 1 }: { x: number; y: number; r: number; rim?: string; cabin?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="none" stroke={rim} strokeWidth="2.6" />
      <path d={`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}`} stroke={rim} strokeWidth="1.7" />
      <path d={`M${x - r * 0.707} ${y - r * 0.707}l${r * 1.414} ${r * 1.414}M${x - r * 0.707} ${y + r * 0.707}l${r * 1.414} ${-r * 1.414}`} stroke={rim} strokeWidth="1.2" opacity="0.6" />
      <circle cx={x} cy={y} r="3" fill={GOLD} stroke={rim} strokeWidth="1.2" />
      {CABINS.map(({ angle, fill }) => {
        const [cx, cy] = [x + Math.round(Math.sin((angle * Math.PI) / 180)) * r, y - Math.round(Math.cos((angle * Math.PI) / 180)) * r];
        return (
          <g key={angle} transform={`translate(${cx} ${cy}) scale(${cabin})`}>
            <path d="M-4.6 1.5Q0-3.6 4.6 1.5Z" fill={fill} stroke={fill} strokeWidth="1" strokeLinejoin="round" />
            <path d="M-3.7 2.2v3.4M3.7 2.2v3.4" stroke={CREAM} strokeWidth="1.2" />
            <path d="M-4.7 5.4h9.4l-1.1 4h-7.2Z" fill={fill} stroke={fill} strokeWidth="1" strokeLinejoin="round" />
          </g>
        );
      })}
    </>
  );
}

/** The wheel with four cabins, and an arrow for a quarter of a turn. The Big Wheel. */
export function QuarterWheel() {
  return (
    <>
      <path d="M22 23.5 13.5 44.5M22 23.5 30.5 44.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9.5 45h25" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      {/* The quarter it is to turn. */}
      <path d="M22 22.5V8.5A14 14 0 0 1 36 22.5Z" fill="#fff" opacity="0.75" />
      <Wheel x={22} y={22.5} r={14} cabin={0.92} />
      <path d="M31 4.5Q41.5 7.5 43.5 17.5" fill="none" stroke="#e8434f" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M39.7 15.6 43.7 20.2 46.6 14.6Z" fill="#e8434f" stroke="#e8434f" strokeWidth="1.4" strokeLinejoin="round" />
    </>
  );
}

/** Painted tiles laid on the stage, one of them still to go in. Tile the Stage. */
export function StageTiles() {
  const square = 8.6;
  const [left, top] = [4.6, 9.5];
  /** The outline of some squares of the floor, with a little gap round it. */
  const at = (x: number, y: number) => `${(left + x * square).toFixed(1)} ${(top + y * square).toFixed(1)}`;
  return (
    <>
      <rect x="2.5" y="7.4" width="38.6" height="38.6" rx="3" fill="#b97a48" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={left + (i % 4) * square + 0.4} y={top + Math.floor(i / 4) * square + 0.4} width={square - 0.8} height={square - 0.8} rx="1" fill={(i + Math.floor(i / 4)) % 2 ? "#f3c98f" : "#e8b779"} />
      ))}
      <path d={`M${at(0, 0)}L${at(3, 0)}L${at(3, 1)}L${at(0, 1)}Z`} fill={SUN} stroke="#e09a10" strokeWidth="1.3" strokeLinejoin="round" />
      <path d={`M${at(0, 1)}L${at(1, 1)}L${at(1, 2)}L${at(2, 2)}L${at(2, 3)}L${at(0, 3)}Z`} fill={VIOLET} stroke="#6334ab" strokeWidth="1.3" strokeLinejoin="round" />
      <path d={`M${at(0, 3)}L${at(4, 3)}L${at(4, 4)}L${at(0, 4)}Z`} fill={ROSE} stroke="#c42f5c" strokeWidth="1.3" strokeLinejoin="round" />
      {/* The one that is on its way, turned to fit. */}
      <g transform="rotate(9 36 17)">
        <rect x="33" y="6" width="10.4" height="20" rx="1.6" fill={TEAL} stroke="#0c777c" strokeWidth="1.4" />
        <path d="M33.6 16h9.2" stroke="#0c777c" strokeWidth="1.1" strokeDasharray="1.7 1.5" />
        <path d="M35.6 8.6v5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </g>
    </>
  );
}

/** A soft elephant to bounce on, round and full of air, and the foot pump that filled it. */
export function SoftAnimal() {
  const [skin, deep] = ["#8ec5ff", "#5f9fe6"];
  return (
    <>
      <ellipse cx="21" cy="43.8" rx="18" ry="2.2" fill="#1d2a55" opacity="0.12" />
      <circle cx="9.5" cy="39.5" r="4.2" fill={deep} />
      <circle cx="31.5" cy="39.5" r="4.2" fill={deep} />
      <ellipse cx="20.5" cy="28.5" rx="17.5" ry="14" fill={skin} />
      {/* The star on its back, where Milo bounces. */}
      <path d="M20.5 11.5l1.7 3.3 3.7.5-2.7 2.6.7 3.6-3.4-1.7-3.3 1.7.6-3.6-2.7-2.6 3.7-.5Z" fill="#fff0a0" stroke="#f5cf55" strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="7" cy="27.5" rx="6" ry="7.5" fill={deep} />
      <ellipse cx="7" cy="27.8" rx="3.5" ry="5" fill="#ffd3df" />
      <ellipse cx="34" cy="27.5" rx="6" ry="7.5" fill={deep} />
      <ellipse cx="34" cy="27.8" rx="3.5" ry="5" fill="#ffd3df" />
      <circle cx="20.5" cy="29.5" r="10.6" fill={skin} />
      <path d="M12.2 23.4Q14.4 19.8 18 19.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      {[16.3, 24.7].map((x) => (
        <g key={x}>
          <circle cx={x} cy="28" r="2.1" fill={EYE} />
          <circle cx={x + 0.7} cy="27.2" r="0.8" fill="#fff" />
        </g>
      ))}
      <circle cx="13.2" cy="32.2" r="1.9" fill="#ff9db0" />
      <circle cx="27.8" cy="32.2" r="1.9" fill="#ff9db0" />
      <path d="M18.2 30.5Q20.5 29 22.8 30.5L23.2 36.5Q25.6 36.3 26 38.6Q24.2 41.6 20.6 41Q17.4 40.2 17.7 36.5Z" fill={deep} />
      {/* The foot pump. */}
      <path d="M36.5 42.6Q33 43.8 30.5 41.5" fill="none" stroke="#4d5273" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="35" y="41" width="12" height="3.2" rx="1.4" fill="#8a5a3a" />
      <path d="M37.3 41 38.5 39 37.3 37 38.5 35 37.3 33.4H44.7L43.5 35 44.7 37 43.5 39 44.7 41Z" fill="#e8434f" stroke="#e8434f" strokeWidth="1" strokeLinejoin="round" />
      <path d="M35.5 32.6 46.5 30.2" stroke="#ffc93c" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

/** The fair at dusk: the big wheel, a striped tent, and lanterns on their string. */
export function Fairground() {
  return (
    <>
      <path d="M0 41Q24 34.5 48 41V48H0Z" fill="#63b07f" />
      <path d="M30.5 21 24.5 42M30.5 21 36.5 42" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <Wheel x={30.5} y={20.5} r={12.6} rim="#7a4fd0" cabin={0.72} />
      {/* The tent, with a flag. */}
      <path d="M12 21.5V17" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12.5 16.5 18 18.3 12.5 20Z" fill={SUN} />
      <path d="M2.5 32Q9 28.5 12 21.5Q15 28.5 21.5 32Z" fill="#e8434f" stroke="#e8434f" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.3 32Q11.3 27.5 12 21.5Q12.7 27.5 15.7 32Z" fill={CREAM} />
      <path d="M4 32h16v12H4Z" fill={CREAM} />
      <path d="M4 32h3.2v12H4ZM16.8 32H20v12h-3.2Z" fill="#e8434f" />
      <path d="M8.9 44V38Q8.9 34.8 12 34.8T15.1 38V44Z" fill="#5a3f7d" />
      <path d="M2.3 32q1.95 2.8 3.9 0q1.95 2.8 3.9 0q1.95 2.8 3.9 0q1.95 2.8 3.9 0q1.95 2.8 3.9 0Z" fill={SUN} />
      {/* The string of lanterns. */}
      <path d="M0 3Q12 10.5 24 6.5T48 3" fill="none" stroke={INK} strokeWidth="1.1" />
      <PaperLantern x={6.5} y={5.7} size={0.56} fill="#ff9d5c" pale="#ffeeda" />
      <PaperLantern x={18.5} y={7.6} size={0.56} fill="#ffc845" pale="#fff6cf" />
      <PaperLantern x={43.5} y={3.2} size={0.56} fill="#5fd6d3" pale="#eafffb" />
    </>
  );
}

/** Where something is on the round of a clock, so far from its middle: `at` in whole turns from the top, to the right. */
const onRound = (at: number, far: number): [number, number] => [24 + far * Math.sin(at * Math.PI * 2), 24 - far * Math.cos(at * Math.PI * 2)];
const spot = ([x, y]: readonly [number, number]) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** A part of a turn, begun at the top like a clock: the piece of the round that is turned, and an arrow round it the way it goes. */
export function TurnArt({ turn }: { turn: Turn }) {
  const part = (turn.quarters / 4) * turn.way;
  const [round, path] = [15.5, 20.2];
  /** How much of a turn the arrow's head takes up, and what is left free at its beginning. */
  const [head, gap] = [0.07 * turn.way, 0.02 * turn.way];
  const sweep = turn.way === 1 ? 1 : 0;
  return (
    <>
      <circle cx="24" cy="24" r={round} fill={CREAM} stroke={INK} strokeWidth="1.6" />
      {turn.quarters === 4 ? (
        <circle data-piece="" cx="24" cy="24" r={round} fill={VIOLET} stroke={INK} strokeWidth="1.6" />
      ) : (
        <path data-piece="" d={`M24 24L${spot(onRound(0, round))}A${round} ${round} 0 ${turn.quarters > 2 ? 1 : 0} ${sweep} ${spot(onRound(part, round))}Z`} fill={VIOLET} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      )}
      {/* The four quarters, so that they can be counted. */}
      <path d={`M24 ${24 - round}V${24 + round}M${24 - round} 24H${24 + round}`} stroke={INK} strokeWidth="1.2" strokeDasharray="2.4 2" />
      <path d={`M${spot(onRound(gap, path))}A${path} ${path} 0 ${turn.quarters > 2 ? 1 : 0} ${sweep} ${spot(onRound(part - head * 0.8, path))}`} fill="none" stroke={ROSE} strokeWidth="3.2" strokeLinecap="round" />
      <path data-tip="" d={`M${spot(onRound(part, path + 0.2))}L${spot(onRound(part - head, path + 3.4))}L${spot(onRound(part - head, path - 3.8))}Z`} fill={ROSE} stroke={ROSE} strokeWidth="1.4" strokeLinejoin="round" />
    </>
  );
}

/** One of the stage's tiles as it is turned, seen from above, with a star in each square. `across` is how many squares go across the picture, so that tiles beside each other are all to one scale. */
export function TileArt({ kind, turn, across }: { kind: TileKind; turn: number; across: number }) {
  const squares = tileSquares(kind, turn);
  const unit = 42 / across;
  const [wide, deep] = [Math.max(...squares.map((s) => s.x)) + 1, Math.max(...squares.map((s) => s.z)) + 1];
  const at = (x: number, z: number) => `${24 + (x - wide / 2) * unit} ${24 + (z - deep / 2) * unit}`;
  return (
    <>
      <path data-body="" d={squares.map((square) => `M${cornersOf(square).map(([x, z]) => at(x, z)).join("L")}Z`).join("")} fill={TILE_COLOURS[kind]} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      {squares.map((square) => {
        // The middle of what is there: of a half square that is a third of the way in from its corner.
        const corners = cornersOf(square);
        const [x, z] = [0, 1].map((i) => corners.reduce((sum, corner) => sum + corner[i], 0) / corners.length);
        const size = unit * (square.part === WHOLE ? 0.28 : 0.18);
        const points = Array.from({ length: 10 }, (_, i) => {
          const [far, way] = [i % 2 ? size * 0.5 : size, (i * Math.PI) / 5];
          return `${(24 + (x - wide / 2) * unit + far * Math.sin(way)).toFixed(2)} ${(24 + (z - deep / 2) * unit - far * Math.cos(way)).toFixed(2)}`;
        });
        return <path key={`${square.x}:${square.z}`} d={`M${points.join("L")}Z`} fill={CREAM} />;
      })}
    </>
  );
}
