/**
 * The little pictures of the last chapter: a cloud asleep and awake, the
 * parade behind Milo's plane, everybody aboard, the photograph of them all,
 * everybody after Milo in the big field, and a picture out of its flowers.
 * Each fills a 48 by 48 sticker; `Stickers.tsx` puts them with the rest.
 */
import { TO_BRING_HOME } from "@/game/chapter/cast";
import { FRIENDS } from "../../canvas/lib/palette";
import { PLANES, PLANE_TRIM } from "../../canvas/worlds/airfield/palette";
import { LittlePlane } from "./airfieldArt";
import { PaperLantern } from "./funfairArt";

const EYE = "#3b2a33";
const LINE = "#7f9fe0";
const SHADE = "#cfe0fa";
const CHEEK = "#ffb3c6";

/** What the big cloud with the face is puffed up from, round a middle of its own. */
const PUFFS = [
  [-12.5, 2.4, 6.4],
  [-6, -4.8, 8],
  [5, -6.2, 8.6],
  [13, 1.4, 6.8],
  [0, 4.4, 9],
] as const;

interface CloudFaceProps {
  x: number;
  y: number;
  /** At 1 it is about 40 across. */
  size?: number;
  awake?: boolean;
}

/** One of the clouds that carry everybody: asleep with its eyes shut, or awake and smiling. */
export function CloudFace({ x, y, size = 1, awake = false }: CloudFaceProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[{ fill: LINE, grow: 1.1 }, { fill: "#fff", grow: 0 }].map(({ fill, grow }) => (
        <g key={fill} fill={fill}>
          {PUFFS.map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r + grow} />
          ))}
          <rect x={-14 - grow} y={2 - grow} width={28 + 2 * grow} height={8 + 2 * grow} rx="4.6" />
        </g>
      ))}
      <path d="M-11.5 7.4Q0 11 12 7.4" fill="none" stroke={SHADE} strokeWidth="1.7" strokeLinecap="round" />
      <ellipse cx="-9.6" cy="3.2" rx="2.4" ry="1.7" fill={CHEEK} />
      <ellipse cx="9.6" cy="3.2" rx="2.4" ry="1.7" fill={CHEEK} />
      {[-5.6, 5.6].map((eye) =>
        awake ? (
          <g key={eye} data-eye="">
            <circle cx={eye} cy="-1.2" r="2.3" fill={EYE} />
            <circle cx={eye + 0.8} cy="-2" r="0.85" fill="#fff" />
          </g>
        ) : (
          <path key={eye} data-lid="" d={`M${eye - 2.6}-1.4q2.6 2.6 5.2 0`} fill="none" stroke={EYE} strokeWidth="1.5" strokeLinecap="round" />
        ),
      )}
      {awake ? <path d="M-2.8 2.6h5.6q-.4 3.4-2.8 3.4t-2.8-3.4Z" fill="#c9576f" /> : <ellipse cx="0" cy="4" rx="1.5" ry="1.7" fill="#c9576f" />}
    </g>
  );
}

/** A snore: a soft bubble with a note in it. */
export function Snore({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g data-snore="" transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="5.4" fill="#e9e2ff" stroke="#9d86de" strokeWidth="1.2" />
      <path d="M1.5 2.1V-2.8q1.9.3 2 2" fill="none" stroke="#6d55b8" strokeWidth="1.1" strokeLinecap="round" />
      <ellipse cx="0.1" cy="2.2" rx="1.7" ry="1.3" fill="#6d55b8" />
      <path d="M-3.4-1.8q.5-1.5 1.8-2" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    </g>
  );
}

/** A cloud that has just opened its eyes, with its last snores flying off. */
export function WakingCloud() {
  return (
    <>
      <path d="M24 1.5v3.6M11.4 5l2 3M36.6 5l-2 3" stroke="#ffb300" strokeWidth="2.2" strokeLinecap="round" />
      <CloudFace x={24} y={26} size={1.02} awake />
      <Snore x={7} y={13} size={0.9} />
      <Snore x={41.4} y={13.4} size={0.74} />
      <path d="M8 42.5q3-2.2 6 0t6 0 6 0 6 0 6 0" fill="none" stroke="#5fb9dc" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** The colors of whoever peeps over a cloud's rim, from the friends' own coats. */
const COATS = [FRIENDS.owl.body, FRIENDS.bear.body, FRIENDS.glider.fur, "#ffa63d", "#8fd45f", "#ff9db6", "#9fc4e8", "#ffd84a", "#f3d9b8"] as const;

/** The clouds of the arrow, row by row behind the plane: left and right of her way, how far back. */
const ARROW = [
  [6, 17.4],
  [10, 25.2],
  [14, 33],
  [18, 40.8],
] as const;

/** Milo's plane from above, her nose up, with nine clouds full of friends in an arrow behind her. */
export function ParadeFromAbove() {
  const { color, tip } = PLANES.milo;
  const clouds = [...ARROW.flatMap(([aside, y]) => [24 - aside, 24 + aside].map((x) => ({ x, y }))), { x: 24, y: 31.5 }];
  return (
    <>
      {clouds.map(({ x, y }, i) => (
        <g key={`${x} ${y}`} data-cloud="" transform={`translate(${x} ${y})`}>
          <g fill="#fff" stroke={LINE} strokeWidth="1.3">
            <path d="M-3.6-2.6Q-2.6-4.6 0-4.2 2.6-4.6 3.6-2.6 5.6-1.6 4.6.6 5 3 2.6 3.4 1.6 4.8 0 4-1.6 4.8-2.6 3.4-5 3-4.6.6-5.6-1.6-3.6-2.6Z" strokeLinejoin="round" />
          </g>
          <circle data-rider="" cx="-1.5" cy="-0.6" r="1.35" fill={COATS[i % COATS.length]} />
          <circle data-rider="" cx="1.6" cy="0.8" r="1.35" fill={COATS[(i + 4) % COATS.length]} />
        </g>
      ))}
      <g data-plane="" transform="translate(24 7.6) scale(1.12)">
        <path d="M-9.6-.6Q0-2.6 9.6-.6L9.2 2.6Q0 3.6-9.2 2.6Z" fill={color} />
        <path d="M-9.6-.6-6.6-1.2-6.4 3-9.2 2.6ZM9.6-.6 6.6-1.2 6.4 3 9.2 2.6Z" fill={tip} />
        <path d="M-3.4 7Q0 5.8 3.4 7L3 9Q0 9.6-3 9Z" fill={tip} />
        <path d="M-2.2-4.4Q0-6.6 2.2-4.4L1.3 8.6H-1.3Z" fill={color} />
        <path d="M-2.2-4.4Q0-6.6 2.2-4.4L2-2.6H-2Z" fill={tip} />
        <ellipse cy="1" rx="1.5" ry="2" fill="#fff7ec" stroke={PLANE_TRIM.leather} strokeWidth="0.8" />
        <path d="M-4.4-6.2h8.8" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </>
  );
}

/** How a head peeps out of a crowd: its ears are what one animal is told from another by. */
type Ears = "round" | "point" | "long" | "none";

interface HeadProps {
  x: number;
  y: number;
  size?: number;
  coat: string;
  ears: Ears;
}

function Head({ x, y, size = 1, coat, ears }: HeadProps) {
  return (
    <g data-head="" transform={`translate(${x} ${y}) scale(${size})`}>
      <g fill={coat} stroke={coat} strokeWidth="0.8" strokeLinejoin="round">
        {ears === "round" && (
          <>
            <circle cx="-3.4" cy="-3.6" r="1.7" />
            <circle cx="3.4" cy="-3.6" r="1.7" />
          </>
        )}
        {ears === "point" && <path d="M-4.4-1.6-4-6.4-.8-4.2ZM4.4-1.6 4-6.4.8-4.2Z" />}
        {ears === "long" && (
          <>
            <ellipse cx="-1.9" cy="-6.4" rx="1.3" ry="3.6" />
            <ellipse cx="1.9" cy="-6.4" rx="1.3" ry="3.6" />
          </>
        )}
        <circle r="4.6" />
      </g>
      <circle cx="-1.7" cy="-0.4" r="0.8" fill={EYE} />
      <circle cx="1.7" cy="-0.4" r="0.8" fill={EYE} />
      <path d="M-1.1 1.7q1.1.9 2.2 0" fill="none" stroke={EYE} strokeWidth="0.7" strokeLinecap="round" />
    </g>
  );
}

const EARS: readonly Ears[] = ["none", "round", "point", "none", "round", "point", "none", "round"];

/** One big cloud with everybody on it behind Milo's plane; the sticker for bringing them all home says on it how many they are. */
export function AllAboard({ counted = false }: { counted?: boolean }) {
  return (
    <>
      <g data-crowd="">
        {[13.4, 21.4, 29.4].map((x, i) => (
          <Head key={x} x={x} y={13.4 - (i === 1 ? 1.6 : 0)} size={0.92} coat={COATS[i + 5]} ears={EARS[i + 1]} />
        ))}
        {[8, 16.6, 25.4, 34].map((x, i) => (
          <Head key={x} x={x} y={20} coat={COATS[i]} ears={EARS[i]} />
        ))}
      </g>
      {[{ fill: LINE, grow: 1.1 }, { fill: "#fff", grow: 0 }].map(({ fill, grow }) => (
        <g key={fill} fill={fill}>
          {[
            [7.6, 29, 5.2],
            [15.6, 27.4, 5.6],
            [25, 27.6, 5.8],
            [34, 28.8, 5.2],
          ].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r + grow} />
          ))}
          <rect x={3 - grow} y={28 - grow} width={36 + 2 * grow} height={12 + 2 * grow} rx="6" />
        </g>
      ))}
      {counted ? (
        <text x="16.6" y="37.8" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#4a5fb0">
          {TO_BRING_HOME}
        </text>
      ) : (
        <g>
          <circle data-eye="" cx="10.6" cy="31.6" r="1.8" fill={EYE} />
          <circle data-eye="" cx="20.6" cy="31.6" r="1.8" fill={EYE} />
          <ellipse cx="7.4" cy="35.2" rx="1.9" ry="1.3" fill={CHEEK} />
          <ellipse cx="23.8" cy="35.2" rx="1.9" ry="1.3" fill={CHEEK} />
          <path data-smile="" d="M12.8 34.6h5.6q-.4 3.2-2.8 3.2t-2.8-3.2Z" fill="#c9576f" />
        </g>
      )}
      <LittlePlane x={38.6} y={40.4} size={0.52} turn={-8} pilot />
    </>
  );
}

/** Milo from his chest up, about 24 high at size 1. */
export function MiloHimself({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g data-milo="" transform={size === 1 ? `translate(${x} ${y})` : `translate(${x} ${y}) scale(${size})`}>
      <ellipse cx="-2.6" cy="-9" rx="1.9" ry="4.6" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.7" transform="rotate(-8 -2.6 -9)" />
      <ellipse cx="2.6" cy="-9" rx="1.9" ry="4.6" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.7" transform="rotate(8 2.6 -9)" />
      <ellipse cx="-2.6" cy="-8.6" rx="0.8" ry="3" fill={CHEEK} transform="rotate(-8 -2.6 -8.6)" />
      <ellipse cx="2.6" cy="-8.6" rx="0.8" ry="3" fill={CHEEK} transform="rotate(8 2.6 -8.6)" />
      <path d="M-5.4 11Q-5.6 4.6 0 4.6T5.4 11Z" fill="#ff7a66" />
      <circle r="5.8" fill="#fff7ec" stroke="#e6d6c4" strokeWidth="0.7" />
      <circle cx="-2.2" cy="-0.6" r="1" fill={EYE} />
      <circle cx="2.2" cy="-0.6" r="1" fill={EYE} />
      <ellipse cx="0" cy="1.2" rx="0.9" ry="0.7" fill="#ff8fab" />
      <path d="M-1.5 2.6q1.5 1.3 3 0" fill="none" stroke="#c98a8a" strokeWidth="0.8" strokeLinecap="round" />
    </g>
  );
}

/** The photograph of everybody: Milo in the middle with a gold star, his friends all round him, lanterns over them. */
export function FamilyPhoto() {
  const [back, front] = [
    [9.6, 16.8, 31.2, 38.4],
    [8.4, 15.4, 32.6, 39.6],
  ];
  return (
    <>
      <rect x="2" y="3.4" width="44" height="42" rx="3" fill="#1d2a55" opacity="0.14" />
      <rect x="1.6" y="2" width="44.8" height="42" rx="3" fill="#fff" stroke="#f0b429" strokeWidth="1.6" />
      <rect x="4.6" y="5" width="38.8" height="33" rx="1.4" fill="#cfd6ff" />
      <path d="M4.6 30.4H43.4V36.6q0 1.4-1.4 1.4H6q-1.4 0-1.4-1.4Z" fill="#8fd45f" />
      <path d="M4.6 6.6Q24 13.6 43.4 6.6" fill="none" stroke="#6b5fae" strokeWidth="0.9" />
      <PaperLantern x={12.4} y={8.6} size={0.36} />
      <PaperLantern x={35.6} y={8.6} size={0.36} fill="#5fd6d3" pale="#eafffb" />
      <Head x={17.6} y={13.8} size={0.62} coat={COATS[0]} ears="point" />
      <Head x={30.4} y={13.8} size={0.62} coat={COATS[3]} ears="none" />
      {back.map((x, i) => (
        <Head key={x} x={x} y={21} size={0.74} coat={COATS[i + 1]} ears={EARS[i + 1]} />
      ))}
      {front.map((x, i) => (
        <Head key={x} x={x} y={30} size={0.82} coat={COATS[i + 5]} ears={EARS[i + 4]} />
      ))}
      <MiloHimself x={24} y={27} />
      <path d="M24 30.4l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5Z" fill="#ffd84a" stroke="#f0a202" strokeWidth="1" strokeLinejoin="round" />
    </>
  );
}

/** Whoever runs after Milo in the big field, row by row, the last of them farthest away: how high up in the picture, how big, and where from side to side. */
const AFTER_HIM = [
  { y: 9.6, size: 0.56, across: [5.2, 12.7, 20.2, 27.8, 35.3, 42.8] },
  { y: 14.6, size: 0.68, across: [8.4, 16.2, 24, 31.8, 39.6] },
  { y: 20.4, size: 0.82, across: [10.2, 19.4, 28.6, 37.8] },
  { y: 27, size: 0.96, across: [12.4, 35.6] },
] as const;

/** Milo running ahead over the grass, with everybody after him. */
export function FollowMe() {
  return (
    <>
      <path d="M2.6 25Q24 15 45.4 25V38q0 7-7 7H9.6q-7 0-7-7Z" fill="#8fd45f" />
      <path d="M17.6 45Q20 34 24 30.6 28 34 30.4 45Z" fill="#a9e27b" />
      {AFTER_HIM.map(({ y, size, across }, row) => across.map((x, i) => <Head key={`${x} ${y}`} x={x} y={y} size={size} coat={COATS[(2 * row + i) % COATS.length]} ears={EARS[(3 * row + i) % EARS.length]} />))}
      <MiloHimself x={24} y={32.4} size={1.08} />
    </>
  );
}

const PETALS = { rim: "#ff7fae", wing: "#ffd84a", spot: "#6aa9ff", body: "#6b4bc8" } as const;

/** What color the flower here has in a wing of the butterfly, from its middle: none beside it. */
function petal(x: number, y: number): string | null {
  const across = Math.abs(x);
  if (across < 2.4) return null;
  const upper = Math.hypot((across - 9.8) / 8.6, (y + 5.2 + 0.3 * (across - 9.8)) / 6.9);
  const lower = Math.hypot((across - 7.4) / 6.8, (y - 8.4) / 6.8);
  const inside = Math.min(upper, lower);
  if (inside > 1) return null;
  if (inside > 0.7) return PETALS.rim;
  return inside > 0.36 ? PETALS.wing : PETALS.spot;
}

/** Her wings, row by row, every other row half a step aside; her body between them, and her two feelers. */
const FLOWERS: readonly { x: number; y: number; color: string }[] = [
  ...Array.from({ length: 13 }, (_, row) => Array.from({ length: 6 }, (_, i) => ({ x: (row % 2 ? 1.6 : 0) + 3.2 * i, y: 2.8 * (row - 6) })))
    .flat()
    .flatMap(({ x, y }) => {
      const color = petal(x, y);
      return color ? [{ x, y, color }] : [];
    }),
  ...[2.4, 4.6].map((x, i) => ({ x, y: -11 - 2 * i, color: PETALS.body })),
]
  .flatMap(({ x, y, color }) => [-1, 1].map((side) => ({ x: side * x, y, color })))
  .concat(Array.from({ length: 8 }, (_, i) => ({ x: 0, y: 2.7 * i - 8.4, color: PETALS.body })))
  .map(({ x, y, color }) => ({ x: Number((24 + x).toFixed(2)), y: Number((24 + y).toFixed(2)), color }));

/** The big field from high above: a butterfly out of nothing but flowers. */
export function FlowerButterfly() {
  return (
    <>
      <circle cx="24" cy="24" r="21.6" fill="#8fd45f" stroke="#6fb843" strokeWidth="1.6" />
      {FLOWERS.map(({ x, y, color }) => (
        <circle key={`${x} ${y}`} data-flower="" cx={x} cy={y} r="1.36" fill={color} />
      ))}
    </>
  );
}
