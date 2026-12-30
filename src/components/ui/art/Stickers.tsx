import type { ReactNode } from "react";
import type { BadgeId } from "@/game/logic/progression";
import type { JobKind, LittleKind, PuzzleId, TreasureKind, WorldId } from "@/game/world/types";
import { MUSIC_BOX_COLOURS, MUSIC_GOLD } from "../../canvas/lib/palette";
import { cx } from "../kit/cx";
import { Anchor, BerthArt, CompassArt, GlassFloat, HarbourArt, NetArt, PufflingArt, RegattaArt, SharesArt, ShopArt, TallyArt } from "./harbourArt";
import {
  BeatAndRest,
  Buglet,
  DoubleDew,
  Garden,
  LittleFlower,
  MatchingWings,
  PetalCake,
  PondLaps,
  ProppedSeedling,
  SeedRows,
  Toadstool,
} from "./gardenArt";
import { City, HoverHop, LittleCog, MirrorBeam, RobotCards, SparkLoop, ThreeGears, TwoBoxes, WoundRobot } from "./cityArt";
import { Joey } from "./cityFaces";
import {
  CastleGallop,
  CastleLibrary,
  LittleCrown,
  LittleCushion,
  LittleDragon,
  LittleTowers,
  MoatLetters,
  OpenShutters,
  RhymeBanners,
  RoyalOrders,
  StorybookCastle,
  StoryTapestry,
} from "./castleArt";
import { Batling, CoasterHills, Fairground, GolfGreen, HoopPegs, MarbleBall, PaperLantern, QuarterWheel, SoftAnimal, StageTiles } from "./funfairArt";
import { AirfieldView, BigPinwheel, DrawnKite, LevelHolds, LittleGlider, ParcelDrop, PhotoOfHeart, PlaneThroughRing, SingingBlades, StarWings, TwoClouds, TwoHeights } from "./airfieldArt";
import { AllAboard, CloudFace, FamilyPhoto, FlowerButterfly, FollowMe, MiloHimself, ParadeFromAbove, Snore, WakingCloud } from "./chapterArt";
import { spikePoints } from "./points";
import { Fawn, Junction, LittleSleeper, RAILWAY_GAME_ART, ShinyBell } from "./railwayArt";

/**
 * Little colour pictures drawn for this game: the things Milo collects and
 * the stickers he earns. Plain SVG, so they look the same on every device.
 */

function starPoints(cx: number, cy: number, outer: number, inner: number, turn = 0): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + turn + (i * Math.PI) / 5;
    points.push(`${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return points.join(" ");
}

interface StickerProps {
  className?: string;
}

function Sticker({ className, children }: StickerProps & { children: ReactNode }) {
  return (
    <svg className={cx("sticker", className)} viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function Star({ x = 24, y = 25.5, size = 19, turn = 0 }: { x?: number; y?: number; size?: number; turn?: number }) {
  return (
    <>
      <polygon
        points={starPoints(x, y, size, size * 0.5, turn)}
        fill="#ffd84a"
        stroke="#f0a202"
        strokeWidth={size * 0.2}
        strokeLinejoin="round"
      />
      <polygon points={starPoints(x, y, size * 0.9, size * 0.45, turn)} fill="#ffd84a" />
      <polygon points={starPoints(x - size * 0.06, y - size * 0.08, size * 0.5, size * 0.26, turn)} fill="#ffec99" />
      <circle cx={x - size * 0.2} cy={y - size * 0.28} r={size * 0.09} fill="#fff" />
    </>
  );
}

function Sparkle({ x, y, size, fill = "#fff" }: { x: number; y: number; size: number; fill?: string }) {
  const s = size;
  const c = size * 0.22;
  return (
    <path
      d={`M${x} ${y - s}Q${x + c} ${y - c} ${x + s} ${y}Q${x + c} ${y + c} ${x} ${y + s}Q${x - c} ${y + c} ${x - s} ${y}Q${x - c} ${y - c} ${x} ${y - s}Z`}
      fill={fill}
    />
  );
}

function Duckling() {
  return (
    <>
      <path d="M9.5 31.5q-5.5-5.5-1-9.5 2.5 5.5 7.5 6.5Z" fill="#f6cf45" />
      <ellipse cx="21.5" cy="31.5" rx="14" ry="10.5" fill="#ffe36e" />
      <circle cx="31" cy="17.5" r="9.8" fill="#ffe36e" />
      <ellipse cx="19" cy="32.5" rx="7.2" ry="5" fill="#f6cf45" />
      <path d="M39 15.3l6.5 3-6.5 3.4Z" fill="#ffa63d" stroke="#ffa63d" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="33.8" cy="15.3" r="2" fill="#3b2a33" />
      <circle cx="34.4" cy="14.7" r="0.7" fill="#fff" />
      <circle cx="29.5" cy="21.3" r="2.3" fill="#ff9db6" opacity="0.75" />
    </>
  );
}

/** One of Penny's chicks: grey fluff, a dark cap, a white face and a pink scarf. */
function Chick() {
  return (
    <>
      <ellipse cx="10.5" cy="32" rx="3.2" ry="6.5" fill="#98a3bb" transform="rotate(14 10.5 32)" />
      <ellipse cx="37.5" cy="32" rx="3.2" ry="6.5" fill="#98a3bb" transform="rotate(-14 37.5 32)" />
      <ellipse cx="19" cy="44.2" rx="4" ry="1.8" fill="#ffa63d" />
      <ellipse cx="29" cy="44.2" rx="4" ry="1.8" fill="#ffa63d" />
      <ellipse cx="24" cy="33" rx="13" ry="11.5" fill="#b4bdd0" />
      <ellipse cx="24" cy="35.5" rx="8" ry="7.5" fill="#fff" />
      <circle cx="24" cy="16.5" r="11" fill="#5d6a8f" />
      <path d="M24 12.5c3-3.6 9-1.6 9 4 0 5-4.5 8.5-9 8.5s-9-3.5-9-8.5c0-5.6 6-7.6 9-4Z" fill="#fff" />
      <path d="M21.5 19.5h5L24 23.3Z" fill="#ffa63d" stroke="#ffa63d" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="19.5" cy="16.8" r="1.9" fill="#3b2a33" />
      <circle cx="28.5" cy="16.8" r="1.9" fill="#3b2a33" />
      <path d="M13.5 26q10.5 4.8 21 0" fill="none" stroke="#ff8fb3" strokeWidth="4.2" strokeLinecap="round" />
    </>
  );
}

function Berries() {
  return (
    <>
      <path d="M24.5 15q1.5-8.5 10-9.5 0.5 8-10 9.5Z" fill="#51cf66" />
      <path d="M24 17v-5.5" fill="none" stroke="#36a34a" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="14.5" cy="26" r="10" fill="#ff5d5d" />
      <circle cx="33.5" cy="26" r="10" fill="#4dabf7" />
      <circle cx="24" cy="34.5" r="10" fill="#ffd43b" />
      <g fill="#fff" opacity="0.6">
        <ellipse cx="11" cy="22" rx="2.6" ry="1.8" transform="rotate(-35 11 22)" />
        <ellipse cx="30" cy="22" rx="2.6" ry="1.8" transform="rotate(-35 30 22)" />
        <ellipse cx="20.5" cy="30.5" rx="2.6" ry="1.8" transform="rotate(-35 20.5 30.5)" />
      </g>
    </>
  );
}

function Shapes() {
  return (
    <>
      <rect x="23" y="6" width="19" height="19" rx="4.5" fill="#4dabf7" transform="rotate(9 32.5 15.5)" />
      <circle cx="15" cy="17" r="10.5" fill="#ff6b6b" />
      <path d="M24 26.5 37.5 42.5h-27Z" fill="#51cf66" stroke="#51cf66" strokeWidth="4" strokeLinejoin="round" />
    </>
  );
}

/** A plate of three berries beside the numeral 3: Finn's counting game. */
function Counting() {
  return (
    <>
      <circle cx="19" cy="28" r="16" fill="#7cc4f5" />
      <circle cx="19" cy="28" r="12.3" fill="#fff" />
      <circle cx="19" cy="21.8" r="4.4" fill="#ff5d7a" />
      <circle cx="13.3" cy="31.5" r="4.4" fill="#ff5d7a" />
      <circle cx="24.7" cy="31.5" r="4.4" fill="#ff5d7a" />
      <g fill="#fff" opacity="0.65">
        <circle cx="17.6" cy="20.3" r="1.2" />
        <circle cx="11.9" cy="30" r="1.2" />
        <circle cx="23.3" cy="30" r="1.2" />
      </g>
      <rect x="28" y="3" width="17" height="17" rx="4.5" fill="#f5c400" />
      <text x="36.5" y="17" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3d3a78">
        3
      </text>
    </>
  );
}

function Fish({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-12 0-21-7.5v15Z" fill="#ff9d57" stroke="#ff9d57" strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#3fb9e6" />
      <path d="M-13.6 2A14 8.5 0 0 0 13.6 2Q0 5.5-13.6 2Z" fill="#d6f5ff" />
      <circle cx="7.5" cy="-2.2" r="2.6" fill="#fff" />
      <circle cx="8.1" cy="-2.2" r="1.4" fill="#3b2a33" />
    </g>
  );
}

/** A big fish and a small fish: Wally's size game. */
function Fishes() {
  return (
    <>
      <Fish x={26.5} y={17} size={1} />
      <Fish x={18} y={36.5} size={0.56} />
      <circle cx="36" cy="33" r="2.3" fill="#fff" opacity="0.8" />
      <circle cx="40.5" cy="39.5" r="1.5" fill="#fff" opacity="0.8" />
    </>
  );
}

function Snowflake({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g stroke="#fff" strokeWidth={size * 0.3} strokeLinecap="round">
      {[0, 60, 120].map((turn) => (
        <path key={turn} d={`M${x - size} ${y}H${x + size}`} transform={`rotate(${turn} ${x} ${y})`} />
      ))}
    </g>
  );
}

/** A snowman in a scarf and a blue hat: Snowflake Hills. */
function Snowman() {
  return (
    <>
      <circle cx="24" cy="34" r="11.5" fill="#fff" stroke="#bcd0ee" strokeWidth="1.5" />
      <circle cx="24" cy="18" r="8.5" fill="#fff" stroke="#bcd0ee" strokeWidth="1.5" />
      <path d="M15.8 24q8.2 4.4 16.4 0" fill="none" stroke="#ff7a66" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M29.8 26.2 32 33.5" fill="none" stroke="#ff7a66" strokeWidth="4" strokeLinecap="round" />
      <circle cx="21" cy="16" r="1.5" fill="#3b2a33" />
      <circle cx="27" cy="16" r="1.5" fill="#3b2a33" />
      <path d="M24 18.3 31.5 20 24 21.6Z" fill="#ffa63d" stroke="#ffa63d" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="24" cy="32" r="1.4" fill="#5d6a8f" />
      <circle cx="24" cy="37.5" r="1.4" fill="#5d6a8f" />
      <rect x="19" y="3.2" width="10" height="8" rx="1.8" fill="#5468c4" />
      <path d="M16.5 11h15" fill="none" stroke="#5468c4" strokeWidth="3.2" strokeLinecap="round" />
    </>
  );
}

/** A baby turtle: a sunny shell on four flippers, with its head held high. */
function Hatchling() {
  return (
    <>
      <path d="M5 33.5 1.5 37l5 0.5Z" fill="#a5e3b4" stroke="#a5e3b4" strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="8" cy="39.5" rx="6.2" ry="3.4" fill="#84d09a" transform="rotate(-18 8 39.5)" />
      <ellipse cx="35.5" cy="39.8" rx="7" ry="3.6" fill="#84d09a" transform="rotate(16 35.5 39.8)" />
      <path d="M37.5 19.5 33.5 33" fill="none" stroke="#a5e3b4" strokeWidth="8.5" strokeLinecap="round" />
      <circle cx="38" cy="15.5" r="8.3" fill="#a5e3b4" />
      <path d="M4 36a16 16.5 0 0 1 32 0Z" fill="#ffd27a" />
      <g fill="#f0b455">
        <path d="M20 23l4.6 2.7v5.4L20 33.8l-4.6-2.7v-5.4Z" />
        <ellipse cx="9.4" cy="31.3" rx="2.7" ry="2.3" />
        <ellipse cx="30.6" cy="31.3" rx="2.7" ry="2.3" />
      </g>
      <path d="M3.5 36h33" fill="none" stroke="#fff0bf" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="40.7" cy="14" r="2" fill="#3b2a33" />
      <circle cx="41.3" cy="13.4" r="0.7" fill="#fff" />
      <circle cx="37.2" cy="19.2" r="2.2" fill="#ff9db6" opacity="0.75" />
    </>
  );
}

/** A scallop shell seen from above, its hinge at the bottom. About 20 wide and 18 tall at size 1. */
/** A scallop shell: pink, as on the beach, unless it is given colours of its own. */
const PINK_SHELL = { fill: "#ff8fb3", foot: "#f06a97", rib: "#ffd0df" } as const;

function Scallop({
  x,
  y,
  size = 1,
  turn = 0,
  colors = PINK_SHELL,
}: {
  x: number;
  y: number;
  size?: number;
  turn?: number;
  colors?: { fill: string; foot: string; rib: string };
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M-4.3 9.5h8.6L2.6 5.5h-5.2Z" fill={colors.foot} stroke={colors.foot} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M0 7.5-10-1.5a10.6 10.6 0 0 1 20 0Z" fill={colors.fill} stroke={colors.fill} strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M0 6.5V-7.6M0 6.5-4.3-6.7M0 6.5 4.3-6.7M0 6.5-7.8-3.8M0 6.5 7.8-3.8"
        fill="none"
        stroke={colors.rib}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </g>
  );
}

function Starfish({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <>
      <polygon
        points={starPoints(x, y, size, size * 0.46, turn)}
        fill="#ff9d57"
        stroke="#ff9d57"
        strokeWidth={size * 0.34}
        strokeLinejoin="round"
      />
      <circle cx={x} cy={y} r={size * 0.2} fill="#ffd2a8" />
    </>
  );
}

/** A row of shells on a driftwood board with one place still open, and two shells to choose from: Coral's pattern game. */
function Patterns() {
  return (
    <>
      <rect x="2" y="8.5" width="44" height="15.5" rx="5" fill="#d9b377" />
      <rect x="2" y="6.5" width="44" height="15.5" rx="5" fill="#f3d9a6" />
      <Scallop x={8.6} y={14.2} size={0.44} />
      <Starfish x={18.9} y={14.4} size={3.5} />
      <Scallop x={29.1} y={14.2} size={0.44} />
      <circle cx="39.4" cy="14.2" r="4.1" fill="#d9b377" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.3 1.9" />
      <Scallop x={14} y={36} size={0.86} turn={-12} />
      <Starfish x={34.5} y={36} size={7.4} turn={0.25} />
    </>
  );
}

function Coconut({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#8a5a3c" />
      <path
        d={`M${x - r * 0.72} ${y - r * 0.3}A${r * 0.8} ${r * 0.8} 0 0 1 ${x + r * 0.1} ${y - r * 0.78}`}
        fill="none"
        stroke="#b98562"
        strokeWidth={r * 0.26}
        strokeLinecap="round"
      />
      <g fill="#4a2c1c">
        <circle cx={x - r * 0.26} cy={y + r * 0.12} r={r * 0.13} />
        <circle cx={x + r * 0.3} cy={y + r * 0.12} r={r * 0.13} />
        <circle cx={x + r * 0.02} cy={y + r * 0.5} r={r * 0.13} />
      </g>
    </>
  );
}

/** One coconut and two more on a big leaf, beside the numeral 3: Mango's adding game. */
function Adding() {
  return (
    <>
      <path d="M2.5 31Q24 9.5 45.5 31 24 52.5 2.5 31Z" fill="#6fd08a" />
      <path d="M5 31h38" fill="none" stroke="#4db372" strokeWidth="1.6" strokeLinecap="round" />
      <Coconut x={12.5} y={31} r={5.6} />
      <path d="M22.3 27.4v7.2M18.7 31h7.2" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <Coconut x={32} y={26.6} r={5} />
      <Coconut x={35.3} y={35.6} r={5} />
      <rect x="29" y="2" width="17" height="17" rx="4.5" fill="#f5c400" />
      <text x="37.5" y="16" textAnchor="middle" fontSize="15" fontWeight="700" fill="#3d3a78">
        3
      </text>
    </>
  );
}

function Wave({ y, stroke = "#3fb9d6" }: { y: number; stroke?: string }) {
  return <path d={`M3.5 ${y}q5.1-4.4 10.25 0t10.25 0 10.25 0 10.25 0`} fill="none" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />;
}

/** A big pink seashell by the water, with a starfish beside it: Seashell Bay. */
function Seashell() {
  return (
    <>
      <Wave y={44} />
      <Scallop x={22.5} y={21.5} size={1.72} turn={-6} />
      <Starfish x={39} y={36.5} size={5.6} turn={0.3} />
    </>
  );
}

/** The hot-air balloon that flies between the worlds. */
function Balloon() {
  return (
    <>
      <path d="M19.5 35 20.5 39M28.5 35 27.5 39" fill="none" stroke="#b97f4a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 3.5c9.5 0 15.5 6.5 15.5 14.5 0 7.5-6 13-10.3 16.5H18.8C14.5 31 8.5 25.5 8.5 18c0-8 6-14.5 15.5-14.5Z" fill="#ff6b6b" />
      <path d="M24 3.5c4.5 0 7.5 6.5 7.5 14.5 0 7.5-2.7 13-4.6 16.5h-5.8C19.2 31 16.5 25.5 16.5 18c0-8 3-14.5 7.5-14.5Z" fill="#ffd43b" />
      <path d="M24 3.5c1.6 0 2.6 6.5 2.6 14.5 0 7.5-.9 13-1.5 16.5h-2.2c-.6-3.5-1.5-9-1.5-16.5 0-8 1-14.5 2.6-14.5Z" fill="#4dabf7" />
      <rect x="18.5" y="38.5" width="11" height="7.5" rx="2.2" fill="#d9a066" />
      <path d="M18.5 41.3h11" fill="none" stroke="#b97f4a" strokeWidth="1.4" />
    </>
  );
}

const RAINBOW_BANDS = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#b197fc"] as const;

function Rainbow() {
  return (
    <>
      {RAINBOW_BANDS.map((color, i) => {
        const radius = 20 - i * 2.9;
        return (
          <path
            key={color}
            d={`M${24 - radius} 35a${radius} ${radius} 0 0 1 ${radius * 2} 0`}
            fill="none"
            stroke={color}
            strokeWidth="3.1"
          />
        );
      })}
      <g fill="#fff">
        <circle cx="7.5" cy="36" r="5.5" />
        <circle cx="13" cy="37.5" r="4.2" />
        <circle cx="40.5" cy="36" r="5.5" />
        <circle cx="35" cy="37.5" r="4.2" />
      </g>
    </>
  );
}

/** One of Hattie's hoglets: a ball of prickles with a bare little face and a button nose. */
function Hoglet() {
  return (
    <>
      <polygon
        points={spikePoints(20.5, 28, 17, 12.5, 10, 140, 332, 0.9)}
        fill="#ab7850"
        stroke="#ab7850"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <ellipse cx="21" cy="29" rx="13.8" ry="11.5" fill="#c79368" />
      <path
        d="M11.6 25.4l1.4-3.2 1.7 3M17.4 23.4l1.5-3.3 1.6 3.2M14.6 32.6l1.4-3.2 1.7 3M20.6 30.2l1.4-3.2 1.6 3.1"
        fill="none"
        stroke="#f6dcb4"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="16.5" cy="41.2" rx="3.8" ry="2" fill="#f4cba3" />
      <ellipse cx="28.5" cy="41.6" rx="3.8" ry="2" fill="#f4cba3" />
      <path d="M36 25 45.3 31.6 36.5 37Z" fill="#fff0d8" stroke="#fff0d8" strokeWidth="2.4" strokeLinejoin="round" />
      <ellipse cx="31.5" cy="31.2" rx="9.3" ry="8.6" fill="#fff0d8" />
      <circle cx="27" cy="21.8" r="3.5" fill="#c79368" />
      <circle cx="27.2" cy="22" r="1.8" fill="#ffc9b8" />
      <circle cx="45" cy="31.5" r="2.2" fill="#4a2f2a" />
      <circle cx="35.2" cy="28" r="2" fill="#3b2a33" />
      <circle cx="35.8" cy="27.4" r="0.7" fill="#fff" />
      <circle cx="32" cy="33.8" r="2.3" fill="#ffb3a6" opacity="0.8" />
      <path d="M38.6 35q1.8 1 3.4-0.2" fill="none" stroke="#4a2f2a" strokeWidth="1.1" strokeLinecap="round" />
    </>
  );
}

/** A card with the letter A beside an apple: Sadie's first-letters game. */
function Letters() {
  return (
    <>
      <rect x="2.5" y="5.5" width="27" height="27" rx="6" fill="#3aa9a6" />
      <rect x="2.5" y="3.5" width="27" height="27" rx="6" fill="#4fc4c0" />
      <rect x="6" y="7" width="20" height="20" rx="3.5" fill="#fffaf0" />
      <text x="16" y="24.2" textAnchor="middle" fontSize="20" fontWeight="700" fill="#3d3a78">
        A
      </text>
      <path
        d="M33 24.6c-5.6-3-11 0.8-11 7.4 0 6.4 4.6 11.5 8.2 11.5 1.3 0 1.9-0.6 2.8-0.6s1.5 0.6 2.8 0.6c3.6 0 8.2-5.1 8.2-11.5 0-6.6-5.4-10.4-11-7.4Z"
        fill="#ee4b46"
      />
      <ellipse cx="27.3" cy="30.5" rx="1.7" ry="2.8" fill="#ffb3ad" transform="rotate(28 27.3 30.5)" />
      <path d="M33 25.2q0.2-3.3 2.2-5" fill="none" stroke="#7a5a3a" strokeWidth="2" strokeLinecap="round" />
      <path d="M35.2 21.4q3.6-3.6 7.6-1.8-2.4 4.6-7.6 1.8Z" fill="#57b85a" />
    </>
  );
}

/** A pumpkin, with a number on a label when it is one of Rosie's. */
function Pumpkin({ x, y, r, n }: { x: number; y: number; r: number; n?: number }) {
  return (
    <>
      <path
        d={`M${x} ${y - r * 0.72}q${r * 0.1}-${r * 0.42} ${r * 0.5}-${r * 0.5}`}
        fill="none"
        stroke="#7c9a48"
        strokeWidth={r * 0.3}
        strokeLinecap="round"
      />
      <ellipse cx={x} cy={y} rx={r} ry={r * 0.8} fill="#ff9a3a" />
      <ellipse cx={x} cy={y} rx={r * 0.52} ry={r * 0.8} fill="none" stroke="#e97a2c" strokeWidth={r * 0.1} />
      {n !== undefined && (
        <>
          <circle cx={x} cy={y + r * 0.04} r={r * 0.56} fill="#fff6e6" />
          <text x={x} y={y + r * 0.42} textAnchor="middle" fontSize={r * 1.05} fontWeight="700" fill="#3d3a78">
            {n}
          </text>
        </>
      )}
    </>
  );
}

/** Pumpkins 1 and 3 on a board with an open place between them, and pumpkin 2 on its way there: Rosie's missing-number game. */
function Sequence() {
  return (
    <>
      <rect x="2" y="28.5" width="44" height="17" rx="5" fill="#d9b377" />
      <rect x="2" y="26.5" width="44" height="17" rx="5" fill="#f3d9a6" />
      <Pumpkin x={10} y={35.2} r={6.2} n={1} />
      <circle cx="24" cy="35" r="5.4" fill="#d9b377" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.3 1.9" />
      <Pumpkin x={38} y={35.2} r={6.2} n={3} />
      <Pumpkin x={24} y={15} r={10} n={2} />
      <Sparkle x={6.5} y={13} size={4.2} fill="#ffd84a" />
      <Sparkle x={42} y={9.5} size={3.2} fill="#ffd84a" />
    </>
  );
}

/** A maple leaf, drawn to the outline of the ones that lie in the meadow's grass. `size` is its length. */
function MapleLeaf({ x, y, size, turn = 0, fill, vein }: { x: number; y: number; size: number; turn?: number; fill: string; vein: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M0 .4V.64" fill="none" stroke={vein} strokeWidth=".055" strokeLinecap="round" />
      <path
        d="M0 .42 .15 .3 .46 .34 .33 .1 .5-.1 .25-.13 .29-.36 .11-.27 0-.5-.11-.27-.29-.36-.25-.13-.5-.1-.33 .1-.46 .34-.15 .3Z"
        fill={fill}
        stroke={fill}
        strokeWidth=".07"
        strokeLinejoin="round"
      />
      <path d="M0 .4V-.36M0 .22 .3 .2M0 .22-.3 .2M0 .12 .34-.05M0 .12-.34-.05M0-.02 .2-.26M0-.02-.2-.26" fill="none" stroke={vein} strokeWidth=".035" strokeLinecap="round" />
    </g>
  );
}

/** Two maple leaves in their autumn colours and a pumpkin: Maple Meadow. */
function Maple() {
  return (
    <>
      <MapleLeaf x={31.5} y={15.5} size={25} turn={24} fill="#ffb629" vein="#e8890c" />
      <MapleLeaf x={18.5} y={19.5} size={33} turn={-14} fill="#f2603a" vein="#c9412a" />
      <Pumpkin x={34} y={36.5} r={9} />
    </>
  );
}

/** One of Tessa's little ones: a baby triceratops with a frill as big as its head. */
function Trike() {
  return (
    <>
      <ellipse cx="24" cy="18.5" rx="17.5" ry="13.5" fill="#ffc9a8" />
      <g fill="#fff0b8">
        <circle cx="9.2" cy="15.5" r="1.7" />
        <circle cx="14.2" cy="9.2" r="1.7" />
        <circle cx="24" cy="6.8" r="1.7" />
        <circle cx="33.8" cy="9.2" r="1.7" />
        <circle cx="38.8" cy="15.5" r="1.7" />
      </g>
      <ellipse cx="24" cy="39" rx="11.5" ry="6.8" fill="#f79584" />
      <ellipse cx="24" cy="40.6" rx="6.6" ry="4" fill="#fff0e6" />
      <ellipse cx="15.5" cy="44.2" rx="3.6" ry="1.9" fill="#fff0e6" />
      <ellipse cx="32.5" cy="44.2" rx="3.6" ry="1.9" fill="#fff0e6" />
      <ellipse cx="24" cy="27" rx="12.8" ry="11" fill="#ffb3a6" />
      <g fill="#fffaf0" stroke="#fffaf0" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M16.6 19.6 14.6 11.8 20.2 17.6Z" />
        <path d="M31.4 19.6 33.4 11.8 27.8 17.6Z" />
        <path d="M22.3 30.6 24 26.2 25.7 30.6Z" />
      </g>
      <ellipse cx="24" cy="34.2" rx="5.2" ry="3.6" fill="#ffdc94" />
      <path d="M21.6 35q2.4 1.5 4.8 0" fill="none" stroke="#dfa245" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="18.2" cy="25.6" r="2.1" fill="#3b2a33" />
      <circle cx="29.8" cy="25.6" r="2.1" fill="#3b2a33" />
      <circle cx="18.9" cy="24.9" r="0.75" fill="#fff" />
      <circle cx="30.5" cy="24.9" r="0.75" fill="#fff" />
      <circle cx="14.6" cy="30.6" r="2.1" fill="#ff8fa0" opacity="0.8" />
      <circle cx="33.4" cy="30.6" r="2.1" fill="#ff8fa0" opacity="0.8" />
    </>
  );
}

/** The two halves of a spotted eggshell, a little apart: Stella's game. */
function Halves() {
  return (
    <>
      <g transform="rotate(-11 24 13)">
        <path
          d="M11 21C11 9.5 17 3.5 24 3.5S37 9.5 37 21l-3.25-3.2-3.25 3.2-3.25-3.2L24 21l-3.25-3.2L17.5 21l-3.25-3.2Z"
          fill="#ffb3cf"
          stroke="#f783ac"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <g fill="#fff0f6">
          <circle cx="18" cy="12.5" r="2.3" />
          <circle cx="27.5" cy="9.5" r="1.8" />
          <circle cx="30.5" cy="15.5" r="2" />
        </g>
      </g>
      <path
        d="M10 29.5l3.5 3.2 3.5-3.2 3.5 3.2 3.5-3.2 3.5 3.2 3.5-3.2 3.5 3.2 3.5-3.2C38 40 32 45 24 45S10 40 10 29.5Z"
        fill="#ffb3cf"
        stroke="#f783ac"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <g fill="#fff0f6">
        <circle cx="17" cy="37.5" r="2.2" />
        <circle cx="25.5" cy="40.5" r="1.8" />
        <circle cx="31" cy="36" r="2.1" />
      </g>
      <Sparkle x={41.5} y={24.5} size={3.6} fill="#ffd84a" />
      <Sparkle x={6} y={23.5} size={2.8} fill="#ffd84a" />
    </>
  );
}

/** A long-necked dinosaur seen from the side, all in one colour: as a toy, and as its own shadow. */
function LongNeck({ fill }: { fill: string }) {
  return (
    <g fill={fill} stroke={fill} strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="21.5" cy="30" rx="11.5" ry="7.2" />
      <path d="M29.5 27.5Q36.5 22 35.5 12" fill="none" strokeWidth="5.6" />
      <ellipse cx="37.2" cy="10.4" rx="4.8" ry="3.5" />
      <path d="M12 29Q5.5 30 3.2 36" fill="none" strokeWidth="4" />
      <rect x="14" y="33" width="4.8" height="8.8" rx="2.1" strokeWidth="0.6" />
      <rect x="25.2" y="33" width="4.8" height="8.8" rx="2.1" strokeWidth="0.6" />
    </g>
  );
}

/** The spots, the eye and the smile that turn the plain shape into a friendly dinosaur. */
function LongNeckFace({ spot }: { spot: string }) {
  return (
    <>
      <g fill={spot}>
        <circle cx="17.5" cy="27.5" r="2" />
        <circle cx="23.5" cy="30.5" r="1.6" />
        <circle cx="26.5" cy="26" r="1.3" />
        <circle cx="34" cy="20.5" r="1.2" />
      </g>
      <circle cx="38.3" cy="9.6" r="1.15" fill="#3b2a33" />
      <circle cx="38.7" cy="9.2" r="0.4" fill="#fff" />
      <path d="M38.2 12q1.6 0.6 2.8-0.4" fill="none" stroke="#3b2a33" strokeWidth="0.8" strokeLinecap="round" />
    </>
  );
}

/** A wooden dinosaur and the shadow it fits: Rory's game. */
function Shadows() {
  return (
    <>
      <g transform="translate(9.5 9) scale(0.8)" opacity="0.5">
        <LongNeck fill="#4a4f6e" />
      </g>
      <g transform="translate(0.5 0.5) scale(0.8)">
        <LongNeck fill="#7fd67a" />
        <LongNeckFace spot="#bdf0b4" />
      </g>
    </>
  );
}

/** A leaf for Benny's branch. */
function BranchLeaf({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M0 0Q-5.2-6.5 0-14.5Q5.2-6.5 0 0Z" fill="#69c765" stroke="#4fae55" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M0-1.5V-10.5" fill="none" stroke="#4fae55" strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

/** A branch with three leaves left and two eaten: Benny's taking-away game. */
function Subtracting() {
  return (
    <>
      <path d="M3.5 33.5Q24 29 44.5 33.5" fill="none" stroke="#b98863" strokeWidth="4.2" strokeLinecap="round" />
      <BranchLeaf x={9} y={31.5} turn={-8} />
      <BranchLeaf x={18.5} y={30.5} turn={4} />
      <BranchLeaf x={28} y={30.5} turn={-3} />
      {/* Where the two eaten leaves were, only the stalks are left. */}
      <g fill="none" stroke="#4fae55" strokeWidth="1.4" strokeLinecap="round">
        <path d="M35.5 31.2v-3.6M41.5 32.4l0.6-3.5" />
      </g>
      <g fill="none" stroke="#9fd69a" strokeWidth="1.1" strokeDasharray="1.8 1.8" strokeLinejoin="round">
        <path d="M35.5 27.6Q30.8 21.6 35.5 14.2Q40.2 21.6 35.5 27.6Z" />
      </g>
      <circle cx="24" cy="41.5" r="5" fill="#fff" />
      <path d="M21 41.5h6" stroke="#f0537f" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

/** Red paint and yellow paint, and the orange where they meet: Annie's mixing game. */
function Mixing() {
  return (
    <>
      <circle cx="17" cy="20" r="12" fill="#ff5252" />
      <circle cx="31" cy="20" r="12" fill="#ffd43b" />
      <path d="M24 10.25A12 12 0 0 1 24 29.75A12 12 0 0 1 24 10.25Z" fill="#ff9430" />
      {/* A brush, wet with the new colour. */}
      <path d="M12 44.5 27 36.5" fill="none" stroke="#b98863" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M26 34.2l4.6-1.2 1.8 3.4-3.6 2.6Z" fill="#cfd5e6" stroke="#cfd5e6" strokeWidth="1" strokeLinejoin="round" />
      <path d="M30.6 33l6.8-4.6q2.6 3.6-0.6 6.4l-4.4 1.6Z" fill="#ff9430" stroke="#ff9430" strokeWidth="1.2" strokeLinejoin="round" />
    </>
  );
}

/** A cut gem with a facet in every colour of the rainbow. */
function Gem() {
  return (
    <>
      <path d="M13 11h22l8.5 10L24 43.5 4.5 21Z" fill="#fff" stroke="#fff" strokeWidth="4.4" strokeLinejoin="round" />
      <path d="M13 11 4.5 21h13Z" fill="#ff7fa5" />
      <path d="M13 11h22l-4.5 10h-13Z" fill="#ffd84a" />
      <path d="M35 11l8.5 10h-13Z" fill="#ff9f43" />
      <path d="M4.5 21h13L24 43.5Z" fill="#6bdc7a" />
      <path d="M17.5 21h13L24 43.5Z" fill="#5aa9ff" />
      <path d="M30.5 21h13L24 43.5Z" fill="#a685ff" />
      <path d="M13 11h22l8.5 10L24 43.5 4.5 21ZM4.5 21h39M13 11l4.5 10L24 43.5l6.5-22.5L35 11" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" opacity="0.85" />
      <path d="M15.5 13.5h6l-2 4.5h-7.5Z" fill="#fff" opacity="0.6" />
    </>
  );
}

/** The rainbow gem, a little smaller and higher, to leave room under it for where it was hidden. */
function SmallGem() {
  return (
    <g transform="translate(24 24.5) scale(0.7) translate(-24 -27.25)">
      <Gem />
    </g>
  );
}

/** A dinosaur's footprint: a round heel and three toes. */
function Footprint({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} fill="#4fa85c">
      <ellipse cx="0" cy="0.25" rx="0.62" ry="0.56" />
      <ellipse cx="-0.62" cy="-0.5" rx="0.26" ry="0.36" transform="rotate(-28 -0.62 -0.5)" />
      <ellipse cx="0" cy="-0.76" rx="0.26" ry="0.38" />
      <ellipse cx="0.62" cy="-0.5" rx="0.26" ry="0.36" transform="rotate(28 0.62 -0.5)" />
    </g>
  );
}

/** A friendly long-necked dinosaur on a green hill, with bubbles in the air: Dino Valley. */
function Dino() {
  return (
    <>
      <path d="M0 48V41Q24 31 48 41v7Z" fill="#7fcf6a" />
      <g fill="#fff" opacity="0.85">
        <circle cx="9.5" cy="11" r="3.4" />
        <circle cx="17.5" cy="5.5" r="2.1" />
        <circle cx="6" cy="20.5" r="1.6" />
      </g>
      <g fill="#bfeecb">
        <circle cx="8.6" cy="10" r="1.1" />
        <circle cx="17" cy="5" r="0.7" />
      </g>
      <g transform="translate(2 1.5)">
        <LongNeck fill="#5fb4f0" />
        <LongNeckFace spot="#b4defb" />
      </g>
    </>
  );
}

/** A tulip head: three points on top and a round cup below. Its stem joins at (x, y + 2). */
function Tulip({ x, y, fill, shade }: { x: number; y: number; fill: string; shade: string }) {
  return (
    <>
      <path d={`M${x - 4.6} ${y - 6}l2.3 2.6 2.3-3.2 2.3 3.2 2.3-2.6v4a4.6 4.6 0 0 1-9.2 0Z`} fill={fill} />
      <path d={`M${x} ${y - 6.6}l2.3 3.2 2.3-2.6v4a4.6 4.6 0 0 1-4.6 4.6Z`} fill={shade} />
    </>
  );
}

/** A water drop, its point at the top. */
function Drop({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size})`}
      d="M0 -3.6C-1.8 -1.2 -2.6 0.2 -2.6 1.2a2.6 2.6 0 0 0 5.2 0c0-1-0.8-2.4-2.6-4.8Z"
      fill="#4dabf7"
    />
  );
}

/** Three tulips in a bed of earth, with water drops falling on them: the thirsty flowers, watered. */
function Flowers() {
  return (
    <>
      <path d="M4 45.5Q24 35 44 45.5v2.5H4Z" fill="#8a5a3b" />
      <path d="M14 41V26M24 39V19M34 41V27" fill="none" stroke="#4fa85c" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 37q-5.5-.5-7-6.5 5.5.5 7 6.5ZM24 33q5.5-.5 7.5-6.5-6 .5-7.5 6.5ZM34 36q-5.5 0-6.5-5.5 5.5.5 6.5 5.5Z" fill="#69c06e" />
      <Tulip x={14} y={24} fill="#ff7fa5" shade="#f0537f" />
      <Tulip x={24} y={17} fill="#ffd43b" shade="#f4b400" />
      <Tulip x={34} y={25} fill="#b197fc" shade="#9775fa" />
      <Drop x={8} y={8.5} />
      <Drop x={41} y={11} size={0.8} />
      <Drop x={34.5} y={5.5} size={0.65} />
    </>
  );
}

/** An ice lantern on the snow with a warm flame inside it, and its glow all round. */
function IceLantern() {
  return (
    <>
      <circle cx="24" cy="26" r="18" fill="#fff3b0" opacity="0.75" />
      <path d="M3 45.5Q24 36 45 45.5v2.5H3Z" fill="#fff" />
      <path d="M14.5 15h19l2 25h-23Z" fill="#cbe6ff" stroke="#7fb8ef" strokeWidth="2" strokeLinejoin="round" />
      <path d="M17.5 18.5h5l-2.2 10" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      <path d="M24 22c3.6 3.4 5.1 6.1 5.1 8.7a5.1 5.1 0 0 1-10.2 0c0-2.6 1.5-5.3 5.1-8.7Z" fill="#ffa62b" />
      <path d="M24 27.2c1.8 1.7 2.5 3 2.5 4.3a2.5 2.5 0 0 1-5 0c0-1.3.7-2.6 2.5-4.3Z" fill="#fff2a6" />
      <path d="M12.5 14.5h23" stroke="#7fb8ef" strokeWidth="3.2" strokeLinecap="round" />
    </>
  );
}

/** A sandcastle with two walls, a tall keep, a door and a red flag. */
function Sandcastle() {
  return (
    <>
      <path d="M2 44.5Q24 39 46 44.5V48H2Z" fill="#f7dc9c" />
      <path
        d="M8 44V26h4v3h3.5v-3H19V15h3.5v3h3v-3H29v11h3.5v3H36v-3h4v18Z"
        fill="#f2c46d"
        stroke="#d99a3c"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M21 44v-6a3 3 0 0 1 6 0v6Z" fill="#c98a3a" />
      <circle cx="13.5" cy="35" r="1.4" fill="#d99a3c" />
      <circle cx="34.5" cy="35" r="1.4" fill="#d99a3c" />
      <path d="M24 15V5" stroke="#8a5a3b" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24.6 5.2 32 7.8 24.6 10.4Z" fill="#ff6b6b" />
    </>
  );
}

/** A pumpkin grown from a seed, with its vine and a big leaf, and a new sprout beside it. */
function PumpkinPatch() {
  return (
    <>
      <path d="M2 45.5Q24 35 46 45.5V48H2Z" fill="#8a5a3b" />
      <path d="M27 16.5q5-8 12.5-5.5" fill="none" stroke="#4fa85c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M36.5 9q7-.5 8 6.5-7 .5-8-6.5Z" fill="#69c06e" />
      <Pumpkin x={22} y={31} r={11.5} />
      <path d="M40 42v-7" stroke="#4fa85c" strokeWidth="2" strokeLinecap="round" />
      <path d="M40 37q-4.2-.3-5-4.4 4.2.2 5 4.4ZM40 35.5q3.8-.4 4.6-4.2-3.8.2-4.6 4.2Z" fill="#69c06e" />
    </>
  );
}

/** A big fossil bone dug up out of a heap of earth, with a sparkle on it. */
function Fossil() {
  const knobs = (r: number) => (
    <>
      <circle cx="12.5" cy="21.6" r={r} />
      <circle cx="12.5" cy="28.4" r={r} />
      <circle cx="35.5" cy="21.6" r={r} />
      <circle cx="35.5" cy="28.4" r={r} />
    </>
  );
  return (
    <>
      <path d="M2 45Q24 32 46 45v3H2Z" fill="#a9744f" />
      <g fill="#8a5a3b">
        <circle cx="10" cy="43" r="1.2" />
        <circle cx="37" cy="41.5" r="1" />
        <circle cx="25" cy="44.5" r="1.1" />
      </g>
      <g transform="rotate(-22 24 25)">
        <g fill="#dcc394">
          <rect x="12" y="20.8" width="24" height="8.4" rx="4.2" />
          {knobs(4.7)}
        </g>
        <g fill="#fff6e0">
          <rect x="12" y="22.2" width="24" height="5.6" rx="2.8" />
          {knobs(3.4)}
        </g>
      </g>
      <Sparkle x={40} y={9} size={4.2} fill="#ffd43b" />
    </>
  );
}

/** One of Ellie's calves: big round ears, pink inside, a little trunk with a curl, and pink cheeks. */
function Calf() {
  return (
    <>
      <ellipse cx="24" cy="40.5" rx="12.5" ry="7" fill="#a2aed8" />
      <ellipse cx="16.8" cy="44.6" rx="3.9" ry="2.2" fill="#f8f4ea" />
      <ellipse cx="31.2" cy="44.6" rx="3.9" ry="2.2" fill="#f8f4ea" />
      <ellipse cx="9.4" cy="22.5" rx="8.6" ry="10.2" fill="#bcc6e6" />
      <ellipse cx="38.6" cy="22.5" rx="8.6" ry="10.2" fill="#bcc6e6" />
      <ellipse cx="10.2" cy="23" rx="5.4" ry="6.9" fill="#ffcad6" />
      <ellipse cx="37.8" cy="23" rx="5.4" ry="6.9" fill="#ffcad6" />
      <circle cx="24" cy="22.5" r="12.6" fill="#bcc6e6" />
      <path d="M21.6 10.6q1.2-4 2.8-0.6 1.4-3.2 3 0.8" fill="none" stroke="#a2aed8" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M24 27v7.6q0 3.6 3.4 3.2" fill="none" stroke="#bcc6e6" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M22.4 30.8h3.2M22.4 33.8h3.2" fill="none" stroke="#a2aed8" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="18.8" cy="21" r="2.1" fill="#3b2a33" />
      <circle cx="29.2" cy="21" r="2.1" fill="#3b2a33" />
      <circle cx="19.5" cy="20.3" r="0.75" fill="#fff" />
      <circle cx="29.9" cy="20.3" r="0.75" fill="#fff" />
      <circle cx="14.6" cy="26.4" r="2.2" fill="#ffa8c0" opacity="0.85" />
      <circle cx="33.4" cy="26.4" r="2.2" fill="#ffa8c0" opacity="0.85" />
    </>
  );
}

/** A giraffe beside an acacia tree just as tall, with a dotted line across their tops: Gigi's game. */
function Heights() {
  return (
    <>
      <path d="M2 45Q24 40.5 46 45v3H2Z" fill="#e5bf63" />
      <path d="M34.5 44.5V22M34.5 29.5l-5.4-5.6M34.5 27l4.6-4.2" fill="none" stroke="#8f6b4f" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="34.5" cy="15.4" rx="11.2" ry="4.4" fill="#6a9e45" />
      <ellipse cx="34.5" cy="12.4" rx="10.4" ry="4.6" fill="#8cc04a" />
      <g fill="#ffd56e" stroke="#ffd56e" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.2 32v12M11.2 33v11M15.4 33v11M18.2 32v12" fill="none" strokeWidth="2.2" />
        <ellipse cx="13.2" cy="30.4" rx="7.4" ry="4.4" strokeWidth="0" />
        <path d="M17.4 29 21.4 15.4" fill="none" strokeWidth="4" />
        <ellipse cx="23" cy="13.4" rx="3.9" ry="2.6" strokeWidth="0" />
      </g>
      <path d="M6 29.2 4.2 34" fill="none" stroke="#c8743f" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="25.9" cy="14.2" rx="1.9" ry="1.6" fill="#fff1d2" />
      <path d="M21.4 11.2 21 8.6M23.2 11 23.3 8.4" fill="none" stroke="#f3b94c" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="21" cy="8.4" r="0.9" fill="#9b5f3c" />
      <circle cx="23.3" cy="8.2" r="0.9" fill="#9b5f3c" />
      <circle cx="23.2" cy="12.8" r="0.8" fill="#3b2a33" />
      <g fill="#e0874a">
        <ellipse cx="10" cy="29.4" rx="1.8" ry="1.4" />
        <ellipse cx="15.4" cy="31.6" rx="1.7" ry="1.3" />
        <ellipse cx="14.4" cy="28" rx="1.1" ry="0.9" />
        <ellipse cx="19.4" cy="23" rx="1" ry="1.2" />
      </g>
      <path d="M16.5 7.3h29" fill="none" stroke="#ff6b6b" strokeWidth="1.4" strokeDasharray="2.2 2" strokeLinecap="round" />
    </>
  );
}

/** A watermelon seen from the side: green, with darker stripes. */
function Melon({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#5bb553" />
      <path
        d={`M${x} ${y - r}v${2 * r}M${x - r * 0.55} ${y - r * 0.82}q${-r * 0.42} ${r * 0.82} 0 ${r * 1.64}M${x + r * 0.55} ${y - r * 0.82}q${r * 0.42} ${r * 0.82} 0 ${r * 1.64}`}
        fill="none"
        stroke="#2f7d3a"
        strokeWidth={r * 0.28}
        strokeLinecap="round"
      />
      <circle cx={x - r * 0.38} cy={y - r * 0.4} r={r * 0.2} fill="#fff" opacity="0.55" />
    </>
  );
}

/** A tray with five holes: three melons in it, and two more dropping in to make five. Hugo's game. */
function Fives() {
  const holes = [7.2, 15.6, 24, 32.4, 40.8];
  return (
    <>
      <rect x="2.5" y="31" width="43" height="10.5" rx="3.2" fill="#e2b680" stroke="#c99a66" strokeWidth="1.4" />
      {holes.map((x) => (
        <ellipse key={x} cx={x} cy="34.6" rx="3.5" ry="1.7" fill="#7a5236" />
      ))}
      {holes.slice(0, 3).map((x) => (
        <Melon key={x} x={x} y={31.4} r={3.7} />
      ))}
      <Melon x={32.4} y={19.5} r={3.7} />
      <Melon x={40.8} y={11.5} r={3.7} />
      <path d="M28.4 12.5v3M36.8 4.5v3" fill="none" stroke="#7fb8ef" strokeWidth="1.3" strokeLinecap="round" />
    </>
  );
}

/** An animal's footprint on sand: a round pad and four toes in front of it. */
function Paw({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} fill="#9e6c45">
      <ellipse cx="0" cy="0.3" rx="0.7" ry="0.6" />
      <circle cx="-0.72" cy="-0.5" r="0.27" />
      <circle cx="-0.27" cy="-0.86" r="0.28" />
      <circle cx="0.27" cy="-0.86" r="0.28" />
      <circle cx="0.72" cy="-0.5" r="0.27" />
    </g>
  );
}

/** A trail of footprints across the sand, and a magnifying glass to look at them closely: Zara's game. */
function Tracks() {
  return (
    <>
      <ellipse cx="24" cy="31" rx="21.5" ry="15.5" fill="#f6deb0" />
      <Paw x={9.5} y={39.5} size={3.4} turn={52} />
      <Paw x={14.5} y={30.5} size={3.4} turn={52} />
      <Paw x={20.5} y={38} size={3.4} turn={52} />
      <circle cx="31.5" cy="18.5" r="9" fill="#dff4ff" stroke="#ff8f6b" strokeWidth="2.8" />
      <Paw x={31.5} y={19} size={4.6} turn={52} />
      <path d="M37.8 25 44 31.2" fill="none" stroke="#8a5a3c" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M26.6 13.6q2.4-2.4 5.4-2.4" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

/** A party hat, a present and a beach ball: things shaped like a cone, a cube and a ball. Mika's game. */
function Solids() {
  return (
    <>
      <path d="M24 5.5 15.6 25.4Q24 28.6 32.4 25.4Z" fill="#4dabf7" />
      <g fill="#ffd43b">
        <circle cx="22.6" cy="14" r="1.6" />
        <circle cx="26.6" cy="19.4" r="1.6" />
        <circle cx="20.4" cy="21.6" r="1.6" />
      </g>
      <ellipse cx="24" cy="25.8" rx="9.2" ry="2.4" fill="#ff8fb3" />
      <circle cx="24" cy="5" r="2.6" fill="#fff" />
      <path d="M3.5 29.5h14.5v14H3.5Z" fill="#b197fc" />
      <path d="M3.5 29.5 7.5 25.5h14.5l-4 4Z" fill="#d0bfff" />
      <path d="M18 29.5l4-4v14l-4 4Z" fill="#9775fa" />
      <path d="M9.6 29.5h2.4v14H9.6ZM9.6 29.5l4-4h2.4l-4 4Z" fill="#ffd43b" />
      <ellipse cx="12" cy="25.4" rx="2.4" ry="1.4" fill="none" stroke="#ffd43b" strokeWidth="1.2" transform="rotate(-25 12 25.4)" />
      <ellipse cx="16" cy="25.4" rx="2.4" ry="1.4" fill="none" stroke="#ffd43b" strokeWidth="1.2" transform="rotate(25 16 25.4)" />
      <circle cx="36" cy="35" r="9" fill="#ff6b6b" />
      <path d="M36 26Q42.6 35 36 44A9 9 0 0 0 36 26Z" fill="#ffd43b" />
      <path d="M36 26Q29.4 35 36 44A9 9 0 0 1 36 26Z" fill="#4dabf7" />
      <path d="M36 26Q42.6 35 36 44M36 26Q29.4 35 36 44" fill="none" stroke="#fff" strokeWidth="1.5" />
      <circle cx="36" cy="27" r="1.6" fill="#fff" />
      <ellipse cx="32.4" cy="30.4" rx="1.6" ry="1" fill="#fff" opacity="0.7" transform="rotate(-35 32.4 30.4)" />
    </>
  );
}

/** A little sun with short rays: Sunny Savanna's mark. */
function Sun({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path
        d="M0-1.75v-0.5M0 1.75v0.5M-1.75 0h-0.5M1.75 0h0.5M-1.24-1.24l-0.35-0.35M1.24 1.24l0.35 0.35M-1.24 1.24l-0.35 0.35M1.24-1.24l0.35-0.35"
        fill="none"
        stroke="#ff9f43"
        strokeWidth="0.42"
        strokeLinecap="round"
      />
      <circle r="1.25" fill="#ffc94a" />
    </g>
  );
}

/** A flat-topped acacia tree against a big low sun, on golden grass: Sunny Savanna. */
function Savanna() {
  return (
    <>
      <circle cx="24" cy="25" r="15.5" fill="#ff9f43" />
      <circle cx="24" cy="25" r="12.4" fill="#ffd25e" />
      <path d="M0 48V39Q12 35 24 38q12 3 24-2.5V48Z" fill="#e5bf63" />
      <path d="M6 41.5l1-3 1 3M38 40l1-3 1 3M14 44l1-2.6 1 2.6" fill="none" stroke="#c99a40" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 40V25.5M24.5 31.4l-6-5.6M24.5 29.4l5.2-4.4" fill="none" stroke="#8f6b4f" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="24.5" cy="22.4" rx="16" ry="4" fill="#6a9e45" />
      <ellipse cx="24.5" cy="20" rx="14.6" ry="4.2" fill="#8cc04a" />
      <ellipse cx="13.4" cy="21" rx="5.4" ry="2.6" fill="#9cc152" />
      <path d="M35.5 9.5q1.4-1.6 2.8 0 1.4-1.6 2.8 0M30 6q1-1.2 2.1 0 1-1.2 2.1 0" fill="none" stroke="#8a5a3c" strokeWidth="1" strokeLinecap="round" />
    </>
  );
}

/** A drinking pool full again, with a lily on it and a little bird come to drink: the dry pools, filled. */
function Pool() {
  return (
    <>
      <ellipse cx="24" cy="33" rx="20.5" ry="10.5" fill="#dc8f5f" />
      <ellipse cx="24" cy="32" rx="15.8" ry="6.9" fill="#9fe2cc" />
      <ellipse cx="24.6" cy="32.6" rx="10" ry="4.1" fill="#62c3c9" />
      <g fill="#f1e6d2">
        <ellipse cx="6.4" cy="34.6" rx="2.4" ry="1.6" />
        <ellipse cx="12.4" cy="41" rx="2.6" ry="1.7" />
        <ellipse cx="25.4" cy="43.2" rx="2.7" ry="1.6" />
        <ellipse cx="37.4" cy="40.6" rx="2.5" ry="1.6" />
        <ellipse cx="9.8" cy="25.6" rx="2.2" ry="1.4" />
      </g>
      <ellipse cx="15.6" cy="32.6" rx="3.8" ry="1.6" fill="#78b956" />
      <g fill="#ff9cc4">
        <circle cx="14.8" cy="31.6" r="1" />
        <circle cx="16.4" cy="31.6" r="1" />
        <circle cx="15.6" cy="30.7" r="1" />
      </g>
      <ellipse cx="28.2" cy="27.6" rx="2.6" ry="0.9" fill="none" stroke="#fff" strokeWidth="0.8" />
      <ellipse cx="28.2" cy="27.6" rx="4.6" ry="1.6" fill="none" stroke="#fff" strokeWidth="0.7" opacity="0.7" />
      <path d="M36.4 21.4v2.8M38.2 21.2v2.8" fill="none" stroke="#f28c38" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M41.2 17.6l4.4-4.4 0.2 4.6Z" fill="#3f8fd0" />
      <ellipse cx="37.6" cy="18.4" rx="5" ry="3.4" fill="#5aa9ff" transform="rotate(-25 37.6 18.4)" />
      <ellipse cx="38.6" cy="17.6" rx="3.2" ry="1.8" fill="#3f8fd0" transform="rotate(-25 38.6 17.6)" />
      <circle cx="32.2" cy="22" r="2.5" fill="#5aa9ff" />
      <path d="M30.6 23 28.2 26.6 31.6 24Z" fill="#ffb33f" stroke="#ffb33f" strokeWidth="0.6" strokeLinejoin="round" />
      <circle cx="31.6" cy="21.2" r="0.6" fill="#3b2a33" />
      <Drop x={8} y={10} />
      <Drop x={15} y={5.5} size={0.7} />
    </>
  );
}

/** A big pointed jungle leaf with a pale vein: its stalk at (x, y), pointing up before it is turned by `turn` degrees. */
function JungleLeaf({ x, y, size, turn = 0, fill = "#4fae57" }: { x: number; y: number; size: number; turn?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M0 0C-2.6-1.4-3-4.2-1.6-6.4-.9-7.4-.3-8.2 0-9c.3.8.9 1.6 1.6 2.6C3-4.2 2.6-1.4 0 0Z" fill={fill} />
      <path d="M0-.4V-7.6" fill="none" stroke="#c6f0a8" strokeWidth="0.45" strokeLinecap="round" />
    </g>
  );
}

/** One of Lulu's capybara pups: a wide, boxy caramel head that is mostly big blunt snout, little ears set high, and a tiny orange on top like mum's. */
function Pup() {
  return (
    <>
      <ellipse cx="24" cy="41.8" rx="14" ry="6" fill="#be8c5c" />
      <ellipse cx="16.4" cy="45.5" rx="3.6" ry="1.8" fill="#a8794f" />
      <ellipse cx="31.6" cy="45.5" rx="3.6" ry="1.8" fill="#a8794f" />
      <ellipse cx="13.6" cy="15.2" rx="3.3" ry="2.7" fill="#b07a4c" />
      <ellipse cx="34.4" cy="15.2" rx="3.3" ry="2.7" fill="#b07a4c" />
      <ellipse cx="13.8" cy="15.5" rx="1.8" ry="1.3" fill="#e8a98a" />
      <ellipse cx="34.2" cy="15.5" rx="1.8" ry="1.3" fill="#e8a98a" />
      <rect x="9.5" y="13.6" width="29" height="26.4" rx="10" fill="#d9aa78" />
      <rect x="12.2" y="24.2" width="23.6" height="15.4" rx="7.2" fill="#b9875a" />
      <path d="M18.6 27.4q5.4-2.6 10.8 0 0 2.7-5.4 3.3-5.4-.6-5.4-3.3Z" fill="#5b3a2a" />
      <path d="M20.8 34.6q3.2 2.1 6.4 0" fill="none" stroke="#5b3a2a" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="16.8" cy="20.4" r="2.3" fill="#3b2a33" />
      <circle cx="31.2" cy="20.4" r="2.3" fill="#3b2a33" />
      <circle cx="17.5" cy="19.7" r="0.85" fill="#fff" />
      <circle cx="31.9" cy="19.7" r="0.85" fill="#fff" />
      <circle cx="11.8" cy="25" r="2" fill="#ffa8a0" opacity="0.9" />
      <circle cx="36.2" cy="25" r="2" fill="#ffa8a0" opacity="0.9" />
      <path d="M24 7.6q2.4-4 6.4-3.2-1.8 3.8-6.4 3.2Z" fill="#57b85a" />
      <circle cx="24" cy="11" r="4.4" fill="#ffa53a" />
      <path d="M27.2 13.8a4.4 4.4 0 0 1-6.6 0.2" fill="none" stroke="#f08a1f" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="22.6" cy="9.6" r="1" fill="#fff" opacity="0.7" />
    </>
  );
}

/** Day and night side by side, the sun on one half and the moon and stars on the other: Cleo's game of opposites. */
function Opposites() {
  return (
    <>
      <path d="M24 4.5a19.5 19.5 0 0 0 0 39Z" fill="#bfe6ff" />
      <path d="M24 4.5a19.5 19.5 0 0 1 0 39Z" fill="#3d4a8f" />
      <path d="M4.6 30.5Q14 26.6 24 30v13.5A19.5 19.5 0 0 1 4.6 30.5Z" fill="#7fcf6a" />
      <path d="M24 30q10-3.4 19.4.5A19.5 19.5 0 0 1 24 43.5Z" fill="#2f6e5a" />
      <path
        d="M14 11.2v-2M14 24.8v2M7.2 18h-2M20.8 18h2M9.2 13.2l-1.4-1.4M18.8 22.8l1.4 1.4M9.2 22.8l-1.4 1.4M18.8 13.2l1.4-1.4"
        fill="none"
        stroke="#ff9f43"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="14" cy="18" r="4.6" fill="#ffd43b" />
      <circle cx="33" cy="17" r="6" fill="#ffe58a" />
      <circle cx="35.8" cy="14.8" r="5.2" fill="#3d4a8f" />
      <Sparkle x={38.6} y={25} size={1.8} />
      <Sparkle x={29.4} y={26.4} size={1.2} />
      <Sparkle x={40.4} y={9.8} size={1.1} />
      <circle cx="24" cy="24" r="19.5" fill="none" stroke="#fff" strokeWidth="2.4" />
      <path d="M24 5v38" fill="none" stroke="#fff" strokeWidth="1.6" />
    </>
  );
}

/** A sun behind a rain cloud, and an umbrella open under the drops: Toby's game of getting ready for the weather. */
function Weather() {
  return (
    <>
      <path
        d="M13 3.6v-1.6M13 18.4v1.6M5.6 11H4M20.4 11h1.6M7.8 5.8 6.6 4.6M18.2 5.8l1.2-1.2"
        fill="none"
        stroke="#ff9f43"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="13" cy="11" r="5.6" fill="#ffd43b" />
      <g fill="#dceeff">
        <circle cx="13.6" cy="19.6" r="4.6" />
        <circle cx="20.6" cy="15.8" r="6.2" />
        <circle cx="27.4" cy="19.2" r="4.6" />
        <rect x="11.5" y="18.8" width="18" height="5.6" rx="2.8" />
      </g>
      <g fill="#fff">
        <circle cx="13.6" cy="18.8" r="4" />
        <circle cx="20.6" cy="15" r="5.6" />
        <circle cx="27.2" cy="18.6" r="3.8" />
      </g>
      <Drop x={12.5} y={30} size={0.85} />
      <Drop x={19.5} y={34.5} size={0.75} />
      <Drop x={10} y={40} size={0.7} />
      <path d="M34 29.6v10.6q0 3.4-3 3.4t-3-2.8" fill="none" stroke="#7a4b35" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M22.4 30A11.6 10.6 0 0 1 45.6 30q-1.9-1.6-3.87-1.6T37.87 30q-1.9-1.6-3.87-1.6T30.13 30q-1.9-1.6-3.87-1.6T22.4 30Z" fill="#ff6b6b" />
      <path d="M34 19.4Q29.8 23 30.13 30q1.9-1.6 3.87-1.6T37.87 30Q38.2 23 34 19.4Z" fill="#ffd43b" />
      <circle cx="34" cy="19.2" r="1.1" fill="#7a4b35" />
      <path d="M26.6 26.4q1.6-3.6 5-5" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </>
  );
}

/** A seed in the earth, then a sprout, then a flower, each taller than the last: Fern's game of how things grow. */
function Growing() {
  return (
    <>
      <Sun x={8.5} y={9} size={2.4} />
      <path d="M2 44.5Q24 38.5 46 44.5V48H2Z" fill="#8a5a3b" />
      <ellipse cx="8.5" cy="41.4" rx="2.6" ry="1.7" fill="#d9a15e" transform="rotate(-20 8.5 41.4)" />
      <path d="M7.4 41.2q1.2-.8 2.4-.4" fill="none" stroke="#a9733f" strokeWidth="0.7" strokeLinecap="round" />
      <path d="M20 41V33.6" fill="none" stroke="#4fa85c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 35q-4.6-.2-5.8-4.4 4.6.1 5.8 4.4ZM20 35q4.6-.2 5.8-4.4-4.6.1-5.8 4.4Z" fill="#69c06e" />
      <path d="M36 41.5V20" fill="none" stroke="#4fa85c" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 34q5.4-.4 6.8-5.4-5.4.4-6.8 5.4ZM36 30q-5-.6-6-5.4 5 .5 6 5.4Z" fill="#69c06e" />
      <g fill="#ff8fb3">
        <circle cx="36" cy="11.8" r="3.4" />
        <circle cx="39.8" cy="14.6" r="3.4" />
        <circle cx="38.4" cy="19" r="3.4" />
        <circle cx="33.6" cy="19" r="3.4" />
        <circle cx="32.2" cy="14.6" r="3.4" />
      </g>
      <circle cx="36" cy="15.8" r="2.8" fill="#ffd43b" />
      <path d="M12.6 33.4l2.2 2-2.2 2M26.4 27l2.2 2-2.2 2" fill="none" stroke="#ff9f43" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** Where the hour marks of a clock stand: twelve at the top, then round to the right. */
const CLOCK_MARKS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * Math.PI) / 6;
  return { i, x: 24 + Math.sin(angle) * 10.2, y: 27 - Math.cos(angle) * 10.2 };
});

/** An alarm clock with bells on top, its short hand pointing to three: Sasha's game of telling the time. */
function Clocks() {
  return (
    <>
      <path d="M15.6 41 12 45.4M32.4 41 36 45.4" fill="none" stroke="#7d93e0" strokeWidth="3" strokeLinecap="round" />
      <path d="M16.5 8.5q7.5-5 15 0" fill="none" stroke="#f5b921" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12.8" cy="11.4" r="4.4" fill="#ffd43b" />
      <circle cx="35.2" cy="11.4" r="4.4" fill="#ffd43b" />
      <circle cx="24" cy="27" r="16" fill="#9cb0f2" />
      <circle cx="24" cy="27" r="12.8" fill="#fff" />
      {CLOCK_MARKS.map(({ i, x, y }) => (
        <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r={i % 3 === 0 ? 1.25 : 0.7} fill="#3f4775" />
      ))}
      <path d="M24 27V18.4" fill="none" stroke="#3f4775" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 27h6.4" fill="none" stroke="#ff6b6b" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="27" r="1.6" fill="#3f4775" />
      <path d="M12.4 20.6a12.8 12.8 0 0 1 6-6.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </>
  );
}

/** A tall waterfall pouring out between the jungle trees into a pool, with a little rainbow in its spray: Jungle Falls. */
function Jungle() {
  return (
    <>
      <path d="M12.6 5.4h22.8l3.6 32H9Z" fill="#a9a291" />
      <path d="M14 14.6q2.6 1.4 4.4 4.6M33.8 22.6q-2.6 1.6-4.2 5" fill="none" stroke="#8f8f84" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M18.4 6.6h11.2v29.4H18.4Z" fill="#8fe7d5" />
      <path d="M20.8 8v26M24 7.4v27.4M27.2 8v24.6" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.9" />
      <ellipse cx="24" cy="6.6" rx="6.6" ry="1.9" fill="#d4f8f0" />
      <g fill="#3f9a52">
        <circle cx="6.4" cy="17.6" r="7.6" />
        <circle cx="41.6" cy="17.6" r="7.6" />
      </g>
      <g fill="#56b04a">
        <circle cx="12.4" cy="8.6" r="5.8" />
        <circle cx="35.6" cy="8.6" r="5.8" />
        <circle cx="4.6" cy="30" r="6.8" />
        <circle cx="43.4" cy="30" r="6.8" />
      </g>
      <g fill="#6cc256">
        <circle cx="16.4" cy="4.4" r="3.4" />
        <circle cx="31.6" cy="4.4" r="3.4" />
        <circle cx="10.8" cy="23.4" r="4.2" />
        <circle cx="37.2" cy="23.4" r="4.2" />
      </g>
      <path d="M0 48V38.4q12-3.4 24-3.2t24 3.2V48Z" fill="#63b24a" />
      <ellipse cx="24" cy="40.2" rx="16.8" ry="5.4" fill="#2a9cab" />
      <ellipse cx="24" cy="39.8" rx="12.4" ry="3.6" fill="#8fe7d5" />
      <g fill="#fff">
        <circle cx="24" cy="36.6" r="3" />
        <circle cx="19.6" cy="37.4" r="2.2" />
        <circle cx="28.4" cy="37.4" r="2.2" />
      </g>
      <path d="M31.4 36a4.8 4.8 0 0 1 9.4 0" fill="none" stroke="#ff8fb3" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M32.5 36a3.6 3.6 0 0 1 7.2 0" fill="none" stroke="#ffd43b" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M33.6 36a2.5 2.5 0 0 1 5 0" fill="none" stroke="#5aa9ff" strokeWidth="1.1" strokeLinecap="round" />
      <JungleLeaf x={2} y={49} size={1.9} turn={34} fill="#3f9a52" />
      <JungleLeaf x={46} y={49} size={1.9} turn={-34} fill="#3f9a52" />
      <circle cx="9" cy="37.4" r="1.7" fill="#ff6fae" />
      <circle cx="39.4" cy="44.6" r="1.5" fill="#ffa834" />
    </>
  );
}

/** A birdhouse hung back up on its bamboo post, with a little bird come to sit on its roof: the fallen birdhouses, hung up. */
function Birdhouse() {
  return (
    <>
      <path d="M2 45.6Q24 40 46 45.6V48H2Z" fill="#63b24a" />
      <rect x="7.6" y="6" width="4.6" height="40" rx="2.3" fill="#dcc46e" />
      <path d="M7.6 17h4.6M7.6 28h4.6M7.6 39h4.6" fill="none" stroke="#b8994a" strokeWidth="1.3" />
      <path d="M10 9.6h22.4" fill="none" stroke="#cfb560" strokeWidth="3" strokeLinecap="round" />
      <path d="M8.2 8l3.4 3.2M8.2 11.2l3.4-3.2" fill="none" stroke="#5e9e44" strokeWidth="1" strokeLinecap="round" />
      <circle cx="31" cy="12.8" r="1.7" fill="none" stroke="#5e9e44" strokeWidth="1" />
      <path d="M31 14.4v3" fill="none" stroke="#f4e7c8" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M22 26.6h18v13.4a2.2 2.2 0 0 1-2.2 2.2H24.2a2.2 2.2 0 0 1-2.2-2.2Z" fill="#86cdf0" />
      <path d="M22 30.6h18" fill="none" stroke="#6bb8df" strokeWidth="0.9" />
      <path d="M19.6 27.6 31 17.6l11.4 10" fill="none" stroke="#7a4b35" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="31" cy="32.6" r="3.2" fill="#3f4775" />
      <path d="M31 38.2v2.8" fill="none" stroke="#a77449" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="37.4" cy="19.6" rx="3.4" ry="2.6" fill="#ffd43b" />
      <ellipse cx="36.8" cy="19.8" rx="1.9" ry="1.2" fill="#f5b921" />
      <circle cx="40" cy="17" r="2.1" fill="#ffd43b" />
      <path d="M41.8 16.6l2.2.6-2 1Z" fill="#ff8f3a" stroke="#ff8f3a" strokeWidth="0.4" strokeLinejoin="round" />
      <circle cx="40.6" cy="16.4" r="0.55" fill="#2d2433" />
    </>
  );
}

/** One of the little singing logs of the jungle, lying on its side: bark, a slot cut in its flat top and its pale ringed end. */
function LittleLog({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-5.2" y="-2.6" width="9.4" height="5.4" rx="2.6" fill="#7d583c" />
      <path d="M-3.6-2.4h6.4" fill="none" stroke="#e2bd8a" strokeWidth="1.1" strokeLinecap="round" />
      <rect x="-2.2" y="-1.1" width="3.6" height="0.9" rx="0.45" fill="#4a2f1f" />
      <ellipse cx="4.1" cy="0.1" rx="1.9" ry="2.7" fill="#e9c58f" />
      <ellipse cx="4.1" cy="0.1" rx="1" ry="1.5" fill="none" stroke="#c99a63" strokeWidth="0.6" />
      <circle cx="-3.8" cy="-2.6" r="1" fill="#6aaa52" />
    </g>
  );
}

/** One of the little singing drums of the savanna: a pink band, a pale skin and a zigzag cord. */
function LittleDrum({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-4.6-2.4v5.4q4.6 2.6 9.2 0v-5.4Z" fill="#ff8fb8" />
      <path d="M-4.6-1.6 -2.3 2.6 0-1.6 2.3 2.6 4.6-1.6" fill="none" stroke="#fff1d2" strokeWidth="0.8" strokeLinejoin="round" />
      <ellipse cy="-2.4" rx="4.6" ry="1.8" fill="#f7e8c8" stroke="#a9653d" strokeWidth="0.8" />
    </g>
  );
}

/** One of Mimi's baby mice: pale lilac, with round ears as big as its head, a pink nose and a long curly tail. */
function Mouseling() {
  return (
    <>
      <path d="M32 42.4q9.4 1.4 10.2-5.6q.3-4-3.2-4.2" fill="none" stroke="#f3a6bf" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="24" cy="39.6" rx="10.4" ry="7.2" fill="#6353b0" />
      <ellipse cx="24" cy="40.8" rx="5.6" ry="4.6" fill="#f8f3ff" />
      <ellipse cx="18.2" cy="45.8" rx="3.4" ry="1.7" fill="#f9d2de" />
      <ellipse cx="29.8" cy="45.8" rx="3.4" ry="1.7" fill="#f9d2de" />
      <circle cx="11.4" cy="12.4" r="8.8" fill="#6f5fbf" />
      <circle cx="36.6" cy="12.4" r="8.8" fill="#6f5fbf" />
      <circle cx="11.4" cy="12.4" r="5.4" fill="#ffc4d7" />
      <circle cx="36.6" cy="12.4" r="5.4" fill="#ffc4d7" />
      <ellipse cx="24" cy="24.2" rx="13.6" ry="12.2" fill="#7f6fcb" />
      <ellipse cx="24" cy="28.8" rx="6" ry="4.4" fill="#f8f3ff" />
      <ellipse cx="24" cy="26.8" rx="1.9" ry="1.4" fill="#ff86ab" />
      <path d="M21.6 30.4q2.4 1.8 4.8 0" fill="none" stroke="#6a5f8f" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="17.6" cy="22.4" r="2.3" fill="#3b2a33" />
      <circle cx="30.4" cy="22.4" r="2.3" fill="#3b2a33" />
      <circle cx="18.3" cy="21.7" r="0.85" fill="#fff" />
      <circle cx="31.1" cy="21.7" r="0.85" fill="#fff" />
      <circle cx="13.4" cy="27" r="2.1" fill="#ffa8c0" opacity="0.9" />
      <circle cx="34.6" cy="27" r="2.1" fill="#ffa8c0" opacity="0.9" />
    </>
  );
}

/** A fat crescent moon, open to the right before it is turned by `turn` degrees. `size` is half its height. */
function Crescent({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}
      d="M0.5-0.866A1 1 0 1 0 0.5 0.866A0.9 0.9 0 0 1 0.5-0.866Z"
      fill="#ffe27a"
      stroke="#f0b429"
      strokeWidth="0.12"
      strokeLinejoin="round"
    />
  );
}

type MoonLight = "crescent" | "half" | "full";

/** One of Luna's moons on its round tile of night sky. The light comes from the right; the craters stay where they are. */
function MoonTile({ x, y, lit }: { x: number; y: number; lit: MoonLight }) {
  const r = 4.9;
  const far = lit === "full" ? "#ecd684" : "#4c5290";
  return (
    <>
      <circle cx={x} cy={y} r="6.5" fill="#3b4199" />
      <circle cx={x} cy={y} r={r} fill={lit === "full" ? "#fff0a6" : "#5a609f"} />
      {lit !== "full" && (
        <path
          d={`M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}${lit === "crescent" ? `A${(r * 0.45).toFixed(2)} ${r} 0 0 0 ${x} ${y - r}` : ""}Z`}
          fill="#fff0a6"
        />
      )}
      <circle cx={x + 3.3} cy={y - 0.6} r="0.8" fill="#ecd684" />
      <circle cx={x - 1.8} cy={y - 1.6} r="1.1" fill={far} />
      <circle cx={x - 1} cy={y + 2.3} r="0.8" fill={far} />
    </>
  );
}

/** Three of Luna's moons in a row on their board, each fuller than the one before: her game of the moon's shapes. */
function Phases() {
  return (
    <>
      <rect x="2" y="16" width="44" height="20" rx="7" fill="#757cd0" />
      <rect x="2" y="14" width="44" height="20" rx="7" fill="#9aa1e6" />
      <MoonTile x={10} y={24} lit="crescent" />
      <MoonTile x={24} y={24} lit="half" />
      <MoonTile x={38} y={24} lit="full" />
      <Sparkle x={9} y={6.5} size={3.4} fill="#ffd84a" />
      <Sparkle x={39.5} y={8} size={2.2} fill="#ffd84a" />
      <path d="M18.5 42.4h10M25.5 39.4l3 3-3 3" fill="none" stroke="#ff9f43" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** One of Cosmo's cards of moon ground with a buggy and its flag, and the round token whose arrow points from one to the other: his game of which way. */
function Arrows() {
  return (
    <>
      <rect x="2.5" y="5.5" width="31" height="29" rx="6" fill="#e8853a" />
      <rect x="2.5" y="3.5" width="31" height="29" rx="6" fill="#ffa94d" />
      <rect x="5.5" y="6.5" width="25" height="23" rx="3.5" fill="#dfe2f2" />
      <ellipse cx="12.6" cy="12" rx="3" ry="1.3" fill="#c6cae6" />
      <ellipse cx="25" cy="25.8" rx="2.6" ry="1.1" fill="#c6cae6" />
      <path d="M24.6 17.4V8.6" fill="none" stroke="#8d99ae" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M24.6 8.6h4.8l-1.4 1.9 1.4 1.9h-4.8Z" fill="#f03e7a" />
      <rect x="8.2" y="20.4" width="9.6" height="4.2" rx="1.6" fill="#ff6b6b" />
      <path d="M10.6 20.6a2.6 2.6 0 0 1 5.2 0Z" fill="#a5d8ff" />
      <circle cx="10.4" cy="25.2" r="1.9" fill="#454a7a" />
      <circle cx="15.6" cy="25.2" r="1.9" fill="#454a7a" />
      <circle cx="18" cy="21.6" r="0.8" fill="#ffd43b" />
      <circle cx="34" cy="35.4" r="11" fill="#3d8fdc" />
      <circle cx="34" cy="33.8" r="11" fill="#4dabf7" />
      <circle cx="34" cy="33.8" r="8.2" fill="#fffaf0" />
      <path d="M29.6 38.2l8.6-8.6M32.6 29.4h5.8v5.8" fill="none" stroke="#364fc7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** Where the five boxes of a frame of ten begin, and how wide each one is. */
const FRAME_LEFT = 5.5;
const FRAME_BOX = 5.6;
const FRAME_BOXES = [0, 1, 2, 3, 4] as const;

/** One frame of ten on Nova's card: two rows of five boxes, with a golden star in the first `stars` of them. */
function TenFrame({ top, stars }: { top: number; stars: number }) {
  return (
    <>
      <rect x={FRAME_LEFT} y={top} width={FRAME_BOX * 5} height="11.6" rx="2" fill="#4a52b0" />
      <path
        d={`M${FRAME_LEFT} ${top + 5.8}h${FRAME_BOX * 5}${FRAME_BOXES.slice(1)
          .map((box) => `M${(FRAME_LEFT + FRAME_BOX * box).toFixed(1)} ${top}v11.6`)
          .join("")}`}
        fill="none"
        stroke="#7d86e0"
        strokeWidth="0.7"
      />
      {Array.from({ length: stars }, (_, i) => (
        <polygon
          key={i}
          points={starPoints(FRAME_LEFT + FRAME_BOX * ((i % 5) + 0.5), top + 2.9 + Math.floor(i / 5) * 5.8, 2.2, 1.05)}
          fill="#ffd43b"
        />
      ))}
    </>
  );
}

/** One of Nova's cards of night sky, with a full frame of ten stars and three more, and the number tile it belongs on: her game of ten and some more. */
function Teens() {
  return (
    <>
      <rect x="2.5" y="5" width="34" height="33" rx="5.5" fill="#232861" />
      <rect x="2.5" y="3" width="34" height="33" rx="5.5" fill="#2f3585" />
      <TenFrame top={6.2} stars={10} />
      <TenFrame top={21.2} stars={3} />
      <rect x="25.5" y="28" width="20" height="17.5" rx="5" fill="#8f73e6" />
      <rect x="25.5" y="26" width="20" height="17.5" rx="5" fill="#b197fc" />
      <text x="35.5" y="39.6" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2f3585">
        13
      </text>
    </>
  );
}

/** One of Dusty's cards with a capital letter, and the round token with its small letter sitting on its line: his game of big and small letters. */
function Lowercase() {
  return (
    <>
      <rect x="2.5" y="5.5" width="27" height="27" rx="6" fill="#e56a6a" />
      <rect x="2.5" y="3.5" width="27" height="27" rx="6" fill="#ff8787" />
      <rect x="6" y="7" width="20" height="20" rx="3.5" fill="#fffaf0" />
      <text x="16" y="24.2" textAnchor="middle" fontSize="20" fontWeight="700" fill="#3d3a78">
        B
      </text>
      <circle cx="33.5" cy="35.2" r="11.5" fill="#f0a81c" />
      <circle cx="33.5" cy="33.4" r="11.5" fill="#ffd43b" />
      <circle cx="33.5" cy="33.4" r="8.8" fill="#fffaf0" />
      <path d="M27.4 38.6h12.2" fill="none" stroke="#8ec5f7" strokeWidth="1.4" strokeLinecap="round" />
      <text x="33.5" y="38.6" textAnchor="middle" fontSize="16" fontWeight="700" fill="#3d3a78">
        b
      </text>
    </>
  );
}

/** The little pale moon with its craters, Milo's rocket standing on it, and the blue Earth far away among the stars: Stardust Moon. */
function Stardust() {
  return (
    <>
      <circle cx="9.5" cy="10.5" r="7.6" fill="#8fb8ff" opacity="0.3" />
      <circle cx="9.5" cy="10.5" r="5.6" fill="#3f8fe0" />
      <path d="M5.8 8.2q2-2.2 4.2-1.2q.4 2-1.4 2.9q-.4 1.8-2 1.5q-1.4-1.3-.8-3.2Z" fill="#5fc46a" />
      <path d="M10.8 11.8q1.8-.6 3.2.8q-.4 2.1-2.3 2.9q-1.3-1.2-.9-3.7Z" fill="#5fc46a" />
      <path d="M7.4 13.6q1.5-.7 2.6.1" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
      <Sparkle x={41.5} y={21} size={2.6} fill="#ffe58a" />
      <Sparkle x={21.5} y={6} size={1.7} />
      <Sparkle x={5} y={27.5} size={1.8} />
      <Sparkle x={41} y={40.5} size={2} fill="#ffe58a" />
      <circle cx="16.5" cy="13.5" r="0.7" fill="#fff" />
      <circle cx="43" cy="9" r="0.8" fill="#fff" />
      <circle cx="22" cy="30.5" r="15.5" fill="#e9e6f8" />
      <path d="M33.4 20a15.5 15.5 0 0 1-21.9 22.4a16.6 16.6 0 0 0 21.9-22.4Z" fill="#d3cfec" />
      <ellipse cx="15.6" cy="27.4" rx="3.4" ry="3" fill="#c9c5e8" />
      <ellipse cx="15.9" cy="27.9" rx="2.4" ry="2" fill="#dedbf3" />
      <ellipse cx="26.4" cy="36" rx="2.6" ry="2.3" fill="#c9c5e8" />
      <ellipse cx="26.6" cy="36.4" rx="1.7" ry="1.4" fill="#dedbf3" />
      <circle cx="17.2" cy="38.6" r="1.5" fill="#c9c5e8" />
      <circle cx="24.8" cy="24.6" r="1.2" fill="#c9c5e8" />
      <g transform="translate(29.3 17.1) rotate(28)">
        <path d="M-3.4-4.4-6 0.6h3.2ZM3.4-4.4 6 0.6H2.8Z" fill="#fa5252" />
        <path d="M-3.6 0Q-4.2-9.2 0-13Q4.2-9.2 3.6 0Z" fill="#fffaf0" />
        <path d="M-3.05-8.2Q-1.9-11.3 0-13Q1.9-11.3 3.05-8.2Z" fill="#ff6b6b" />
        <path d="M-3.7-2.2h7.4" fill="none" stroke="#4dabf7" strokeWidth="1.1" />
        <circle cx="0" cy="-5.5" r="1.5" fill="#a5d8ff" stroke="#ffd43b" strokeWidth="0.7" />
      </g>
    </>
  );
}

/** A toy rocket lifting off its pad on a puff of smoke, on its way up to become a star: the toy rockets, launched. */
function ToyRocket() {
  return (
    <>
      <ellipse cx="24" cy="43" rx="17" ry="4" fill="#6f76a3" />
      <ellipse cx="24" cy="41.8" rx="17" ry="4" fill="#8b92ba" />
      <ellipse cx="24" cy="41.8" rx="11.4" ry="2.5" fill="none" stroke="#ffd43b" strokeWidth="1.5" />
      <path d="M20 29.8 24 43.6l4-13.8Z" fill="#ff9f43" stroke="#ff9f43" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M22 29.8 24 37.6l2-7.8Z" fill="#ffe066" />
      <g fill="#fff">
        <circle cx="16.4" cy="39.4" r="3.6" />
        <circle cx="31.6" cy="39.4" r="3.6" />
        <circle cx="11.4" cy="41" r="2.4" />
        <circle cx="36.6" cy="41" r="2.4" />
      </g>
      <path d="M18.4 21.4 13.2 29.6h6ZM29.6 21.4 34.8 29.6h-6Z" fill="#ff6b6b" />
      <path d="M17.6 29.2Q16.4 12.8 24 4.4Q31.6 12.8 30.4 29.2Z" fill="#fffaf0" />
      <path d="M19.33 12.4Q20.96 7.76 24 4.4Q27.04 7.76 28.67 12.4Z" fill="#ff6b6b" />
      <path d="M17.5 25h13" fill="none" stroke="#454a7a" strokeWidth="1.5" />
      <circle cx="24" cy="18.4" r="3.3" fill="#7cc7ff" stroke="#454a7a" strokeWidth="1.3" />
      <circle cx="23" cy="17.4" r="0.9" fill="#fff" />
      <path d="M20.4 29.2h7.2l.8 1.8h-8.8Z" fill="#454a7a" />
      <Sparkle x={7.5} y={12} size={3.4} fill="#ffd84a" />
      <Sparkle x={40.5} y={16} size={2.6} fill="#ffd84a" />
      <Sparkle x={38.5} y={6} size={1.7} />
    </>
  );
}

/** One of the little singing crystals of the moon: six sides, cut to a point above and below. */
function LittleCrystal({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M0-5.4 3.4-2.2V2.8L0 5.2-3.4 2.8V-2.2Z" fill="#7fc4ff" />
      <path d="M0-5.4 3.4-2.2V2.8L0 5.2Z" fill="#4f9be0" />
      <path d="M0-5.4-3.4-2.2 0-.6 3.4-2.2Z" fill="#c9e8ff" />
      <path d="M0-.6V5.2" fill="none" stroke="#fff" strokeWidth="0.5" opacity="0.7" />
    </g>
  );
}

/** A baby seahorse, seen from the side: coral red, with a little snout, a yellow crest and a curled tail, just like dad. */
function Seafoal() {
  return (
    <>
      <path d="M21.4 33.4Q15.4 41.6 20.6 44.6Q26.4 46.4 26.6 41.2Q26.4 37.6 22.6 38.8" fill="none" stroke="#f06a48" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M14.8 30.4Q9 30.2 9.4 23.8Q14.6 23.8 16.6 27.6Z" fill="#ffc78f" />
      <ellipse cx="21.6" cy="28.4" rx="7.6" ry="9.4" fill="#ff7b5a" transform="rotate(-12 21.6 28.4)" />
      <ellipse cx="25.4" cy="29.6" rx="3.4" ry="6.6" fill="#ffe0cc" transform="rotate(-12 25.4 29.6)" />
      <path d="M22.6 26.8h5.2M21.8 31h5.2" fill="none" stroke="#ffb9a6" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M17.6 10.2 18.4 4.6 21.2 7.8 23.4 2.6 25.4 7.8 28.2 5 28.4 10.4Z" fill="#ffd43b" stroke="#ffd43b" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="23" cy="15.6" r="8.2" fill="#ff7b5a" />
      <path d="M29.4 13.4Q35.4 14.2 39.6 13.4Q42.2 16.4 39.6 19.6Q35.4 18.8 29.4 19.6Z" fill="#ff9070" />
      <ellipse cx="40.6" cy="16.5" rx="1.2" ry="2.1" fill="#b84a30" />
      <circle cx="25.2" cy="14.4" r="2.7" fill="#3b2a33" />
      <circle cx="26.1" cy="13.5" r="1" fill="#fff" />
      <circle cx="20.4" cy="19" r="2" fill="#ffb9a6" opacity="0.9" />
      <circle cx="40.6" cy="8.4" r="1.8" fill="none" stroke="#fff" strokeWidth="1" />
      <circle cx="43.6" cy="4.4" r="1.2" fill="none" stroke="#fff" strokeWidth="0.9" />
    </>
  );
}

/**
 * Otis's water, cut open so that a child sees the whole of it: the rubber duck
 * floats on top, and the anchor has gone down to the sand. His game of float or sink.
 */
function Floating() {
  return (
    <>
      <rect x="3.5" y="16.5" width="41" height="28.5" rx="7" fill="#2b7fd6" />
      <rect x="3.5" y="14.5" width="41" height="28.5" rx="7" fill="#4aaef0" />
      <path d="M3.5 21.5V19.5q0-5 5-5h31q5 0 5 5v2q-5.2-2.6-10.3 0t-10.2 0-10.3 0-10.2 0Z" fill="#8fd6fa" />
      <path d="M3.5 35q6.6-3.6 13.6-1.2t13.6.2 13.8 1v1.5q0 6.5-7 6.5H10.5q-7 0-7-6.5Z" fill="#ffe08a" />
      <path d="M3.5 39q6.6-2 13.6 0t13.6 0 13.8 0" fill="none" stroke="#e6bd5c" strokeWidth="1.2" />
      <ellipse cx="15.2" cy="15.4" rx="7.4" ry="4.4" fill="#ffd43b" />
      <path d="M10.2 15.6q3.4 2.2 7.2-.4" fill="none" stroke="#f2b705" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="19.6" cy="9.4" r="3.9" fill="#ffd43b" />
      <path d="M22.8 9.2 26.6 10.2 22.8 11.8Z" fill="#ff8a2b" stroke="#ff8a2b" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="20.6" cy="8.4" r="0.9" fill="#2b2540" />
      <g fill="none" stroke="#56627d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="34" cy="20.4" r="1.9" />
        <path d="M34 22.4v12.2M30.6 25.6h6.8M28.6 30.4q1 4.4 5.4 4.4t5.4-4.4" />
      </g>
      <g fill="#fff" opacity="0.8">
        <circle cx="40.2" cy="26" r="1.1" />
        <circle cx="9" cy="27.6" r="0.9" />
      </g>
    </>
  );
}

/** One of Opal's velvet trays with three pairs of pearls, to be counted two, four, six, and the number tile it belongs on: her game of counting in twos. */
function Twos() {
  return (
    <>
      <rect x="2.5" y="6.5" width="33" height="25" rx="5.5" fill="#5a43ad" />
      <rect x="2.5" y="4.5" width="33" height="25" rx="5.5" fill="#7a5fd0" />
      {[7.5, 16, 24.5].map((x) => (
        <g key={x}>
          <rect x={x} y="7.6" width="6.6" height="18.6" rx="3.3" fill="#473494" />
          <circle cx={x + 3.3} cy="12.6" r="2.7" fill="#fbf3ff" />
          <circle cx={x + 3.3} cy="21.2" r="2.7" fill="#fbf3ff" />
          <circle cx={x + 2.5} cy="11.8" r="0.9" fill="#fff" />
          <circle cx={x + 2.5} cy="20.4" r="0.9" fill="#fff" />
        </g>
      ))}
      <rect x="27" y="28.5" width="18.5" height="17" rx="5" fill="#27a194" />
      <rect x="27" y="26.5" width="18.5" height="17" rx="5" fill="#35c4b5" />
      <rect x="30" y="29" width="12.5" height="12" rx="3" fill="#fffaf0" />
      <text x="36.25" y="39.4" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#3d3a78">
        6
      </text>
    </>
  );
}

/** A little fish facing left, for Della's race: blue, or orange for the one a child is asked about. */
function RaceFish({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(0.78)`}>
      <path d="M2.6 0 6.2-2.6V2.6Z" fill={fill} stroke={fill} strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="0" cy="0" rx="3.8" ry="2.6" fill={fill} />
      <circle cx="-1.9" cy="-0.6" r="1" fill="#fbfdff" />
      <circle cx="-2.1" cy="-0.6" r="0.55" fill="#2b2540" />
    </g>
  );
}

/** One of Della's race cards, fish in single file swimming to the chequered flag, and the rosette for the place of the orange one: her game of first, second, third. */
function FishRace() {
  const squares = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 9.4 + (i % 3) * 2.2, y: 8.6 + Math.floor(i / 3) * 2.2, dark: ((i % 3) + Math.floor(i / 3)) % 2 === 1 }));
  return (
    <>
      <rect x="2.5" y="7" width="41" height="23" rx="5.5" fill="#86c5ec" />
      <rect x="2.5" y="5" width="41" height="23" rx="5.5" fill="#c4e8fb" />
      <rect x="5.5" y="14" width="35" height="10.5" rx="3.5" fill="#e6f6ff" />
      <path d="M9.4 8.6V25" fill="none" stroke="#8d99ae" strokeWidth="1.3" strokeLinecap="round" />
      {squares.map((square) => (
        <rect key={`${square.x} ${square.y}`} x={square.x} y={square.y} width="2.2" height="2.2" fill={square.dark ? "#3d3a78" : "#fffdf5"} />
      ))}
      <RaceFish x={16.6} y={19.2} fill="#3f7fe0" />
      <RaceFish x={25.8} y={19.2} fill="#ff8a2b" />
      <RaceFish x={35} y={19.2} fill="#3f7fe0" />
      <path d="M31.6 38.6 28.4 46.4l3.2-1.4 2 2.6 1.4-7.4ZM38.4 38.6l3.2 7.8-3.2-1.4-2 2.6-1.4-7.4Z" fill="#e2447c" />
      <polygon points={spikePoints(35, 35.4, 9.4, 7.8, 12, 0, 360)} fill="#f7528a" stroke="#d93a72" strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="35" cy="35.4" r="6" fill="#fffaf0" />
      <text x="35" y="39.2" textAnchor="middle" fontSize="10" fontWeight="700" fill="#3d3a78">
        2
      </text>
    </>
  );
}

/** Polly's lilac shells. */
const LILAC_SHELL = { fill: "#b57bee", foot: "#8f52d1", rib: "#e2ccfb" } as const;

/** One of Polly's trays, three starfish on the left and one shell on the right, and the sign it goes by, a big starfish for "more starfish": her game of which has more. */
function More() {
  return (
    <>
      <rect x="2.5" y="6.5" width="34" height="25" rx="5.5" fill="#1f8f85" />
      <rect x="2.5" y="4.5" width="34" height="25" rx="5.5" fill="#2fb5a8" />
      <rect x="5.5" y="7.5" width="28" height="19" rx="3.5" fill="#e3f7f3" />
      <path d="M19.5 8.5v17" fill="none" stroke="#2fb5a8" strokeWidth="1.4" strokeLinecap="round" />
      <Starfish x={10.2} y={12.6} size={3.4} turn={0.2} />
      <Starfish x={15.4} y={17.4} size={3.4} turn={-0.15} />
      <Starfish x={9.8} y={21.8} size={3.4} turn={0.4} />
      <Scallop x={26.5} y={16.6} size={0.44} colors={LILAC_SHELL} />
      <rect x="27.5" y="28.5" width="18" height="17" rx="5" fill="#3f97d6" />
      <rect x="27.5" y="26.5" width="18" height="17" rx="5" fill="#5ab6f2" />
      <rect x="30.25" y="29" width="12.5" height="12" rx="3" fill="#fffaf0" />
      <Starfish x={36.5} y={35} size={4.6} turn={0.1} />
    </>
  );
}

/** A pink coral and a waving strand of seaweed on the sand, an orange fish and a stream of bubbles: Sparkle Reef. */
function Reef() {
  return (
    <>
      <path d="M3 41.5Q13 37.5 24 39.5T45 38.5V48H3Z" fill="#ffe08a" />
      <path d="M38.6 40q-3.4-4 0-8.2t0-8.2 0-8.2" fill="none" stroke="#3fbf7f" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M13.6 40.6V29.4M13.6 33.6 8.4 27.4V22.6M13.6 30.4l5.4-6.6V19.6M8.4 25.4 5.8 22.6M19 21.6l3-2.4" fill="none" stroke="#ff6f91" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(26.6 19.6) scale(0.62)">
        <path d="M-12 0-21-7.5v15Z" fill="#ff7b5a" stroke="#ff7b5a" strokeWidth="2" strokeLinejoin="round" />
        <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#ffa94d" />
        <path d="M-13.6 2A14 8.5 0 0 0 13.6 2Q0 5.5-13.6 2Z" fill="#ffe3c0" />
        <circle cx="7.5" cy="-2.2" r="2.6" fill="#fff" />
        <circle cx="8.1" cy="-2.2" r="1.4" fill="#3b2a33" />
      </g>
      <g fill="none" stroke="#fff" strokeWidth="1.2">
        <circle cx="38" cy="10.4" r="2.2" />
        <circle cx="34.4" cy="5.6" r="1.5" />
        <circle cx="40.6" cy="4.2" r="1" />
      </g>
      <circle cx="26.4" cy="43" r="1.5" fill="#f0c96a" />
    </>
  );
}

/** A clam wide awake: its shell open, its pearl shining on its soft pink middle, and a smile. The clams, woken. */
function WokenClam() {
  return (
    <>
      <path d="M6.4 30.4Q7.6 9 24 7.4Q40.4 9 41.6 30.4Z" fill="#ffe9f3" stroke="#b79cf0" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 29.6V10.4M24 29.6 15.8 12.4M24 29.6 32.2 12.4M24 29.6 10.2 19M24 29.6 37.8 19" fill="none" stroke="#f6d3e6" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="24" cy="31.2" rx="15.6" ry="4.8" fill="#ff9ec4" />
      <circle cx="24" cy="27.6" r="5.4" fill="#fffaf3" />
      <circle cx="22.2" cy="25.8" r="1.6" fill="#fff" />
      <path d="M19.4 29.6a5.4 5.4 0 0 0 9.2 0" fill="none" stroke="#eadcf0" strokeWidth="1" />
      <path d="M4.6 31.4Q6 45.2 24 45.2Q42 45.2 43.4 31.4Q34 35.4 24 35.4Q14 35.4 4.6 31.4Z" fill="#b79cf0" />
      <path d="M12 36.4 10.6 41.6M18 37.6 17.4 43.6M30 37.6 30.6 43.6M36 36.4 37.4 41.6" fill="none" stroke="#d9c8fb" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="20.4" cy="39.2" r="1.7" fill="#2b2540" />
      <circle cx="27.6" cy="39.2" r="1.7" fill="#2b2540" />
      <circle cx="21" cy="38.6" r="0.6" fill="#fff" />
      <circle cx="28.2" cy="38.6" r="0.6" fill="#fff" />
      <path d="M22 41.8q2 1.6 4 0" fill="none" stroke="#c2477d" strokeWidth="1.2" strokeLinecap="round" />
      <Sparkle x={36} y={14.6} size={3.2} fill="#ffd84a" />
      <Sparkle x={12.4} y={13.4} size={2.2} fill="#ffd84a" />
    </>
  );
}

/** One of Ruby's red panda cubs: rusty orange, with white-rimmed ears, white eyebrows and cheeks, dark paws and a ringed tail curled round. */
function Cub() {
  return (
    <>
      <path d="M31.4 43.6q10.4 1 11.4-6.6q.4-5.2-4.2-6.2" fill="none" stroke="#ec7b3b" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M36.6 43.2 37 38.8M41.6 39.6 37.4 38M41.8 33.4 37.6 34.8" fill="none" stroke="#ffb27a" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="24" cy="39.6" rx="10.6" ry="7.2" fill="#ec7b3b" />
      <ellipse cx="24" cy="41.6" rx="6" ry="4.6" fill="#cc5f26" />
      <ellipse cx="18" cy="45.8" rx="3.4" ry="1.8" fill="#5a3326" />
      <ellipse cx="30" cy="45.8" rx="3.4" ry="1.8" fill="#5a3326" />
      <path d="M9.6 18.6 10.6 7 19.4 12.6Z" fill="#fff3e6" stroke="#fff3e6" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M38.4 18.6 37.4 7 28.6 12.6Z" fill="#fff3e6" stroke="#fff3e6" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M11.8 16.4 12.4 10 17 13.2Z" fill="#cc5f26" stroke="#cc5f26" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M36.2 16.4 35.6 10 31 13.2Z" fill="#cc5f26" stroke="#cc5f26" strokeWidth="1.4" strokeLinejoin="round" />
      <ellipse cx="24" cy="23.8" rx="14.4" ry="12.6" fill="#ec7b3b" />
      <ellipse cx="17.4" cy="17.8" rx="2.8" ry="1.7" fill="#fff3e6" transform="rotate(-18 17.4 17.8)" />
      <ellipse cx="30.6" cy="17.8" rx="2.8" ry="1.7" fill="#fff3e6" transform="rotate(18 30.6 17.8)" />
      <path d="M10 24.8Q10.6 33.6 18.4 35.6Q24 36.6 29.6 35.6Q37.4 33.6 38 24.8Q34.4 28.6 30.2 28Q27 27.6 24 29.6Q21 27.6 17.8 28Q13.6 28.6 10 24.8Z" fill="#fff3e6" />
      <path d="M18.4 24.4Q17.6 27.8 19 31M29.6 24.4Q30.4 27.8 29 31" fill="none" stroke="#cc5f26" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18.6" cy="22.4" r="2.4" fill="#3b2a33" />
      <circle cx="29.4" cy="22.4" r="2.4" fill="#3b2a33" />
      <circle cx="19.4" cy="21.6" r="0.85" fill="#fff" />
      <circle cx="30.2" cy="21.6" r="0.85" fill="#fff" />
      <path d="M21.8 29.4h4.4Q25.8 31.8 24 32Q22.2 31.8 21.8 29.4Z" fill="#3b2522" />
      <path d="M21.6 33.6q1.2 1.2 2.4-.1q1.2 1.3 2.4.1" fill="none" stroke="#5a3326" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="13.6" cy="30" r="2" fill="#ffa8a0" opacity="0.9" />
      <circle cx="34.4" cy="30" r="2" fill="#ffa8a0" opacity="0.9" />
    </>
  );
}

/**
 * Milo on his red sled, whooshing over the snow, and the two ways the run can
 * go: left, red like the flags on the left of the run, and right, blue like
 * those on the right. Yuki's sled race.
 */
function SledRace() {
  return (
    <>
      <path d="M8.6 3.4 2.6 10.6 8.6 17.8V13.8H17.4V7.4H8.6Z" fill="#ff4d4d" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M39.4 3.4 45.4 10.6 39.4 17.8V13.8H30.6V7.4H39.4Z" fill="#2f8cf0" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 36.4Q14 29.6 27 32.4T46 30.4V46H2Z" fill="#d6e3f5" />
      <path d="M2 38.8Q14 32.4 27 35T46 33V46H2Z" fill="#fff" />
      <path d="M2.4 24.6h5M3.6 28.8h4.4" fill="none" stroke="#8fb4e6" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="8.4" cy="33.2" r="1.8" fill="#fff" stroke="#c3d4ee" strokeWidth="0.8" />
      <circle cx="5.2" cy="31.4" r="1.2" fill="#fff" stroke="#c3d4ee" strokeWidth="0.8" />
      {/* Milo, sitting up with his ears blown back and his scarf flying. */}
      <ellipse cx="19.6" cy="12.6" rx="1.9" ry="5.4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(-38 19.6 12.6)" />
      <ellipse cx="22.6" cy="11.4" rx="1.9" ry="5.4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(-24 22.6 11.4)" />
      <ellipse cx="22.7" cy="11.6" rx="0.8" ry="3.6" fill="#ffb3c6" transform="rotate(-24 22.7 11.6)" />
      <ellipse cx="20.6" cy="25.4" rx="6.4" ry="4.4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" />
      <path d="M17.2 22.6 11.2 21.2 12 24.6Z" fill="#ff7a66" stroke="#ff7a66" strokeWidth="1" strokeLinejoin="round" />
      <path d="M17.4 22.6q4.6 2 9-.4" fill="none" stroke="#ff7a66" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24.2" cy="18" r="5.2" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" />
      <circle cx="26.2" cy="17.4" r="1.15" fill="#3b2a33" />
      <circle cx="26.6" cy="17" r="0.4" fill="#fff" />
      <circle cx="27.4" cy="20" r="1.3" fill="#ff9db6" opacity="0.8" />
      {/* His sled: a red deck on two runners that curl up at the front. */}
      <path d="M10 34.4H34Q39.2 34.4 39.2 29.6Q39.2 27.6 37.4 27.6" fill="none" stroke="#d93a4b" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 34.4V31.4M22 34.4V31.4M30 34.4V31.4" fill="none" stroke="#d93a4b" strokeWidth="1.6" />
      <rect x="10.6" y="27.4" width="24" height="4.6" rx="2.3" fill="#ff4f5e" />
      <rect x="12.6" y="28.2" width="18" height="1.2" rx="0.6" fill="#ff8a95" />
    </>
  );
}

/** Skye gliding up towards a hoop striped red and white, high over a cloud. Her game of high and low, over and under. */
function SkyFlight() {
  return (
    <>
      <ellipse cx="24" cy="42.6" rx="16.6" ry="3.4" fill="#dbe7f7" />
      <circle cx="15" cy="38.6" r="5.4" fill="#fff" />
      <circle cx="23.6" cy="35.4" r="7.2" fill="#fff" />
      <circle cx="32.4" cy="38.8" r="5.2" fill="#fff" />
      <rect x="9.6" y="38.4" width="28.4" height="5" rx="2.5" fill="#fff" />
      <ellipse cx="38" cy="13.4" rx="5.2" ry="9" fill="none" stroke="#fff" strokeWidth="3.4" />
      <ellipse cx="38" cy="13.4" rx="5.2" ry="9" fill="none" stroke="#ff5a6e" strokeWidth="3.4" pathLength={12} strokeDasharray="1 1" />
      <path d="M30 15.6Q32.6 14.2 35.4 13.6" fill="none" stroke="#fff" strokeWidth="1.5" strokeDasharray="0.1 2.6" strokeLinecap="round" />
      {/* Skye: her far wing raised behind her, her tail, her body and white head, her scarf, and her near wing. */}
      <path d="M17.4 20.8Q11.6 9.4 5 9Q8.4 12.8 8.8 16.6Q10.4 20.4 15.6 23.4Z" fill="#6b432b" />
      <path d="M11.4 26.4 4.6 29.8 6 25.6 4.4 22.2Z" fill="#6b432b" stroke="#6b432b" strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="18.6" cy="23.2" rx="8.6" ry="4.6" fill="#8a5a3c" transform="rotate(-18 18.6 23.2)" />
      <circle cx="26.4" cy="18.2" r="4.4" fill="#fffaf2" />
      <path d="M29.6 16.8Q33.8 16.6 34.2 19.4Q33.2 19.8 31.6 19.6Q30.6 19.8 29.8 20.4Z" fill="#ffc83d" />
      <path d="M34.2 19.4Q33.2 19.8 32.6 21Q33.8 20.8 34.2 19.4Z" fill="#f0a020" />
      <circle cx="27.6" cy="17.2" r="1" fill="#3b2a33" />
      <circle cx="27.9" cy="16.9" r="0.35" fill="#fff" />
      <path d="M22.6 20.6q2.4 2.8 5.8 1.2" fill="none" stroke="#ff8a3d" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M23.2 21.6 19.6 25.6" fill="none" stroke="#ff8a3d" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20.2 22.2Q17.4 8.4 11.2 5.2Q13.2 9.6 13.4 13.2Q14.2 18.6 17.4 24Z" fill="#7a4e33" />
      <path d="M11.2 5.2Q13.2 9.6 13.4 13.2L15.6 12.4Q13.8 7.4 11.2 5.2Z" fill="#5c3a25" />
    </>
  );
}

/** One of the climbing rock's holds: a rounded knob in its row's colour, with a letter on its pale face. */
function LetterHold({ x, y, letter, fill, face }: { x: number; y: number; letter: string; fill: string; face: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="1.2" rx="6.2" ry="5.4" fill={fill} />
      <circle cx="0" cy="0" r="4.4" fill={face} />
      <text x="0" y="2.5" textAnchor="middle" fontSize="7" fontWeight="800" fill="#3d3a78">
        {letter}
      </text>
    </g>
  );
}

/** Gus's climbing rock, with holds lettered A, B and C going up its face and the golden bell at the top. His ABC climb. */
function AbcClimb() {
  return (
    <>
      <path d="M7 46 9.6 14.6Q10.6 8.6 16.6 8.4H31.4Q37.4 8.6 38.4 14.6L41 46Z" fill="#c6bfd4" />
      <path d="M30.6 8.4h.8Q37.4 8.6 38.4 14.6L41 46H34.2Z" fill="#9a93ae" />
      <path d="M7 46 7.4 41.4Q10 39 12.6 41.4Q15 38.8 17.6 41.4L18.2 46ZM33.6 46 34.2 42Q37 39.6 40.4 42.4L41 46Z" fill="#8cc463" />
      <LetterHold x={16.4} y={35.6} letter="A" fill="#ff5d5d" face="#ffe1e1" />
      <LetterHold x={29.4} y={26.6} letter="B" fill="#ff9a3d" face="#ffe8de" />
      <LetterHold x={17.4} y={18.2} letter="C" fill="#ffd23f" face="#fff3de" />
      <circle cx="36.4" cy="3.6" r="1.4" fill="none" stroke="#d49b2c" strokeWidth="1.1" />
      <path d="M31.6 12.8Q31.8 5 36.4 4.8Q41 5 41.2 12.8Z" fill="#f2c14e" stroke="#d49b2c" strokeWidth="1" strokeLinejoin="round" />
      <path d="M34.2 7.4Q33.6 9 33.6 11.2" fill="none" stroke="#fff3c4" strokeWidth="1.1" strokeLinecap="round" />
      <rect x="30.4" y="12" width="12" height="2.4" rx="1.2" fill="#d49b2c" />
      <circle cx="36.4" cy="15.6" r="1.4" fill="#6b5235" />
      <Sparkle x={44.2} y={6.4} size={2.6} fill="#ffd84a" />
      <Sparkle x={27.8} y={3.6} size={1.8} fill="#ffd84a" />
    </>
  );
}

/** A lamb with a blue bell trotting home to the pen with the blue flag. Lola's round-up. */
function LambPen() {
  return (
    <>
      <path d="M2 38.6Q14 34.4 25 36.2T46 34.6V46H2Z" fill="#6cbb58" />
      <path d="M2 40.6Q14 36.6 25 38.2T46 36.8V46H2Z" fill="#8ccf63" />
      <rect x="31" y="17.6" width="3" height="21" rx="1.2" fill="#a16d42" />
      <rect x="42" y="17.6" width="3" height="20" rx="1.2" fill="#a16d42" />
      <rect x="29.4" y="22.4" width="17" height="2.8" rx="1.4" fill="#b98250" />
      <rect x="29.4" y="29.4" width="17" height="2.8" rx="1.4" fill="#b98250" />
      <path d="M29.4 25.2h17M29.4 32.2h17" fill="none" stroke="#93633a" strokeWidth="0.9" />
      <path d="M32.5 18.4V5.6" fill="none" stroke="#a16d42" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M33.2 5.4 41.6 8.4 33.2 11.6Z" fill="#3f8ff2" stroke="#3f8ff2" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="9" y="31" width="2.6" height="9" rx="1.3" fill="#a08876" />
      <rect x="21" y="31" width="2.6" height="9" rx="1.3" fill="#a08876" />
      <rect x="12.6" y="32" width="2.6" height="8.4" rx="1.3" fill="#8b735f" />
      <rect x="17.8" y="32" width="2.6" height="8.4" rx="1.3" fill="#8b735f" />
      <path d="M9 38.8h2.6M21 38.8h2.6M12.6 39.4h2.6M17.8 39.4h2.6" fill="none" stroke="#5a4a40" strokeWidth="2.2" />
      <g fill="#efe4d1">
        <circle cx="9.6" cy="29.6" r="4.6" />
        <circle cx="16.4" cy="31.2" r="4.8" />
        <circle cx="22.6" cy="29.8" r="4.4" />
      </g>
      <g fill="#fffaf0">
        <circle cx="9.4" cy="26.6" r="4.8" />
        <circle cx="15.4" cy="23.8" r="5.4" />
        <circle cx="21.6" cy="25.8" r="5" />
        <circle cx="15.6" cy="28.4" r="5" />
        <circle cx="5.6" cy="25.4" r="2.4" />
      </g>
      <ellipse cx="22.4" cy="21" rx="2.4" ry="1.2" fill="#a08876" transform="rotate(-24 22.4 21)" />
      <ellipse cx="30.8" cy="21" rx="2.4" ry="1.2" fill="#a08876" transform="rotate(24 30.8 21)" />
      <ellipse cx="22.6" cy="21" rx="1.4" ry="0.6" fill="#ffb3c1" transform="rotate(-24 22.6 21)" />
      <ellipse cx="30.6" cy="21" rx="1.4" ry="0.6" fill="#ffb3c1" transform="rotate(24 30.6 21)" />
      <path d="M22.4 28.2q4.2 2.2 8.4 0" fill="none" stroke="#3f8ff2" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="26.6" cy="23.4" rx="4.2" ry="5" fill="#a08876" />
      <g fill="#fffaf0">
        <circle cx="24.4" cy="18.6" r="2" />
        <circle cx="26.6" cy="17.6" r="2.2" />
        <circle cx="28.8" cy="18.6" r="2" />
      </g>
      <circle cx="24.9" cy="22.6" r="1" fill="#3b2a33" />
      <circle cx="28.3" cy="22.6" r="1" fill="#3b2a33" />
      <path d="M25.6 26.2q1 .8 2 0" fill="none" stroke="#5e4a40" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M24.4 32.8 25.2 29.4Q26.6 28.6 28 29.4L28.8 32.8Z" fill="#3f8ff2" stroke="#2d6fcf" strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="26.6" cy="33.4" r="0.8" fill="#2d6fcf" />
    </>
  );
}

/** A little mountain: a peak of rock with snow on its top. (x, y) is its tip, and it stands `size` tall. */
function LittlePeak({ x, y, size }: { x: number; y: number; size: number }) {
  const s = size;
  return (
    <>
      <path d={`M${x} ${y}L${x + s * 0.62} ${y + s}H${x - s * 0.62}Z`} fill="#a8a3c4" stroke="#a8a3c4" strokeWidth="1" strokeLinejoin="round" />
      <path d={`M${x} ${y}L${x + s * 0.62} ${y + s}H${x + s * 0.12}Z`} fill="#8d87a8" />
      <path
        d={`M${x} ${y}L${x + s * 0.24} ${y + s * 0.4}L${x + s * 0.08} ${y + s * 0.32}L${x - s * 0.06} ${y + s * 0.42}L${x - s * 0.24} ${y + s * 0.4}Z`}
        fill="#fff"
        stroke="#fff"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
    </>
  );
}

/** Two snowy mountain peaks over a green meadow, and a kite flying in the breeze: Breezy Peaks. */
function Peaks() {
  return (
    <>
      <path d="M21 41 33.6 13.4 46.4 41Z" fill="#c6bfd4" stroke="#c6bfd4" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M33.6 13.4 46.4 41H37Z" fill="#a8a3c4" />
      <path d="M33.6 13.4 37.2 21.2 35 20 33 21.8 30.6 20.8Z" fill="#fff" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
      <path d="M1.6 43 17.8 8.6 34 43Z" fill="#a8a3c4" stroke="#a8a3c4" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M17.8 8.6 34 43H22.6Z" fill="#8d87a8" />
      <path d="M17.8 8.6 23 19.6 20 17.8 17.4 20.4 14.6 18.2 12.6 19.6Z" fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M1.6 40.6Q12.6 35.6 24 37.6T46.4 36.4V46.4H1.6Z" fill="#8ccf63" />
      <path d="M1.6 44.2Q14 40.4 26 42T46.4 41.4V46.4H1.6Z" fill="#6cbb58" />
      <path d="M39.6 14.6q-1.6 3 .6 5.4t-.2 5.6" fill="none" stroke="#c9a66b" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M40.4 2.6 44.6 8.6 40.4 14.6 36.2 8.6Z" fill="#ff6b6b" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
      <path d="M40.4 2.6V14.6M36.2 8.6H44.6" fill="none" stroke="#fff" strokeWidth="0.8" />
      <path d="M38.8 19.6 40.2 20.4 38.8 21.2ZM41.6 19.6 40.2 20.4 41.6 21.2Z" fill="#ffd43b" />
    </>
  );
}

/** A diamond kite high in the breeze: two red panels and two white, crossed spars, and a long tail tied with bows. A kite flown. */
function Kite() {
  const bows = [
    { x: 20.8, y: 37.4, fill: "#ffd43b" },
    { x: 24.2, y: 42.4, fill: "#7cc7ff" },
  ];
  return (
    <>
      <path d="M26 33.4q-5.6 3.2-2 6.4t-1.8 7.2" fill="none" stroke="#c9a66b" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M24 16 6 46" fill="none" stroke="#9a8a7a" strokeWidth="0.7" />
      <g transform="rotate(12 24 17)">
        <path d="M24 2.6 36.4 15.6 24 35 11.6 15.6Z" fill="#fffdf6" stroke="#7a4e36" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M24 2.6 24 15.6 11.6 15.6ZM24 15.6 36.4 15.6 24 35Z" fill="#ff6b6b" />
        <path d="M24 2.6V35M11.6 15.6H36.4" fill="none" stroke="#7a4e36" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      {bows.map((bow) => (
        <path
          key={bow.fill}
          transform={`translate(${bow.x} ${bow.y})`}
          d="M-2.8-1.8 0 0-2.8 1.8ZM2.8-1.8 0 0 2.8 1.8Z"
          fill={bow.fill}
          stroke={bow.fill}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      ))}
      <Sparkle x={41.6} y={8} size={3.2} fill="#ffd84a" />
      <Sparkle x={8.4} y={8.6} size={2.2} fill="#ffd84a" />
    </>
  );
}

/** One of Juno's fennec kits: pale sand fur, great big ears pink inside, and a bushy tail with a dark tip. */
function Kit() {
  return (
    <>
      <path d="M30.6 43.4q10.6 1.2 11.6-6.4q.4-4.4-2.6-6.6" fill="none" stroke="#e2bd88" strokeWidth="6.6" strokeLinecap="round" />
      <path d="M30.6 43.4q10.6 1.2 11.6-6.4q.4-4.4-2.6-6.6" fill="none" stroke="#f3d3a0" strokeWidth="5" strokeLinecap="round" />
      <path d="M42.3 34.4q-.3-2.6-2.7-4" fill="none" stroke="#5b4033" strokeWidth="5.6" strokeLinecap="round" />
      <ellipse cx="24" cy="39.6" rx="10" ry="7.2" fill="#f7dcae" />
      <ellipse cx="24" cy="41.4" rx="5.6" ry="4.6" fill="#fff8ee" />
      <ellipse cx="18.6" cy="46" rx="3.2" ry="1.7" fill="#e2bd88" />
      <ellipse cx="29.4" cy="46" rx="3.2" ry="1.7" fill="#e2bd88" />
      <path d="M8.6 21 5.4 2.6 19.6 12Z" fill="#ecc893" stroke="#ecc893" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M39.4 21 42.6 2.6 28.4 12Z" fill="#ecc893" stroke="#ecc893" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M10.4 17.6 8.4 7 16.8 12.6Z" fill="#ffb3aa" stroke="#ffb3aa" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M37.6 17.6 39.6 7 31.2 12.6Z" fill="#ffb3aa" stroke="#ffb3aa" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="24" cy="24" rx="13.4" ry="11.6" fill="#f7dcae" />
      <path d="M11 25Q11.6 33.4 18.6 35.2Q24 36.2 29.4 35.2Q36.4 33.4 37 25Q33.6 28.4 29.8 27.8Q26.8 27.4 24 29.2Q21.2 27.4 18.2 27.8Q14.4 28.4 11 25Z" fill="#fff8ee" />
      <circle cx="18.8" cy="22.6" r="2.4" fill="#3b2a33" />
      <circle cx="29.2" cy="22.6" r="2.4" fill="#3b2a33" />
      <circle cx="19.6" cy="21.8" r="0.85" fill="#fff" />
      <circle cx="30" cy="21.8" r="0.85" fill="#fff" />
      <path d="M22 28.8h4Q25.6 31 24 31.2Q22.4 31 22 28.8Z" fill="#3b2a24" />
      <path d="M21.8 32.6q1.1 1.1 2.2-.1q1.1 1.2 2.2.1" fill="none" stroke="#3b2a24" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="14.2" cy="29.4" r="1.9" fill="#ffa8a0" opacity="0.9" />
      <circle cx="33.8" cy="29.4" r="1.9" fill="#ffa8a0" opacity="0.9" />
    </>
  );
}

/** Milo in his red kart, seen from the side and driving to the right, with his ears blown back and his scarf flying. */
function KartSide() {
  return (
    <>
      <ellipse cx="13.4" cy="13" rx="1.9" ry="5.4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(-56 13.4 13)" />
      <ellipse cx="16.4" cy="11.4" rx="1.9" ry="5.4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(-40 16.4 11.4)" />
      <ellipse cx="16.5" cy="11.6" rx="0.8" ry="3.6" fill="#ffb3c6" transform="rotate(-40 16.5 11.6)" />
      <path d="M10.4 29 9.6 21.4Q9.8 20.2 11 20.4L13.6 21 14.6 29Z" fill="#3a3644" />
      <ellipse cx="18" cy="25" rx="4.8" ry="4" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" />
      <path d="M15 21.8 8.8 20.2 9.8 23.8Z" fill="#ff7a66" stroke="#ff7a66" strokeWidth="1" strokeLinejoin="round" />
      <path d="M15.2 22q4.4 2 8.6-.6" fill="none" stroke="#ff7a66" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="21.6" cy="17.2" r="5" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" />
      <circle cx="23.8" cy="16.6" r="1.15" fill="#3b2a33" />
      <circle cx="24.2" cy="16.2" r="0.4" fill="#fff" />
      <circle cx="24.8" cy="19.4" r="1.3" fill="#ff9db6" opacity="0.8" />
      <path d="M20.6 24.4 26 22.8" fill="none" stroke="#fff7ec" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27 25.2 29.4 28.4" fill="none" stroke="#3a3644" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="26.6" cy="22.8" rx="1.1" ry="2.6" fill="none" stroke="#3a3644" strokeWidth="1.3" />
      {/* The kart: a long red body with a pointed nose, a darker sill, and fat black tyres. */}
      <path d="M27.4 27.6 41.6 30.2Q43.6 30.8 43.2 33.6H27.4Z" fill="#ff4f5e" />
      <rect x="8.6" y="27.4" width="24" height="6.2" rx="2.6" fill="#ff4f5e" />
      <path d="M8.6 31.8H43.2V33.4Q43.2 34.4 42.2 34.4H11.2Q8.6 34.4 8.6 31.8Z" fill="#d93a4b" />
      <rect x="11" y="28.4" width="14" height="1.2" rx="0.6" fill="#ff8a95" />
      <circle cx="12.4" cy="34.4" r="4.6" fill="#2f2b38" />
      <circle cx="12.4" cy="34.4" r="1.7" fill="#cfd6e6" />
      <circle cx="37.6" cy="35" r="3.8" fill="#2f2b38" />
      <circle cx="37.6" cy="35" r="1.4" fill="#cfd6e6" />
    </>
  );
}

/** Milo in his red kart, seen from behind: two fat tyres, the red tail with its lights, the seat, and his head and ears over it. (x, y) is the middle of the ground under it. */
function KartFromBehind({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx="0" cy="-0.4" rx="12" ry="1.6" fill="#1d2a55" opacity="0.18" />
      <ellipse cx="-2.2" cy="-22" rx="1.7" ry="4.8" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(-12 -2.2 -22)" />
      <ellipse cx="2.2" cy="-22" rx="1.7" ry="4.8" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" transform="rotate(12 2.2 -22)" />
      <circle cx="0" cy="-15.4" r="4.6" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="0.8" />
      <rect x="-4" y="-12" width="8" height="2" rx="1" fill="#ff7a66" />
      <rect x="-4.4" y="-11" width="8.8" height="5.4" rx="2" fill="#3a3644" />
      <rect x="-11.2" y="-7" width="5.2" height="7" rx="1.8" fill="#2f2b38" />
      <rect x="6" y="-7" width="5.2" height="7" rx="1.8" fill="#2f2b38" />
      <rect x="-7.6" y="-7.8" width="15.2" height="5" rx="2.2" fill="#ff4f5e" />
      <rect x="-6.6" y="-3.6" width="13.2" height="1.8" rx="0.9" fill="#d93a4b" />
      <circle cx="-4.6" cy="-5.6" r="0.95" fill="#ffd66b" />
      <circle cx="4.6" cy="-5.6" r="0.95" fill="#ffd66b" />
    </g>
  );
}

/** Milo racing his red kart along the circuit, by a kerb striped red and white, under the chequered flag of the finish. Zola's Canyon Cup. */
function KartRace() {
  return (
    <>
      <path d="M0 38.4H48V48H0Z" fill="#6a6378" />
      <path d="M0 37.6H48" fill="none" stroke="#fff8ee" strokeWidth="2.6" />
      <path d="M0 37.6H48" fill="none" stroke="#e2483f" strokeWidth="2.6" strokeDasharray="4 4" />
      <path d="M4 44.2h8M20 44.2h8M36 44.2h8" fill="none" stroke="#ffd66b" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M1.6 22.8h5.6M.8 27h5M2.8 31.2h4" fill="none" stroke="#8fb4e6" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M33.6 2.6V17.6" fill="none" stroke="#7b8194" strokeWidth="1.4" strokeLinecap="round" />
      <g transform="translate(34.2 2.6) skewY(6)">
        <rect width="12" height="8" fill="#fff" stroke="#33343f" strokeWidth="0.8" />
        <path d="M0 0h4v4H0ZM8 0h4v4H8ZM4 4h4v4H4Z" fill="#33343f" />
      </g>
      <KartSide />
    </>
  );
}

/** Milo's kart driving up to a purple number gate with the answer to a sum on its board. Ozzie's Sum Gates. */
function SumGates() {
  return (
    <>
      <path d="M0 34Q24 30.4 48 34V48H0Z" fill="#e9a468" />
      <path d="M12 48 20.8 31.6H27.2L36 48Z" fill="#6a6378" />
      <path d="M24 33.6V36M24 39.6V43" fill="none" stroke="#ffd66b" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="8.4" y="11" width="3.6" height="25" rx="1.4" fill="#7a4dff" />
      <rect x="36" y="11" width="3.6" height="25" rx="1.4" fill="#7a4dff" />
      <rect x="6.4" y="11.6" width="35.2" height="5.4" rx="2.2" fill="#7a4dff" />
      <rect x="6.4" y="13.6" width="35.2" height="1.4" fill="#fff8ee" />
      <rect x="15.6" y="2.6" width="16.8" height="11.4" rx="2.2" fill="#fff8ee" stroke="#3d86f0" strokeWidth="1.5" />
      <text x="24" y="11.6" textAnchor="middle" fontSize="8.6" fontWeight="800" fill="#2b2738">
        12
      </text>
      <KartFromBehind x={24} y={46.4} size={0.95} />
    </>
  );
}

/** Milo's kart sailing off the yellow ramp towards the coloured landing pads. Roxy's Long Jump. */
function LongJump() {
  return (
    <>
      <path d="M0 36.6Q24 33 48 36.6V48H0Z" fill="#e9a468" />
      <ellipse cx="22" cy="42" rx="4.8" ry="2.4" fill="#ff9a4d" />
      <ellipse cx="32.4" cy="42" rx="4.8" ry="2.4" fill="#eee85a" />
      <ellipse cx="42.6" cy="42" rx="4.8" ry="2.4" fill="#5fd08a" />
      <text x="32.4" y="43.6" textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#2b2738">
        4
      </text>
      <path d="M0.6 42.4H15.6V33.6Z" fill="#ffd66b" stroke="#ffd66b" strokeWidth="1" strokeLinejoin="round" />
      <path d="M0.6 42.4 15.6 33.6" fill="none" stroke="#d9ad3f" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M15.6 32Q21 12 33 31" fill="none" stroke="#8fb4e6" strokeWidth="1.5" strokeDasharray="0.1 2.6" strokeLinecap="round" />
      <g transform="translate(13 1.6) scale(0.56) rotate(-10 26 24)">
        <KartSide />
      </g>
    </>
  );
}

/** A parcel tied up with red string and a bow, and a compass behind it with its north point red. Humphrey's Parcel Post. */
function ParcelPost() {
  return (
    <>
      <circle cx="33" cy="15" r="11" fill="#fff8ee" stroke="#c9935a" strokeWidth="1.4" />
      <path d="M33 4.6 35.4 12.6 43.4 15 35.4 17.4 33 25.4 30.6 17.4 22.6 15 30.6 12.6Z" fill="#7b8194" stroke="#7b8194" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M33 4.6 35.4 12.6 33 15 30.6 12.6Z" fill="#e2483f" stroke="#e2483f" strokeWidth="0.6" strokeLinejoin="round" />
      <circle cx="33" cy="15" r="1.2" fill="#fff8ee" />
      <ellipse cx="19" cy="41.4" rx="15" ry="2" fill="#1d2a55" opacity="0.12" />
      <path d="M6 24 12 18.4H32L26 24Z" fill="#ddb07a" />
      <rect x="6" y="24" width="20" height="16" fill="#c9935a" />
      <path d="M26 24 32 18.4V34.4L26 40Z" fill="#b07a45" />
      <rect x="8.4" y="27.2" width="6" height="4" rx="0.6" fill="#fff8ee" />
      <path d="M16 24V40M29 21.2V37.2M16 24 22 18.4M9 21.2H29" fill="none" stroke="#e2483f" strokeWidth="1.8" />
      <path d="M19 21.2q-4.4-4.2-5.6-.6q2.4 2.4 5.6.6ZM19 21.2q4.4-4.2 5.6-.6q-2.4 2.4-5.6.6Z" fill="#e2483f" stroke="#e2483f" strokeWidth="0.8" strokeLinejoin="round" />
    </>
  );
}

/** Milo's kart parked straight in a bay between yellow lines, under the bay's number on a board rimmed in blue. Daisy's Park It! */
function ParkIt() {
  return (
    <>
      <path d="M2 46 6.4 28H41.6L46 46Z" fill="#6a6378" stroke="#6a6378" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11.4 46 13.6 30.4H34.4L36.6 46" fill="none" stroke="#ffd66b" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M24 30.4V19" fill="none" stroke="#7b8194" strokeWidth="1.8" />
      <rect x="16.6" y="4.4" width="14.8" height="14.6" rx="2.4" fill="#fff8ee" stroke="#3d86f0" strokeWidth="1.8" />
      <text x="24" y="16" textAnchor="middle" fontSize="11.6" fontWeight="800" fill="#2b2738">
        7
      </text>
      <KartFromBehind x={24} y={44.2} size={0.9} />
    </>
  );
}

/** One skittle, white with a red band round its neck. (x, y) is the middle of its foot. */
function Skittle({ x, y, size = 1, turn = 0 }: { x: number; y: number; size?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path
        d="M-2.6 0Q-4.6-4.6-3.8-8.6Q-3-11-1.6-12.2Q-1.1-13.4-1.4-14.6Q-1.6-16.8 0-16.8Q1.6-16.8 1.4-14.6Q1.1-13.4 1.6-12.2Q3-11 3.8-8.6Q4.6-4.6 2.6 0Z"
        fill="#fffaf2"
        stroke="#d9cbb8"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <path d="M-1.6-12.6H1.6" fill="none" stroke="#e2483f" strokeWidth="1.6" />
      <path d="M-2.2-7.2Q-2.6-4.4-1.6-1.6" fill="none" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
    </g>
  );
}

/** Three skittles standing and one tumbling, and the front of Milo's kart that bumped it. Arlo's Kart Skittles. */
function KartSkittles() {
  return (
    <>
      <ellipse cx="25" cy="42.6" rx="22" ry="4.6" fill="#e9a468" />
      <Skittle x={30.4} y={42} size={1.15} />
      <Skittle x={37.6} y={41.4} size={1.15} />
      <Skittle x={44.2} y={42.4} size={1.05} />
      <Skittle x={21.4} y={40.8} size={1.1} turn={34} />
      <Sparkle x={17.4} y={22.4} size={3} fill="#ffd84a" />
      <Sparkle x={26.6} y={18.6} size={2} fill="#ffd84a" />
      <g transform="translate(-27.6 7)">
        <path d="M27.4 27.6 41.6 30.2Q43.6 30.8 43.2 33.6H27.4Z" fill="#ff4f5e" />
        <path d="M27.4 31.8H43.2V33.4Q43.2 34.4 42.2 34.4H27.4Z" fill="#d93a4b" />
        <circle cx="37.6" cy="35" r="3.8" fill="#2f2b38" />
        <circle cx="37.6" cy="35" r="1.4" fill="#cfd6e6" />
      </g>
    </>
  );
}

/** A little saguaro cactus with a pink flower on top. (x, y) is the middle of its foot, and it stands `size` tall. */
function LittleCactus({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <path d="M-1.6 0V-8.4Q-1.6-10 0-10Q1.6-10 1.6-8.4V0Z" fill="#4f9d55" />
      <path d="M-1.6-4.2H-2.8Q-3.8-4.2-3.8-5.2V-7.2M1.6-5.6H2.8Q3.8-5.6 3.8-6.6V-8.2" fill="none" stroke="#4f9d55" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="0" cy="-10" r="1" fill="#ff6fa3" />
    </g>
  );
}

/** Red mesas striped with pale rock, a cactus in flower, and the circuit's kerb running past under a warm sun: Turbo Canyon. */
function Canyon() {
  return (
    <>
      <circle cx="34" cy="10.6" r="6" fill="#ffd25e" />
      <path d="M19.6 31V17.6Q19.6 16 21.2 16H40.4Q42 16 42 17.6V31Z" fill="#c8603d" />
      <path d="M37.2 16H40.4Q42 16 42 17.6V31H37.2Z" fill="#a44a34" />
      <path d="M19.6 21.4H42" fill="none" stroke="#e9b98a" strokeWidth="1.2" />
      <path d="M1.6 34V21.6Q1.6 20 3.2 20H19.4Q21 20 21 21.6V34Z" fill="#c8603d" />
      <path d="M16.6 20H19.4Q21 20 21 21.6V34H16.6Z" fill="#a44a34" />
      <path d="M1.6 25.2H21M1.6 29.4H21" fill="none" stroke="#e9b98a" strokeWidth="1.2" />
      <path d="M0 32.6Q12 29.8 24 31.8T48 30.8V48H0Z" fill="#e9a468" />
      <path d="M0 41.2Q24 38 48 41.2V48H0Z" fill="#6a6378" />
      <path d="M0 41.2Q24 38 48 41.2" fill="none" stroke="#fff8ee" strokeWidth="2.2" />
      <path d="M0 41.2Q24 38 48 41.2" fill="none" stroke="#e2483f" strokeWidth="2.2" strokeDasharray="3.6 3.6" />
      <rect x="33.4" y="18.4" width="5" height="20.6" rx="2.5" fill="#4f9d55" />
      <path d="M33.4 30.6H31Q29 30.6 29 28.6V24.4M38.4 27.6H40.6Q42.6 27.6 42.6 25.6V21.4" fill="none" stroke="#4f9d55" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M35.2 21.4V36.4" fill="none" stroke="#74ad45" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="35.9" cy="18.4" r="1.9" fill="#ff6fa3" />
    </>
  );
}

/** A race flag flying high by the track: chequered red and white, on a tall white pole with red bands and a gold ball on top, standing in an old tyre. A flag raised. */
function RaceFlag() {
  const reds = [
    [0, 0],
    [2, 0],
    [1, 1],
    [3, 1],
    [0, 2],
    [2, 2],
  ];
  return (
    <>
      <ellipse cx="17" cy="42.6" rx="7.4" ry="3.2" fill="#3a3644" />
      <ellipse cx="17" cy="41.8" rx="4.4" ry="1.6" fill="#b9b2a6" />
      <rect x="15.8" y="5.6" width="2.4" height="36.4" rx="1.2" fill="#fff8ee" stroke="#d8d0c4" strokeWidth="0.6" />
      <rect x="15.6" y="33.4" width="2.8" height="2.4" fill="#e2483f" />
      <rect x="15.6" y="21.6" width="2.8" height="2.4" fill="#e2483f" />
      <circle cx="17" cy="4.8" r="2.4" fill="#ffdb3a" stroke="#e0b21f" strokeWidth="0.8" />
      <g transform="translate(18.2 7) skewY(-4)">
        <rect width="22.4" height="13.8" fill="#fff" stroke="#d8d0c4" strokeWidth="0.6" />
        {reds.map(([column, row]) => (
          <rect key={`${column}-${row}`} x={column * 5.6} y={row * 4.6} width="5.6" height="4.6" fill="#ff4f5e" />
        ))}
      </g>
      <path d="M43.6 7.4q1.6 1.4 0 2.8M44.6 13q1.6 1.4 0 2.8" fill="none" stroke="#8fb4e6" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** One of the canyon's singing barrels, sunk in the sand to its lid, which is painted the colour of its note. (x, y) is the middle of its lid. */
function LittleBarrel({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx="0" cy="1.2" rx="7" ry="3.2" fill="#e9a468" />
      <ellipse cx="0" cy="0" rx="5.2" ry="2.4" fill="#cfd6e6" />
      <ellipse cx="0" cy="0" rx="4.5" ry="1.95" fill="#ff6b6b" />
      <ellipse cx="0" cy="0" rx="2.8" ry="1.15" fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="0.5" />
      <circle cx="2.6" cy="-0.6" r="0.55" fill="#4d5266" />
    </g>
  );
}

/** One of the little singing cowbells of the mountain, golden, with its clapper showing under it. (x, y) is its middle. */
function LittleCowbell({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-1.6-5.2a1.6 1.6 0 0 1 3.2 0" fill="none" stroke="#d49b2c" strokeWidth="1" />
      <path d="M-4.4 4.2-3.2-3.4Q-3-5-1.4-5H1.4Q3-5 3.2-3.4L4.4 4.2Z" fill="#f2c14e" stroke="#d49b2c" strokeWidth="0.8" strokeLinejoin="round" />
      <ellipse cx="0" cy="4.2" rx="4.4" ry="1.1" fill="#4a3a2a" />
      <circle cx="0" cy="5.4" r="1" fill="#6b5235" />
      <path d="M-1.6-3.2-2.2 1.8" fill="none" stroke="#fff3c4" strokeWidth="0.9" strokeLinecap="round" />
    </g>
  );
}

/** One of Bea's kits: a small brown beaver sitting up, with a pale muzzle, two front teeth and a flat dark tail behind. */
function BeaverKit() {
  return (
    <>
      <ellipse cx="36.6" cy="42" rx="8.6" ry="3.6" fill="#4f3f38" transform="rotate(-14 36.6 42)" />
      <path d="M31.6 41.6 41.6 39.2M33 44 42.6 41.6M36 39.4 38.4 45" fill="none" stroke="#6b5850" strokeWidth="0.7" strokeLinecap="round" />
      <ellipse cx="24" cy="38.6" rx="10" ry="8" fill="#a8714c" />
      <ellipse cx="24" cy="40.4" rx="5.6" ry="5.2" fill="#e6c3a0" />
      <ellipse cx="18.4" cy="46" rx="3.3" ry="1.7" fill="#8b5a3a" />
      <ellipse cx="29.6" cy="46" rx="3.3" ry="1.7" fill="#8b5a3a" />
      <circle cx="12.2" cy="13.4" r="4" fill="#8b5a3a" />
      <circle cx="35.8" cy="13.4" r="4" fill="#8b5a3a" />
      <circle cx="12.4" cy="13.6" r="2" fill="#c99a78" />
      <circle cx="35.6" cy="13.6" r="2" fill="#c99a78" />
      <ellipse cx="24" cy="21.6" rx="13.6" ry="12" fill="#a8714c" />
      <ellipse cx="24" cy="26.4" rx="7.8" ry="5.8" fill="#e6c3a0" />
      <path d="M21.6 26.8h4.8v3.8Q26.4 31.8 25.2 31.8H22.8Q21.6 31.8 21.6 30.6Z" fill="#fff4dc" stroke="#c9a877" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M24 27v4.8" fill="none" stroke="#c9a877" strokeWidth="0.6" />
      <ellipse cx="24" cy="24.2" rx="2.7" ry="1.9" fill="#3b2622" />
      <circle cx="18.6" cy="19.6" r="2.4" fill="#3b2a33" />
      <circle cx="29.4" cy="19.6" r="2.4" fill="#3b2a33" />
      <circle cx="19.4" cy="18.8" r="0.85" fill="#fff" />
      <circle cx="30.2" cy="18.8" r="0.85" fill="#fff" />
      <circle cx="13.8" cy="25.2" r="1.9" fill="#ffa8a0" opacity="0.9" />
      <circle cx="34.2" cy="25.2" r="1.9" fill="#ffa8a0" opacity="0.9" />
    </>
  );
}

/** The town's yellow digger from the side, facing right: tracks, a cab with a window, and its arm bent over to the bucket. (x, y) is the middle of the ground under it. */
function DiggerSide({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M4.6-11.4 10.4-26.6 18-18.2" fill="none" stroke="#c98f00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.6-11.4 10.4-26.6 18-18.2" fill="none" stroke="#f2b705" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10.4" cy="-26.6" r="1.1" fill="#3b3f46" />
      <path d="M14.2-18.6h7.4q.4 5-4.6 6.2Z" fill="#f2b705" stroke="#c98f00" strokeWidth="0.9" strokeLinejoin="round" />
      <rect x="-9.4" y="-5.8" width="18.8" height="5.8" rx="2.9" fill="#2f3238" />
      <circle cx="-6.2" cy="-2.9" r="1.35" fill="#8d939b" />
      <circle cx="0" cy="-2.9" r="1.35" fill="#8d939b" />
      <circle cx="6.2" cy="-2.9" r="1.35" fill="#8d939b" />
      <rect x="-8.4" y="-12.4" width="15" height="7" rx="1.6" fill="#f2b705" />
      <path d="M-8.4-8H6.6V-7Q6.6-5.4 5-5.4H-6.8Q-8.4-5.4-8.4-7Z" fill="#c98f00" />
      <path d="M-7-12V-19Q-7-20.4-5.6-20.4H-.4Q.8-20.4 1.2-19.2L3.2-12Z" fill="#f2b705" />
      <path d="M-5.2-13.6V-18.6H-.9L.6-13.6Z" fill="#9fd3ea" />
      <rect x="-4" y="-22" width="2.4" height="1.8" rx="0.7" fill="#f07c1e" />
    </g>
  );
}

/** The digger tipping a scoop of sand into the blue lorry, under a board with the number of scoops asked for. Digby's Digger Dig. */
function DiggerDig() {
  return (
    <>
      <path d="M0 41.4Q24 38.6 48 41.4V48H0Z" fill="#dcc088" />
      <rect x="33.6" y="2.6" width="12" height="11.4" rx="2.2" fill="#fff8ee" stroke="#3d86f0" strokeWidth="1.5" />
      <text x="39.6" y="11.6" textAnchor="middle" fontSize="8.6" fontWeight="800" fill="#2b2738">
        5
      </text>
      {/* The lorry: its grey bed heaped with sand, its blue cab, and two fat tyres. */}
      <path d="M26 34.6Q32.4 28.4 38.8 34.6Z" fill="#ecd08c" />
      <rect x="25.4" y="34.4" width="14" height="4.8" fill="#8d939b" />
      <path d="M39.4 39.2V31.4Q39.4 30.2 40.6 30.2H43.2Q44.2 30.2 44.7 31.1L46.5 34.4Q47 35.2 47 36V39.2Z" fill="#3d7fd0" />
      <path d="M41 31.6h2l1.5 2.8H41Z" fill="#cfe9f5" />
      <rect x="25.4" y="38.8" width="21.6" height="1.8" fill="#2f62a8" />
      <circle cx="30" cy="41.6" r="2.8" fill="#2f3238" />
      <circle cx="30" cy="41.6" r="1" fill="#c9ccd1" />
      <circle cx="42.4" cy="41.6" r="2.8" fill="#2f3238" />
      <circle cx="42.4" cy="41.6" r="1" fill="#c9ccd1" />
      {/* Sand falling from the bucket. */}
      <circle cx="30.4" cy="31.2" r="0.8" fill="#d9b25c" />
      <circle cx="31.8" cy="32.8" r="0.7" fill="#d9b25c" />
      <DiggerSide x={12.6} y={42.2} />
    </>
  );
}

/** The yellow tower crane lowering a red block onto a tower of two: Nell's Crane Stack. */
function CraneStack() {
  return (
    <>
      <ellipse cx="26" cy="44.2" rx="21" ry="2.8" fill="#cdc8bf" />
      <path d="M10.6 2.4 3.4 7M10.6 2.4 40 7" fill="none" stroke="#c98f00" strokeWidth="0.9" />
      <rect x="8.6" y="2" width="4" height="41" fill="#f2b705" />
      <path d="M8.6 12.6l4 5.4-4 5.4 4 5.4-4 5.4 4 5.4" fill="none" stroke="#c98f00" strokeWidth="0.9" />
      <rect x="5.6" y="42" width="10" height="2.6" rx="0.8" fill="#3b3f46" />
      <rect x="2" y="6.4" width="42.4" height="3.4" rx="1.2" fill="#f2b705" />
      <path d="M14 8.1h29" fill="none" stroke="#c98f00" strokeWidth="0.8" strokeDasharray="2.4 1.6" />
      <rect x="1.4" y="9.4" width="5.8" height="5.2" rx="0.8" fill="#3b3f46" />
      <rect x="12.4" y="9.8" width="5.8" height="5.6" rx="1" fill="#f2b705" stroke="#c98f00" strokeWidth="0.6" />
      <rect x="13.6" y="10.9" width="3.4" height="2.6" rx="0.5" fill="#9fd3ea" />
      {/* The trolley, its cable, and the block on the hook. */}
      <rect x="28.8" y="9.6" width="4.4" height="1.8" rx="0.5" fill="#3b3f46" />
      <path d="M31 11.4v5.4" fill="none" stroke="#3b3f46" strokeWidth="1" />
      <path d="M29.4 16.6h3.2l-.4 1.8h-2.4Z" fill="#3b3f46" />
      <rect x="25.2" y="18.2" width="11.6" height="7.4" rx="1.3" fill="#d8343c" />
      <rect x="25.2" y="23.4" width="11.6" height="2.2" rx="1.1" fill="#aa2630" />
      <path d="M27.2 20.2h4" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
      {/* The tower so far. */}
      <rect x="25.2" y="28.6" width="11.6" height="7.4" rx="1.3" fill="#3fae58" />
      <rect x="25.2" y="33.8" width="11.6" height="2.2" rx="1.1" fill="#2c8743" />
      <rect x="25.2" y="36" width="11.6" height="7.4" rx="1.3" fill="#3a82e0" />
      <rect x="25.2" y="41.2" width="11.6" height="2.2" rx="1.1" fill="#2b62b2" />
      <path d="M39.6 20.4v3.6M38.2 22.6l1.4 1.6 1.4-1.6" fill="none" stroke="#7b8194" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** A plank laid across a ditch with water in it, and the red and white measuring rod over the gap: Hazel's Bridge Builder. */
function BridgeBuilder() {
  const lengths = [0, 1, 2, 3, 4, 5];
  return (
    <>
      <path d="M15 39.6Q19.5 37.8 24 39.6T33 39.6V48H15Z" fill="#5fc0e2" />
      <path d="M17.6 43.6q2-1 4 0M26.4 44.6q2-1 4 0" fill="none" stroke="#e4f6fc" strokeWidth="1" strokeLinecap="round" />
      <path d="M0 28H13.6Q15 28 15 29.4V48H0Z" fill="#6a4c33" />
      <path d="M48 28H34.4Q33 28 33 29.4V48H48Z" fill="#6a4c33" />
      <path d="M0 26.6H13.8Q15.6 26.6 15.6 28.4V31H0Z" fill="#86c95a" />
      <path d="M48 26.6H34.2Q32.4 26.6 32.4 28.4V31H48Z" fill="#86c95a" />
      <rect x="9.6" y="23.4" width="28.8" height="4" rx="1" fill="#f0d096" stroke="#a97c45" strokeWidth="0.8" />
      <path d="M19.2 23.8v3.2M28.8 23.8v3.2" fill="none" stroke="#d9b06c" strokeWidth="0.9" />
      {/* The measuring rod over the gap, with a mark at each end of it. */}
      <path d="M15 8.6v9.6M33 8.6v9.6" fill="none" stroke="#3b3f46" strokeWidth="1.1" strokeLinecap="round" />
      {lengths.map((i) => (
        <rect key={i} x={15 + i * 3} y="11.6" width="3" height="3.6" fill={i % 2 === 0 ? "#d8342c" : "#fbfaf5"} />
      ))}
      <rect x="15" y="11.6" width="18" height="3.6" fill="none" stroke="#8a2a25" strokeWidth="0.6" />
    </>
  );
}

/** The big yellow balance with its beam level: sacks in one pan and weights in the other, just the same. Mabel's Weighbridge. */
function Weighbridge() {
  return (
    <>
      <ellipse cx="24" cy="45" rx="15" ry="1.8" fill="#1d2a55" opacity="0.12" />
      <path d="M16 44.4Q24 37.6 32 44.4Z" fill="#c98f00" />
      <rect x="13.4" y="43.4" width="21.2" height="2.4" rx="1.2" fill="#3b3f46" />
      <rect x="22.5" y="15" width="3" height="27" fill="#f2b705" />
      <path d="M8.4 16 3.6 30M8.4 16 13.2 30M39.6 16 34.8 30M39.6 16 44.4 30" fill="none" stroke="#7b8088" strokeWidth="0.9" />
      <rect x="5.4" y="12.8" width="37.2" height="3.4" rx="1.7" fill="#f2b705" stroke="#c98f00" strokeWidth="0.7" />
      <circle cx="24" cy="14.5" r="2.7" fill="#f07c1e" />
      {/* Two sacks in the pan on the left. */}
      <path d="M4.2 30Q3 25.6 5 24.6Q4.6 23.6 5.6 23.4H7.2Q8.2 23.6 7.8 24.6Q9.8 25.6 8.6 30Z" fill="#b8935c" />
      <path d="M8.6 30Q7.4 25 9.4 24Q9 23 10 22.8H11.6Q12.6 23 12.2 24Q14.2 25 13 30Z" fill="#b8935c" />
      <path d="M5 24.6h2.8M9.4 24h2.8" fill="none" stroke="#6a4a28" strokeWidth="0.8" strokeLinecap="round" />
      <path d="M1.8 30h13.2q-.8 3.8-6.6 3.8T1.8 30Z" fill="#c3c8cf" />
      {/* Two weights in the pan on the right. */}
      <rect x="35.2" y="25.4" width="4.2" height="4.6" rx="0.7" fill="#5b6068" />
      <rect x="40" y="25.4" width="4.2" height="4.6" rx="0.7" fill="#5b6068" />
      <path d="M36.4 25.4q.9-1.6 1.8 0M41.2 25.4q.9-1.6 1.8 0" fill="none" stroke="#5b6068" strokeWidth="0.9" />
      <path d="M33 30h13.2q-.8 3.8-6.6 3.8T33 30Z" fill="#c3c8cf" />
      <path d="M20.6 4.4h6.8M20.6 7.6h6.8" fill="none" stroke="#3fae58" strokeWidth="1.9" strokeLinecap="round" />
    </>
  );
}

/** A blue barrel rolling down a timber ramp towards the yellow cart waiting for it: Sprout's Ramp Roll. */
function RampRoll() {
  return (
    <>
      <path d="M0 41.4Q24 38.8 48 41.4V48H0Z" fill="#dcc088" />
      <path d="M8.4 40.6V27M15.6 40.6V33.4" fill="none" stroke="#b8864e" strokeWidth="1.2" />
      <path d="M2.6 40.6V17.6L27.4 40.6Z" fill="#d9a868" stroke="#b8864e" strokeWidth="1" strokeLinejoin="round" />
      <path d="M3.2 18.2 26.6 40" fill="none" stroke="#f0d096" strokeWidth="1.3" strokeLinecap="round" />
      {/* The barrel on its way down, end on: blue, with its end in white and dark quarters. */}
      <path d="M3.6 8.6q2.6-1.6 4.8-.6M1.8 12.4q1.8-1 3.2-.6" fill="none" stroke="#8fb4e6" strokeWidth="1.3" strokeLinecap="round" />
      <g transform="rotate(24 11.6 17.4)">
        <circle cx="11.6" cy="17.4" r="5.6" fill="#3d7fd0" stroke="#2f62a8" strokeWidth="1" />
        <circle cx="11.6" cy="17.4" r="3.6" fill="#2c4a72" />
        <path d="M11.6 17.4V13.8A3.6 3.6 0 0 1 15.2 17.4ZM11.6 17.4V21A3.6 3.6 0 0 1 8 17.4Z" fill="#fbfaf5" />
      </g>
      <path d="M27.6 38.4h4.6" fill="none" stroke="#8fb4e6" strokeWidth="1.5" strokeDasharray="0.1 2.6" strokeLinecap="round" />
      {/* The cart, open at the top, and an arrow down into it. */}
      <path d="M33.6 29.6V36Q33.6 37.6 35.2 37.6H44.4Q46 37.6 46 36V29.6" fill="none" stroke="#f2b705" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M34.6 33.6H45V36Q45 36.8 44.2 36.8H35.4Q34.6 36.8 34.6 36Z" fill="#c98f00" />
      <circle cx="36.8" cy="40.4" r="2.3" fill="#2f3238" />
      <circle cx="36.8" cy="40.4" r="0.85" fill="#c9ccd1" />
      <circle cx="42.8" cy="40.4" r="2.3" fill="#2f3238" />
      <circle cx="42.8" cy="40.4" r="0.85" fill="#c9ccd1" />
      <path d="M39.8 17.4v7M36.8 21.6l3 3 3-3" fill="none" stroke="#3fae58" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** Orange pipes joined up from the tap to the fountain, which is spraying: Wilf's Pipe Tunnels. */
function PipeTunnels() {
  return (
    <>
      <rect x="2.6" y="5" width="34" height="30" rx="3.6" fill="#cdc8bf" />
      <path d="M2.6 20H36.6M19.6 5V35" fill="none" stroke="#b7b1a6" strokeWidth="0.8" />
      {/* The pipes: along from the tap, down, and along again. */}
      <path d="M8 12.6H16Q19.6 12.6 19.6 16.2V23.8Q19.6 27.4 23.2 27.4H36.6Q38 27.4 38 28.8V34" fill="none" stroke="#c8600f" strokeWidth="6.4" strokeLinejoin="round" />
      <path d="M8 12.6H16Q19.6 12.6 19.6 16.2V23.8Q19.6 27.4 23.2 27.4H36.6Q38 27.4 38 28.8V34" fill="none" stroke="#f07c1e" strokeWidth="4.8" strokeLinejoin="round" />
      <path d="M12.4 9.4v6.4M28.4 24.2v6.4" fill="none" stroke="#c8600f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16.4 20h6.4" fill="none" stroke="#c8600f" strokeWidth="1.8" strokeLinecap="round" />
      {/* The tap, with its red wheel. */}
      <circle cx="7.4" cy="12.6" r="4.8" fill="#4f7fb8" />
      <circle cx="7.4" cy="12.6" r="2.9" fill="#d8342c" />
      <circle cx="7.4" cy="12.6" r="0.9" fill="#fbfaf5" />
      {/* The fountain: a brick basin of water, and the spray. */}
      <path d="M38 33.6V22.4M38 25.4Q37.6 18.6 32.6 19.6M38 25.4Q38.4 18.6 43.4 19.6" fill="none" stroke="#2f9be8" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="31.4" cy="22.6" r="0.9" fill="#2f9be8" />
      <circle cx="44.6" cy="22.6" r="0.9" fill="#2f9be8" />
      <circle cx="38" cy="19.4" r="0.9" fill="#2f9be8" />
      <path d="M29 36.4H47L45.4 44.6Q45.2 45.6 44.2 45.6H31.8Q30.8 45.6 30.6 44.6Z" fill="#b4432f" />
      <ellipse cx="38" cy="36.4" rx="9" ry="2.2" fill="#cdc8bf" />
      <ellipse cx="38" cy="36.4" rx="7.4" ry="1.5" fill="#5fc0e2" />
    </>
  );
}

/** A little traffic cone: orange, with a white band and a dark foot. (x, y) is the middle of its foot, and it stands `size` tall. */
function LittleCone({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <rect x="-4" y="-1.5" width="8" height="1.5" rx="0.6" fill="#3b3f46" />
      <path d="M-2.9-1.5-0.8-9.4Q0-10.4 0.8-9.4L2.9-1.5Z" fill="#f07c1e" />
      <path d="M-2.05-4.7h4.1l-.6-2.3h-2.9Z" fill="#fbfaf5" />
    </g>
  );
}

/** A brick house half built, with the yellow tower crane swinging a roof beam over it, and a cone by the door: Builder's Town. */
function Town() {
  return (
    <>
      <path d="M33.4 13.2a3.4 3.4 0 0 1 6.4-1.4 2.8 2.8 0 0 1 4.4 2.6 2.4 2.4 0 0 1-.6 4.6H34a2.9 2.9 0 0 1-.6-5.8Z" fill="#fff" />
      <path d="M0 39.4Q24 35.8 48 39.4V48H0Z" fill="#86c95a" />
      <path d="M0 42.6Q24 39.6 48 42.6V48H0Z" fill="#cdc8bf" />
      {/* The crane: its mast, its long jib over the house, and the beam on its hook. */}
      <path d="M9.8 1.6 2.8 6.4M9.8 1.6 39 6.4" fill="none" stroke="#c98f00" strokeWidth="0.9" />
      <rect x="7.8" y="1.4" width="4" height="39.4" fill="#f2b705" stroke="#c98f00" strokeWidth="0.6" />
      <path d="M7.8 11.6l4 5.2-4 5.2 4 5.2-4 5.2 4 5.2" fill="none" stroke="#c98f00" strokeWidth="0.9" />
      <rect x="1.6" y="5.8" width="42" height="3.4" rx="1.2" fill="#f2b705" stroke="#c98f00" strokeWidth="0.6" />
      <rect x="1" y="8.8" width="5.6" height="5" rx="0.8" fill="#3b3f46" />
      <rect x="11.6" y="9.2" width="5.6" height="5.4" rx="1" fill="#f2b705" stroke="#c98f00" strokeWidth="0.6" />
      <rect x="12.8" y="10.2" width="3.2" height="2.6" rx="0.5" fill="#9fd3ea" />
      <path d="M30 9.2v6.2" fill="none" stroke="#3b3f46" strokeWidth="1" />
      <rect x="23.4" y="15.2" width="13.2" height="2.6" rx="0.8" fill="#d9a868" stroke="#b8864e" strokeWidth="0.6" />
      {/* The house: brick walls going up, a yellow door and a window. */}
      <path d="M21.4 41V25.4H27V22.6H33V25.4H38.6V41Z" fill="#b9574a" />
      <path d="M21.4 30.6H38.6M21.4 35.8H38.6M27 25.4v5.2M33 30.6v5.2M25 35.8V41M35.4 35.8V41" fill="none" stroke="#9c3a2a" strokeWidth="0.7" />
      <rect x="27.6" y="32" width="5" height="9" rx="0.6" fill="#f2b705" stroke="#c98f00" strokeWidth="0.6" />
      <circle cx="31.4" cy="36.8" r="0.6" fill="#3b3f46" />
      <rect x="34.2" y="27.6" width="3.2" height="3.4" fill="#cfe9f5" stroke="#fbfaf5" strokeWidth="0.7" />
      <LittleCone x={43} y={44.4} size={8.4} />
      <LittleCone x={16.6} y={44.6} size={6.4} />
    </>
  );
}

/** A new door on its trestles, half painted, with the open pot of blue paint beside it and the brush across the top: a door painted. */
function PaintPot() {
  return (
    <>
      <ellipse cx="24" cy="44.4" rx="19" ry="2.4" fill="#1d2a55" opacity="0.12" />
      {/* The door, standing up behind: bare timber below, fresh blue above, with a drip running down. */}
      <rect x="4.4" y="4" width="17.6" height="38.4" rx="1.6" fill="#e6c591" stroke="#b8864e" strokeWidth="0.9" />
      <path d="M5 4.8Q5 4.6 6 4.6H20.4Q21.4 4.6 21.4 5.6V24.4Q19.4 26.4 17.6 24.6Q15.6 22.6 13.6 25V29.6Q13.6 30.8 12.4 30.8Q11.2 30.8 11.2 29.6V24.6Q8.4 22.8 5 25Z" fill="#3a82e0" />
      <rect x="7.4" y="8" width="11.6" height="10.6" rx="1" fill="none" stroke="#2b62b2" strokeWidth="0.9" />
      <rect x="7.4" y="31.6" width="11.6" height="7.4" rx="1" fill="none" stroke="#c9a877" strokeWidth="0.9" />
      <circle cx="18.6" cy="23" r="1.1" fill="#ffd43b" stroke="#c98f00" strokeWidth="0.5" />
      {/* The pot, with paint down its side, and the brush lying across it. */}
      <path d="M27.4 26.8a8.6 8.6 0 0 1 17.2 0" fill="none" stroke="#8d939b" strokeWidth="1.2" />
      <path d="M26 28.4H46V41Q46 43.4 43.6 43.4H28.4Q26 43.4 26 41Z" fill="#c3c8cf" />
      <path d="M26 28.4H46V31.6H26Z" fill="#9aa0a8" />
      <ellipse cx="36" cy="28.4" rx="10" ry="2.6" fill="#8d939b" />
      <ellipse cx="36" cy="28.4" rx="8.4" ry="1.8" fill="#3a82e0" />
      <path d="M31.6 30V37.4Q31.6 38.8 30.4 38.8Q29.2 38.8 29.2 37.4V30Z" fill="#3a82e0" />
      <g transform="rotate(-24 36 22)">
        <rect x="23.6" y="19.6" width="14.4" height="3.4" rx="1.7" fill="#d9a868" stroke="#b8864e" strokeWidth="0.6" />
        <rect x="37.6" y="18.6" width="3.2" height="5.4" rx="0.6" fill="#c9ccd1" />
        <path d="M40.8 18.4H46.6Q48 21.3 46.6 24.2H40.8Z" fill="#3a82e0" />
      </g>
    </>
  );
}

/** One of the town's singing pipes: the round top of an orange pipe standing in the ground, with the colour of its note inside. (x, y) is the middle of its top. */
function LittlePipe({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-5 0V4.4Q-5 6.6 0 6.6Q5 6.6 5 4.4V0Z" fill="#c8600f" />
      <ellipse cx="0" cy="0" rx="5" ry="2.4" fill="#f07c1e" />
      <ellipse cx="0" cy="0" rx="3.6" ry="1.6" fill="#2e3138" />
      <ellipse cx="0" cy="0.3" rx="2.6" ry="1" fill="#ffd84a" />
    </g>
  );
}

/** A musical note: a round head tipped a little, a stem and a flag. (x, y) is the middle of its head. */
function MusicNote({ x, y, size = 1, fill }: { x: number; y: number; size?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} fill={fill}>
      <ellipse rx="3.2" ry="2.4" transform="rotate(-22)" />
      <rect x="1.7" y="-11" width="1.7" height="10.6" rx="0.85" />
      <path d="M2.6 -11.2c2.2 1.1 4.6 2.6 4.9 5.6-.5 1.5-1.2 2.3-1.9 2.8.4-2.5-.9-4.2-3-5Z" />
    </g>
  );
}

/** A world's music box with its lid propped open, a gold star on its front and its crank at the side, in that world's colours. */
function MusicBox({ world }: { world: WorldId }) {
  const [bottom, top] = MUSIC_BOX_COLOURS[world];
  return (
    <>
      <ellipse cx="24" cy="44.8" rx="16.5" ry="2.1" fill="#1d2a55" opacity="0.12" />
      <path d="M11.5 25 14 10.5h20L36.5 25Z" fill={top} stroke={MUSIC_GOLD.dark} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15.2 23 17.2 13.5h13.6l2 9.5Z" fill="#bfe8ff" />
      <path d="M19 15.2 18 20" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M38.5 33.5h4v-7" fill="none" stroke={MUSIC_GOLD.dark} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="42.5" cy="25.6" r="2.5" fill="#fff" stroke={MUSIC_GOLD.dark} strokeWidth="1.2" />
      <circle cx="13.5" cy="42.6" r="2.5" fill={MUSIC_GOLD.dark} />
      <circle cx="34.5" cy="42.6" r="2.5" fill={MUSIC_GOLD.dark} />
      <rect x="9" y="24" width="30" height="18.4" rx="4.2" fill={top} />
      <path d="M9 34.5h30v3.7a4.2 4.2 0 0 1-4.2 4.2H13.2A4.2 4.2 0 0 1 9 38.2Z" fill={bottom} />
      <rect x="8.4" y="22.6" width="31.2" height="3" rx="1.5" fill={MUSIC_GOLD.light} />
      <rect x="8.4" y="29.4" width="31.2" height="3" rx="1.5" fill={MUSIC_GOLD.light} />
      <polygon
        points={starPoints(24, 37.6, 4.4, 2.2)}
        fill={MUSIC_GOLD.light}
        stroke={MUSIC_GOLD.dark}
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
    </>
  );
}

/** A world's music box singing: one thing of that world up on its left, and a note rising on its right. */
function Tunes({ world, motif }: { world: WorldId; motif: ReactNode }) {
  return (
    <>
      <MusicBox world={world} />
      {motif}
      <MusicNote x={40} y={14} size={0.75} fill="#5aa9ff" />
    </>
  );
}

function Heart({ x = 24, y = 25, size = 1 }: { x?: number; y?: number; size?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${size}) translate(-24 -25)`}
      d="M24 40C9.5 30 6.5 21.5 10 16c3.5-5.5 10.8-4.5 14 1 3.2-5.5 10.5-6.5 14-1 3.5 5.5 0.5 14-14 24Z"
      fill="#ff7fa5"
      stroke="#f0537f"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  );
}

export function StarSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <Star />
    </Sticker>
  );
}

const LITTLE_ART: Record<LittleKind, ReactNode> = {
  duckling: <Duckling />,
  chick: <Chick />,
  hatchling: <Hatchling />,
  hoglet: <Hoglet />,
  trike: <Trike />,
  calf: <Calf />,
  pup: <Pup />,
  mouseling: <Mouseling />,
  seafoal: <Seafoal />,
  cub: <Cub />,
  kit: <Kit />,
  beaverkit: <BeaverKit />,
  fawn: <Fawn />,
  puffling: <PufflingArt />,
  buglet: <Buglet />,
  joey: <Joey />,
  dragonet: <LittleDragon />,
  batling: <Batling />,
  glider: <LittleGlider />,
};

/** One of the little ones Milo helps to find: a duckling in the forest, a chick in the snow, a baby turtle on the beach, a hoglet in the meadow, a baby triceratops in the valley, an elephant calf on the savanna, a capybara pup in the jungle, a baby mouse on the moon, a baby seahorse on the reef, a red panda cub on the peaks, a fennec kit in the canyon. */
export function LittleSticker({ kind, className }: StickerProps & { kind: LittleKind }) {
  return <Sticker className={className}>{LITTLE_ART[kind]}</Sticker>;
}

const PUZZLE_ART: Record<PuzzleId, ReactNode> = {
  colors: <Berries />,
  shapes: <Shapes />,
  counting: <Counting />,
  sizes: <Fishes />,
  patterns: <Patterns />,
  adding: <Adding />,
  letters: <Letters />,
  sequence: <Sequence />,
  halves: <Halves />,
  shadows: <Shadows />,
  subtracting: <Subtracting />,
  mixing: <Mixing />,
  heights: <Heights />,
  fives: <Fives />,
  tracks: <Tracks />,
  solids: <Solids />,
  opposites: <Opposites />,
  weather: <Weather />,
  growing: <Growing />,
  clocks: <Clocks />,
  phases: <Phases />,
  arrows: <Arrows />,
  teens: <Teens />,
  lowercase: <Lowercase />,
  floating: <Floating />,
  twos: <Twos />,
  ordinals: <FishRace />,
  comparing: <More />,
  racing: <SledRace />,
  flying: <SkyFlight />,
  climbing: <AbcClimb />,
  herding: <LambPen />,
  laps: <KartRace />,
  gates: <SumGates />,
  jumps: <LongJump />,
  parcels: <ParcelPost />,
  parking: <ParkIt />,
  skittles: <KartSkittles />,
  digging: <DiggerDig />,
  stacking: <CraneStack />,
  bridging: <BridgeBuilder />,
  weighing: <Weighbridge />,
  rolling: <RampRoll />,
  piping: <PipeTunnels />,
  ...RAILWAY_GAME_ART,
  sailing: <RegattaArt />,
  charting: <CompassArt />,
  paying: <ShopArt />,
  sharing: <SharesArt />,
  mooring: <BerthArt />,
  tallying: <TallyArt />,
  skimming: <PondLaps />,
  planting: <SeedRows />,
  doubling: <DoubleDew />,
  mirroring: <MatchingWings />,
  slicing: <PetalCake />,
  drumming: <BeatAndRest />,
  hovering: <HoverHop />,
  coding: <RobotCards />,
  gearing: <ThreeGears />,
  wiring: <SparkLoop />,
  beaming: <MirrorBeam />,
  sifting: <TwoBoxes />,
  galloping: <CastleGallop />,
  reading: <RoyalOrders />,
  spelling: <MoatLetters />,
  rhyming: <RhymeBanners />,
  telling: <StoryTapestry />,
  shelving: <CastleLibrary />,
  marbling: <MarbleBall />,
  coasting: <CoasterHills />,
  putting: <GolfGreen />,
  tossing: <HoopPegs />,
  wheeling: <QuarterWheel />,
  tiling: <StageTiles />,
  zooming: <PlaneThroughRing />,
  drawing: <DrawnKite />,
  posting: <ParcelDrop />,
  spotting: <PhotoOfHeart />,
  landing: <TwoHeights />,
  balancing: <LevelHolds />,
};

/** The picture of a mini-game: what it is played with. */
export function PuzzleSticker({ id, className }: StickerProps & { id: PuzzleId }) {
  return <Sticker className={className}>{PUZZLE_ART[id]}</Sticker>;
}

const WORLD_ART: Record<WorldId, { tone: string; art: ReactNode }> = {
  forest: { tone: "#bfe6ff", art: <Rainbow /> },
  snow: { tone: "#cfe2ff", art: <Snowman /> },
  beach: { tone: "#ffe9b8", art: <Seashell /> },
  meadow: { tone: "#e6efb4", art: <Maple /> },
  valley: { tone: "#c4f0cf", art: <Dino /> },
  savanna: { tone: "#ffdcb0", art: <Savanna /> },
  jungle: { tone: "#aee8e0", art: <Jungle /> },
  // The moon's own colour is the night sky, so its picture reads as night next to the daytime worlds.
  moon: { tone: "#3f4499", art: <Stardust /> },
  // The reef's own colour is the deeper blue of the sea, so its picture reads as under water next to the sky-blue forest.
  reef: { tone: "#6ec3ec", art: <Reef /> },
  // The peaks' own colour is the pink of snow in the last of the sun, so its picture stands apart from the blue of the snowy hills.
  peaks: { tone: "#ffd3df", art: <Peaks /> },
  // The canyon's own colour is the lilac of a desert sky at dusk, so its red rock stands out and it is not taken for the savanna's orange.
  canyon: { tone: "#e4d6ff", art: <Canyon /> },
  town: { tone: "#fff38a", art: <Town /> },
  // The railway's own colour is the warm coral of its engine shed's brick, so the green engine and hill stand out against it.
  railway: { tone: "#ffbfa8", art: <Junction /> },
  // The harbour's own colour is the pale green of shallow water, so its picture is not taken for the reef's or the forest's.
  harbour: { tone: "#c8f2e6", art: <HarbourArt /> },
  // The garden's own colour is the green of a new leaf with the light through it, unlike any other world's.
  garden: { tone: "#c4e38f", art: <Garden /> },
  // The city's own colour is the pale stone of its streets, which copper and teal stand out against.
  city: { tone: "#e0d5c0", art: <City /> },
  // The castle's own colour is the gold of a long afternoon, so its honey stone and plum roofs are taken for no other world's.
  castle: { tone: "#ffcf70", art: <StorybookCastle /> },
  // The fair's own colour is the pink of the sky after sunset, stronger than the peaks' snow.
  funfair: { tone: "#ffb4f5", art: <Fairground /> },
  // The airfield's own colour is the blue of the sky high up, bluer than the snow and the forest and lighter than the reef.
  airfield: { tone: "#b8c0ff", art: <AirfieldView /> },
};

/** The colour that goes behind a world's picture. */
export function worldTone(world: WorldId): string {
  return WORLD_ART[world].tone;
}

/**
 * The picture that stands for a world: a rainbow for the forest, a snowman for the hills, a seashell for the bay, maple leaves for the meadow, a
 * dinosaur for the valley, an acacia tree at sunset for the savanna, a waterfall for the jungle, a little moon with a rocket on it for the moon, a
 * coral with a fish for the reef, snowy peaks with a kite for the peaks, red mesas and a cactus by the circuit for the canyon, a crane over a
 * half-built house for the town, an engine by its shed for the junction, a lighthouse and a boat for the harbour, a tulip with a dragonfly for the garden,
 * a great gear behind the roofs for the city, a castle with a flag on its keep for Storybook Castle, a big wheel and a striped tent under lanterns for the fair,
 * a yellow plane over the tower and the runway for the airfield.
 */
export function WorldSticker({ world, className }: StickerProps & { world: WorldId }) {
  return <Sticker className={className}>{WORLD_ART[world].art}</Sticker>;
}

const TREASURE_ART: Record<TreasureKind, ReactNode> = {
  gem: <Gem />,
};

/** One of the hidden treasures of a world with a treasure hunt. */
export function TreasureSticker({ kind, className }: StickerProps & { kind: TreasureKind }) {
  return <Sticker className={className}>{TREASURE_ART[kind]}</Sticker>;
}

const JOB_ART: Record<JobKind, ReactNode> = {
  water: <Flowers />,
  light: <IceLantern />,
  build: <Sandcastle />,
  plant: <PumpkinPatch />,
  dig: <Fossil />,
  fill: <Pool />,
  hang: <Birdhouse />,
  launch: <ToyRocket />,
  wake: <WokenClam />,
  fly: <Kite />,
  raise: <RaceFlag />,
  paint: <PaintPot />,
  polish: <ShinyBell />,
  mend: <NetArt />,
  prop: <ProppedSeedling />,
  wind: <WoundRobot />,
  open: <OpenShutters />,
  pump: <SoftAnimal />,
  spin: <BigPinwheel />,
};

/** What a helping job makes: flowers in bloom, a glowing lantern, a sandcastle, a pumpkin, a fossil, a pool of water, a birdhouse hung up, a toy rocket lifting off, a clam awake with its pearl, a kite up in the breeze, a race flag raised by the track. */
export function JobSticker({ kind, className }: StickerProps & { kind: JobKind }) {
  return <Sticker className={className}>{JOB_ART[kind]}</Sticker>;
}

/** One cut gem in a single colour. Every gem of the hunt has a colour of its own. */
export function GemMark({ color, className }: StickerProps & { color: string }) {
  return (
    <Sticker className={className}>
      <path d="M13 11h22l8.5 10L24 43.5 4.5 21Z" fill={color} stroke="#fff" strokeWidth="4.4" strokeLinejoin="round" />
      <path d="M13 11h22l8.5 10L24 43.5 4.5 21Z" fill={color} />
      <path d="M13 11 4.5 21h13ZM35 11l8.5 10h-13ZM17.5 21h13L24 43.5Z" fill="#fff" opacity="0.3" />
      <path d="M30.5 21h13L24 43.5Z" fill="#1d2a55" opacity="0.14" />
      <path d="M15.5 13.500h6l-2 4.500h-7.500Z" fill="#fff" opacity="0.65" />
    </Sticker>
  );
}

/** A world's music box, with notes rising out of it: for each tune copied there. */
export function MusicSticker({ world, className }: StickerProps & { world: WorldId }) {
  return (
    <Sticker className={className}>
      <Tunes world={world} motif={<MusicNote x={6.5} y={19} size={0.8} fill="#ff6b6b" />} />
    </Sticker>
  );
}

export function BalloonSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <Balloon />
    </Sticker>
  );
}

/** The balloon with Milo in its basket, waving over the edge. */
export function MiloAloftSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <Balloon />
      <MiloHimself x={24} y={36.2} size={0.62} />
      <path d="M18.5 39.5h11v4.3a2.2 2.2 0 0 1-2.2 2.2h-6.6a2.2 2.2 0 0 1-2.2-2.2Z" fill="#d9a066" />
      <path d="M18.5 41.3h11" fill="none" stroke="#b97f4a" strokeWidth="1.4" />
    </Sticker>
  );
}

/** Milo standing up out of an open book, for the storybook. */
export function StorybookSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <MiloHimself x={24} y={17.2} size={1.24} />
      <path d="M2.6 27.4c7.4-2.1 15-1.2 21.4 3 6.4-4.2 14-5.1 21.4-3v16.4c-7.4-1.9-15-1-21.4 2.6-6.4-3.6-14-4.5-21.4-2.6Z" fill="#ff8a5c" stroke="#d9623a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M5.4 28.4c6.6-1.4 13-.4 18.6 3.4v12c-5.8-3-12-3.8-18.6-2.6Z" fill="#fffaf0" />
      <path d="M42.6 28.4c-6.6-1.4-13-.4-18.6 3.4v12c5.8-3 12-3.8 18.6-2.6Z" fill="#fff1d6" />
      <path d="M9 32.6c3.8-.4 7.6.2 11 1.9M9 36.8c3.8-.4 7.6.2 11 1.9M28 34.5c3.4-1.7 7.2-2.3 11-1.9M28 38.7c3.4-1.7 7.2-2.3 11-1.9" fill="none" stroke="#c9b28f" strokeWidth="1.5" strokeLinecap="round" />
    </Sticker>
  );
}

/** The cloud Milo flies through in the last chapter, wide awake. */
export function CloudSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <CloudFace x={24} y={26} size={1.08} awake />
    </Sticker>
  );
}

/** The paper of the friends' sticker, wherever it has a place of its own. */
export const FRIENDS_TONE = "#fff0b8";

/** Friends on their cloud, for how many of them are at the party. */
export function FriendsSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <AllAboard />
    </Sticker>
  );
}

/** The photograph with everybody in it. */
export function PhotographSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <FamilyPhoto />
    </Sticker>
  );
}

/** The paper of the big field's sticker. */
export const FIELD_TONE = "#e8ddff";

/** Everybody running after Milo, for the big field. */
export function FollowMeSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <FollowMe />
    </Sticker>
  );
}

/** A picture out of flowers in the big field. */
export function FlowerPictureSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <FlowerButterfly />
    </Sticker>
  );
}

/** A snore, for what is still to be popped round a sleeping cloud. */
export function SnoreSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <Snore x={24} y={24} size={3.8} />
    </Sticker>
  );
}

export function HeartSticker({ className }: StickerProps) {
  return (
    <Sticker className={className}>
      <Heart />
    </Sticker>
  );
}

/** What each badge shows, and the colour of its sticker. */
const BADGE_ART: Record<BadgeId, { tone: string; art: ReactNode }> = {
  "first-star": { tone: "#bfe6ff", art: <Star /> },
  "star-collector": {
    tone: "#d9ccff",
    art: (
      <>
        <Star x={15} y={30} size={10.5} turn={-0.2} />
        <Star x={33} y={30} size={10.5} turn={0.2} />
        <Star x={24} y={17} size={12} />
      </>
    ),
  },
  "super-star": {
    tone: "#ffd0dc",
    art: (
      <>
        <Star y={26} size={17} />
        <Sparkle x={8} y={12} size={5} />
        <Sparkle x={40.5} y={15} size={4} />
        <Sparkle x={39} y={38.5} size={3.2} />
      </>
    ),
  },
  "duck-hero": {
    tone: "#bdeff0",
    art: (
      <>
        <Duckling />
        <Heart x={12} y={12.5} size={0.36} />
      </>
    ),
  },
  "color-wizard": { tone: "#ffe9a8", art: <Berries /> },
  "shape-master": { tone: "#d5f5c8", art: <Shapes /> },
  "forest-champion": { tone: "#bfe6ff", art: <Rainbow /> },
  "forest-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <BranchLeaf x={21.5} y={42} turn={-62} />
        <BranchLeaf x={26.5} y={42} turn={62} />
        <BranchLeaf x={24} y={43} />
        <SmallGem />
        <Sparkle x={8.5} y={9.5} size={4.2} />
      </>
    ),
  },
  "forest-tunes": { tone: "#d8f5c8", art: <Tunes world="forest" motif={<MusicNote x={6.5} y={19} size={0.8} fill="#ff6b6b" />} /> },
  "forest-flowers": {
    tone: "#ffd9e5",
    art: (
      <>
        <Flowers />
        <Sparkle x={41} y={21} size={3.4} />
      </>
    ),
  },
  "snow-star": {
    tone: "#9fcbff",
    art: (
      <>
        <Star y={27} size={15.5} />
        <Snowflake x={9.5} y={11} size={5.2} />
        <Snowflake x={39.5} y={13.5} size={4} />
        <Snowflake x={38.5} y={39} size={3.2} />
      </>
    ),
  },
  "chick-finder": {
    tone: "#ffd9e5",
    art: (
      <>
        <Chick />
        <Heart x={8} y={9.5} size={0.3} />
      </>
    ),
  },
  "counting-star": { tone: "#ffdcc0", art: <Counting /> },
  "size-sorter": { tone: "#c4efea", art: <Fishes /> },
  "snow-champion": { tone: "#cfe2ff", art: <Snowman /> },
  "snow-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#fff" />
        <SmallGem />
        <circle cx="8.5" cy="10" r="5.6" fill="#8fb8ff" />
        <Snowflake x={8.5} y={10} size={3.6} />
        <circle cx="40" cy="12.5" r="4.4" fill="#8fb8ff" />
        <Snowflake x={40} y={12.5} size={2.8} />
      </>
    ),
  },
  "snow-tunes": {
    tone: "#e4dcff",
    art: (
      <Tunes
        world="snow"
        motif={
          <>
            <circle cx="8" cy="11.5" r="5.2" fill="#8fb8ff" />
            <Snowflake x={8} y={11.5} size={3.4} />
          </>
        }
      />
    ),
  },
  "snow-lanterns": { tone: "#b9c8ff", art: <IceLantern /> },
  "beach-star": {
    tone: "#a5e4ea",
    art: (
      <>
        <Wave y={42.5} stroke="#fff" />
        <Star y={22.5} size={14.5} />
        <g fill="#fff" opacity="0.9">
          <circle cx="7.5" cy="12" r="2.6" />
          <circle cx="41" cy="9.5" r="2" />
          <circle cx="42.5" cy="18.5" r="1.3" />
        </g>
      </>
    ),
  },
  "turtle-friend": {
    tone: "#ddd3ff",
    art: (
      <>
        <Hatchling />
        <Heart x={12} y={12.5} size={0.36} />
      </>
    ),
  },
  "pattern-pro": { tone: "#bfeef5", art: <Patterns /> },
  "adding-ace": { tone: "#fff1b5", art: <Adding /> },
  "beach-champion": { tone: "#ffe9b8", art: <Seashell /> },
  "beach-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <Wave y={42} />
        <SmallGem />
        <Starfish x={39} y={35} size={5.6} turn={0.3} />
        <Sparkle x={8.5} y={9.5} size={4.2} />
      </>
    ),
  },
  "beach-tunes": { tone: "#bfeef5", art: <Tunes world="beach" motif={<Starfish x={8} y={11.5} size={4.6} turn={0.3} />} /> },
  "beach-castles": {
    tone: "#a5e4ea",
    art: (
      <>
        <Sandcastle />
        <Sparkle x={9} y={10} size={4} />
      </>
    ),
  },
  "meadow-star": {
    tone: "#cfe6a3",
    art: (
      <>
        <Star y={27} size={15.5} />
        <MapleLeaf x={9.5} y={11.5} size={11} turn={-25} fill="#f2603a" vein="#c9412a" />
        <MapleLeaf x={39.5} y={12.5} size={9} turn={20} fill="#ff922b" vein="#d9480f" />
        <MapleLeaf x={39} y={39.5} size={7.5} turn={40} fill="#f2603a" vein="#c9412a" />
      </>
    ),
  },
  "hoglet-helper": {
    tone: "#c8efd6",
    art: (
      <>
        <Hoglet />
        <Heart x={40} y={11.5} size={0.36} />
      </>
    ),
  },
  "letter-whiz": { tone: "#fde7a6", art: <Letters /> },
  "number-detective": { tone: "#cbe7ff", art: <Sequence /> },
  "meadow-champion": { tone: "#e6efb4", art: <Maple /> },
  "meadow-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <MapleLeaf x={14} y={38.5} size={13} turn={-35} fill="#f2603a" vein="#c9412a" />
        <MapleLeaf x={34} y={38.5} size={12} turn={30} fill="#ff922b" vein="#d9480f" />
        <SmallGem />
        <Sparkle x={8.5} y={9.5} size={4.2} />
      </>
    ),
  },
  "meadow-tunes": {
    tone: "#fff1b5",
    art: <Tunes world="meadow" motif={<MapleLeaf x={8} y={11.5} size={9.5} turn={-25} fill="#f2603a" vein="#c9412a" />} />,
  },
  "meadow-pumpkins": {
    tone: "#ffe2b8",
    art: (
      <>
        <PumpkinPatch />
        <Sparkle x={8.5} y={10} size={4} />
      </>
    ),
  },
  "valley-star": {
    tone: "#bfeecb",
    art: (
      <>
        <Star y={27} size={15.5} />
        <Footprint x={9.5} y={11.5} size={5.2} turn={-22} />
        <Footprint x={39.5} y={12.5} size={4.2} turn={18} />
        <Footprint x={39} y={40} size={3.4} turn={35} />
      </>
    ),
  },
  "dino-sitter": {
    tone: "#bfe9f2",
    art: (
      <>
        <Trike />
        <Heart x={41} y={8.5} size={0.3} />
      </>
    ),
  },
  "egg-expert": { tone: "#e4d9ff", art: <Halves /> },
  "shadow-spotter": { tone: "#fff1b5", art: <Shadows /> },
  "take-away-ace": { tone: "#cbe7ff", art: <Subtracting /> },
  "color-mixer": { tone: "#d8f5e0", art: <Mixing /> },
  "gem-hunter": {
    tone: "#d9ccff",
    art: (
      <>
        <Gem />
        <Sparkle x={7} y={9.5} size={4.2} />
        <Sparkle x={42} y={36.5} size={3.4} />
      </>
    ),
  },
  "valley-champion": { tone: "#c4f0cf", art: <Dino /> },
  "valley-tunes": { tone: "#c4f0cf", art: <Tunes world="valley" motif={<Footprint x={8} y={11.5} size={4.6} turn={-20} />} /> },
  "valley-fossils": { tone: "#ffe3c4", art: <Fossil /> },
  "savanna-star": {
    tone: "#ffe2a8",
    art: (
      <>
        <Star y={27} size={15.5} />
        <Sun x={9.5} y={11} size={3.2} />
        <Sun x={39.5} y={12.5} size={2.6} />
        <Sun x={39} y={40} size={2.1} />
      </>
    ),
  },
  "calf-carer": {
    tone: "#d7f0c4",
    art: (
      <>
        <Calf />
        <Heart x={41} y={8.5} size={0.3} />
      </>
    ),
  },
  "height-hero": { tone: "#d9efff", art: <Heights /> },
  "five-finder": { tone: "#ffe0e6", art: <Fives /> },
  "track-detective": { tone: "#e4dcff", art: <Tracks /> },
  "shape-hunter": { tone: "#d5f5c8", art: <Solids /> },
  "savanna-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#e5bf63" />
        <SmallGem />
        <Sun x={9} y={10.5} size={3} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "savanna-champion": { tone: "#ffdcb0", art: <Savanna /> },
  "savanna-pools": {
    tone: "#cdeee8",
    art: (
      <>
        <Pool />
        <Sparkle x={41} y={8} size={3.6} fill="#ffd43b" />
      </>
    ),
  },
  "savanna-tunes": { tone: "#ffe2a8", art: <Tunes world="savanna" motif={<LittleDrum x={8} y={13} size={1.05} />} /> },
  "jungle-star": {
    tone: "#c6f2d6",
    art: (
      <>
        <Star y={27} size={15.5} />
        <JungleLeaf x={9} y={16} size={1.25} turn={-30} />
        <JungleLeaf x={39.5} y={15} size={1.05} turn={28} fill="#6cc256" />
        <JungleLeaf x={40} y={44} size={0.95} turn={40} fill="#3f9a52" />
      </>
    ),
  },
  "pup-pal": {
    tone: "#ffe3c4",
    art: (
      <>
        <Pup />
        <Heart x={41} y={8.5} size={0.3} />
      </>
    ),
  },
  "opposite-ace": { tone: "#e0e4ff", art: <Opposites /> },
  "weather-watcher": { tone: "#d6efff", art: <Weather /> },
  "growing-guide": { tone: "#e2f7c8", art: <Growing /> },
  "time-teller": { tone: "#ece3ff", art: <Clocks /> },
  "jungle-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#63b24a" />
        <SmallGem />
        <JungleLeaf x={9.5} y={15} size={1.1} turn={-25} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "jungle-champion": { tone: "#aee8e0", art: <Jungle /> },
  "jungle-birdhouses": {
    tone: "#d4f0ff",
    art: (
      <>
        <Birdhouse />
        <Sparkle x={41.5} y={6.5} size={3.4} fill="#ffd43b" />
      </>
    ),
  },
  "jungle-tunes": { tone: "#c6f2d6", art: <Tunes world="jungle" motif={<LittleLog x={8} y={13} size={1.05} />} /> },
  "moon-star": {
    tone: "#b4b9f7",
    art: (
      <>
        <Star y={27} size={15.5} />
        <Crescent x={9.5} y={11.5} size={5} turn={-20} />
        <Crescent x={39.5} y={12.5} size={4} turn={15} />
        <Crescent x={39} y={40} size={3.2} turn={-10} />
      </>
    ),
  },
  "mouse-minder": {
    tone: "#ffe9b8",
    art: (
      <>
        <Mouseling />
        <Heart x={24} y={7} size={0.26} />
      </>
    ),
  },
  "moon-watcher": { tone: "#fff0c2", art: <Phases /> },
  "way-finder": { tone: "#d4f4e2", art: <Arrows /> },
  "twenty-counter": { tone: "#ffe3ee", art: <Teens /> },
  "letter-matcher": { tone: "#d6efff", art: <Lowercase /> },
  "moon-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#f1effa" />
        <ellipse cx="13.6" cy="42" rx="2.6" ry="0.9" fill="#c9c5e8" />
        <ellipse cx="34" cy="42.4" rx="3" ry="1" fill="#c9c5e8" />
        <SmallGem />
        <Crescent x={9.5} y={11} size={4.6} turn={-20} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "moon-champion": { tone: "#3f4499", art: <Stardust /> },
  "moon-rockets": { tone: "#cfe0ff", art: <ToyRocket /> },
  "moon-tunes": { tone: "#d9d6ff", art: <Tunes world="moon" motif={<LittleCrystal x={8} y={13} size={1.05} />} /> },
  "reef-star": {
    tone: "#a8e2f7",
    art: (
      <>
        <Star y={27} size={15.5} />
        <g fill="#ffffff" fillOpacity="0.35" stroke="#fff" strokeWidth="1.2">
          <circle cx="9.5" cy="12" r="3.4" />
          <circle cx="40" cy="11" r="2.6" />
          <circle cx="39.6" cy="40" r="2" />
        </g>
      </>
    ),
  },
  "seahorse-sitter": {
    tone: "#ffe9b8",
    art: (
      <>
        <Seafoal />
        <Heart x={9.6} y={10} size={0.24} />
      </>
    ),
  },
  "float-finder": { tone: "#d6f0ff", art: <Floating /> },
  "pair-counter": { tone: "#ead9ff", art: <Twos /> },
  "race-judge": { tone: "#ffe0ea", art: <FishRace /> },
  "more-spotter": { tone: "#d9f7ef", art: <More /> },
  "reef-gems": {
    tone: "#bfe6ff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#ffe08a" />
        <path d="M10.4 41q-2.2-3 0-6t0-6" fill="none" stroke="#3fbf7f" strokeWidth="2.2" strokeLinecap="round" />
        <SmallGem />
        <g fill="#ffffff" fillOpacity="0.35" stroke="#fff" strokeWidth="1.1">
          <circle cx="40.4" cy="12.4" r="2.6" />
          <circle cx="36.6" cy="6.4" r="1.6" />
        </g>
      </>
    ),
  },
  "reef-champion": { tone: "#6ec3ec", art: <Reef /> },
  "reef-clams": { tone: "#e6dcff", art: <WokenClam /> },
  "reef-tunes": { tone: "#c4ecff", art: <Tunes world="reef" motif={<Scallop x={8.4} y={12.6} size={0.5} turn={-12} />} /> },
  "peaks-star": {
    tone: "#c6e4ff",
    art: (
      <>
        <Star y={27} size={15.5} />
        <LittlePeak x={9.5} y={4.6} size={10} />
        <LittlePeak x={39.5} y={7.4} size={8} />
        <LittlePeak x={39} y={36} size={6.6} />
      </>
    ),
  },
  "cub-keeper": {
    tone: "#dff2c8",
    art: (
      <>
        <rect x="3.4" y="7" width="4" height="40" rx="2" fill="#9ad35c" />
        <path d="M3.4 17.4h4M3.4 29.4h4" fill="none" stroke="#5f9a3a" strokeWidth="1.2" />
        <path d="M7.2 16.8Q12.4 15 13.6 10.2Q8.6 11 7.2 16.8ZM3.6 28.8Q-.2 26.6-.2 22.4Q3.4 24.4 3.6 28.8Z" fill="#58b84e" />
        <Cub />
        <Heart x={40.4} y={8.4} size={0.26} />
      </>
    ),
  },
  "sled-racer": { tone: "#d9ecff", art: <SledRace /> },
  "sky-flyer": { tone: "#bfe0ff", art: <SkyFlight /> },
  "abc-climber": { tone: "#fff0c2", art: <AbcClimb /> },
  "lamb-helper": { tone: "#d3ebff", art: <LambPen /> },
  "peaks-gems": {
    tone: "#e6dcff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#8ccf63" />
        <ellipse cx="13.6" cy="42" rx="2.4" ry="0.9" fill="#6cbb58" />
        <SmallGem />
        <LittlePeak x={9} y={5.4} size={9.4} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "peaks-champion": { tone: "#ffd3df", art: <Peaks /> },
  "peaks-kites": { tone: "#d6f0ff", art: <Kite /> },
  "peaks-tunes": { tone: "#ffe3d6", art: <Tunes world="peaks" motif={<LittleCowbell x={8} y={13} size={1.05} />} /> },
  "canyon-star": {
    tone: "#ffe0c2",
    art: (
      <>
        <Star y={27} size={15.5} />
        <LittleCactus x={8.6} y={15.4} size={11} />
        <LittleCactus x={40} y={14} size={9} />
        <LittleCactus x={39.6} y={44} size={7.4} />
      </>
    ),
  },
  "kit-finder": {
    tone: "#e4d6ff",
    art: (
      <>
        <Kit />
        <Heart x={40.4} y={8.4} size={0.26} />
      </>
    ),
  },
  "cup-racer": { tone: "#ffe0e4", art: <KartRace /> },
  "sum-driver": { tone: "#e6dcff", art: <SumGates /> },
  "long-jumper": { tone: "#d6f0ff", art: <LongJump /> },
  "special-delivery": { tone: "#fff0c2", art: <ParcelPost /> },
  "neat-parker": { tone: "#d4f4e2", art: <ParkIt /> },
  "skittle-striker": { tone: "#ffe3d6", art: <KartSkittles /> },
  "canyon-gems": {
    tone: "#d9ecff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#e9a468" />
        <ellipse cx="13.6" cy="42" rx="2.4" ry="0.9" fill="#c8603d" />
        <SmallGem />
        <LittleCactus x={9.4} y={16} size={11} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "canyon-champion": { tone: "#e4d6ff", art: <Canyon /> },
  "canyon-flags": { tone: "#d6f0ff", art: <RaceFlag /> },
  "canyon-tunes": { tone: "#ffe9b8", art: <Tunes world="canyon" motif={<LittleBarrel x={8} y={14} />} /> },
  "town-star": {
    tone: "#d9ecff",
    art: (
      <>
        <Star y={27} size={15.5} />
        <LittleCone x={8.4} y={15.6} size={11} />
        <LittleCone x={40.2} y={13.6} size={9} />
        <LittleCone x={40} y={45} size={7.4} />
      </>
    ),
  },
  "lodge-helper": {
    tone: "#d8f0c8",
    art: (
      <>
        <BeaverKit />
        <Heart x={40.4} y={8.4} size={0.26} />
      </>
    ),
  },
  "garden-star": {
    tone: "#dff5c8",
    art: (
      <>
        <Star y={27} size={15.5} />
        <LittleFlower x={9} y={9.5} size={6.4} />
        <LittleFlower x={40} y={11} size={5.2} fill="#b99cff" />
        <LittleFlower x={39.5} y={39.5} size={4.6} />
      </>
    ),
  },
  "buglet-friend": {
    tone: "#dff2c8",
    art: (
      <>
        <Buglet />
        <Heart x={40.4} y={8.4} size={0.26} />
      </>
    ),
  },
  "digger-driver": { tone: "#d6f0ff", art: <DiggerDig /> },
  "crane-captain": { tone: "#e6dcff", art: <CraneStack /> },
  "bridge-builder": { tone: "#fff0c2", art: <BridgeBuilder /> },
  "just-the-same": { tone: "#cdeff5", art: <Weighbridge /> },
  "barrel-roller": { tone: "#ffe0ea", art: <RampRoll /> },
  "pipe-fitter": { tone: "#d4f4e2", art: <PipeTunnels /> },
  "town-gems": {
    tone: "#ffe3d6",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#cdc8bf" />
        <ellipse cx="13.6" cy="42" rx="2.4" ry="0.9" fill="#a8a297" />
        <SmallGem />
        <LittleCone x={9.4} y={16} size={11} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "railway-star": {
    tone: "#d4f4e2",
    art: (
      <>
        <Star y={22} size={15.5} />
        <path d="M8 40.5v3.4M16 40.5v3.4M24 40.5v3.4M32 40.5v3.4M40 40.5v3.4" stroke="#6e4e38" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M4 41.2H44" stroke="#8d95a3" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  "fern-helper": {
    tone: "#dff2d0",
    art: (
      <>
        <Fawn />
        <Heart x={24} y={4.6} size={0.22} />
      </>
    ),
  },
  "engine-driver": { tone: "#d6f0ff", art: RAILWAY_GAME_ART.steaming },
  "train-builder": { tone: "#ffe9b8", art: RAILWAY_GAME_ART.coupling },
  "super-stopper": { tone: "#e6dcff", art: RAILWAY_GAME_ART.stopping },
  "truck-matcher": { tone: "#d4f4e2", art: RAILWAY_GAME_ART.shunting },
  "clock-setter": { tone: "#d9ecff", art: RAILWAY_GAME_ART.chiming },
  "route-planner": { tone: "#dff2d0", art: RAILWAY_GAME_ART.routing },
  "railway-gems": {
    tone: "#d9ccff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#8fc95c" />
        <SmallGem />
        <Sparkle x={8.5} y={12} size={4.2} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "harbour-star": {
    tone: "#c4ecf5",
    art: (
      <>
        <Star y={21.5} size={15} />
        <Anchor x={9.5} y={36} size={0.75} />
        <Anchor x={38.5} y={36} size={0.75} />
      </>
    ),
  },
  "burrow-helper": {
    tone: "#d9f2cf",
    art: (
      <>
        <PufflingArt />
        <Heart x={40.4} y={9.4} size={0.26} />
      </>
    ),
  },
  "regatta-sailor": { tone: "#ffe9b8", art: <RegattaArt /> },
  "chart-captain": { tone: "#d6e4ff", art: <CompassArt /> },
  "super-shopkeeper": { tone: "#ffe0e4", art: <ShopArt /> },
  "fair-sharer": { tone: "#fff0c2", art: <SharesArt /> },
  "master-measurer": { tone: "#e6dcff", art: <BerthArt /> },
  "tally-champion": { tone: "#d4f4e2", art: <TallyArt /> },
  "harbour-gems": {
    tone: "#cfe6ff",
    art: (
      <>
        <path d="M3.5 40q3.4-2.600 6.800 0t6.800 0 6.800 0 6.800 0 6.800 0 6.800 0" fill="none" stroke="#2f9fc4" strokeWidth="3" strokeLinecap="round" />
        <SmallGem />
        <GlassFloat x={8.6} y={13.6} size={0.75} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "pond-flyer": { tone: "#d0efff", art: <PondLaps /> },
  "row-planter": { tone: "#fff0c2", art: <SeedRows /> },
  "double-dazzler": { tone: "#e4dcff", art: <DoubleDew /> },
  "mirror-painter": { tone: "#ffe3d6", art: <MatchingWings /> },
  "cake-cutter": { tone: "#cfeef0", art: <PetalCake /> },
  "beat-keeper": { tone: "#ffe0ee", art: <BeatAndRest /> },
  "garden-gems": {
    tone: "#d9ecff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#6cc85f" />
        <SmallGem />
        <Toadstool x={9.4} y={17} size={12} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "town-champion": { tone: "#fff38a", art: <Town /> },
  "town-doors": { tone: "#ffe6cc", art: <PaintPot /> },
  "town-tunes": { tone: "#d6f0ff", art: <Tunes world="town" motif={<LittlePipe x={8} y={12} />} /> },
  "railway-champion": { tone: "#ffbfa8", art: <Junction /> },
  "railway-bells": { tone: "#ffe0ea", art: <ShinyBell /> },
  "railway-tunes": { tone: "#d6f0ff", art: <Tunes world="railway" motif={<LittleSleeper x={8} y={14} />} /> },
  "harbour-champion": { tone: "#c8f2e6", art: <HarbourArt /> },
  "harbour-nets": { tone: "#ffe3d6", art: <NetArt /> },
  "harbour-tunes": { tone: "#e4d6ff", art: <Tunes world="harbour" motif={<GlassFloat x={8.5} y={16.5} />} /> },
  "garden-champion": { tone: "#c4e38f", art: <Garden /> },
  "garden-seedlings": { tone: "#d6f0ff", art: <ProppedSeedling /> },
  "garden-tunes": { tone: "#f6d9f0", art: <Tunes world="garden" motif={<Toadstool x={8} y={18} size={13} />} /> },
  "city-star": {
    tone: "#cfeee8",
    art: (
      <>
        <Star y={26.5} size={15.5} />
        <LittleCog x={8.5} y={10} size={6} />
        <LittleCog x={40} y={11} size={5} face="#e39a5f" side="#a15d30" />
        <LittleCog x={40.5} y={39} size={4.4} />
      </>
    ),
  },
  "pocket-pal": {
    tone: "#dff3d6",
    art: (
      <>
        <Joey />
        <Heart x={41} y={27} size={0.24} />
      </>
    ),
  },
  "canal-hopper": { tone: "#fff0c2", art: <HoverHop /> },
  "robot-guide": { tone: "#d6ecff", art: <RobotCards /> },
  "gear-master": { tone: "#e6dcff", art: <ThreeGears /> },
  "lamp-lighter": { tone: "#ffe3d6", art: <SparkLoop /> },
  "beam-bouncer": { tone: "#dcf3cf", art: <MirrorBeam /> },
  "rule-finder": { tone: "#ffe0ea", art: <TwoBoxes /> },
  "city-gems": {
    tone: "#d9ecff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#d8c8a6" />
        <SmallGem />
        <LittleCog x={9} y={12} size={6.4} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "city-champion": { tone: "#e0d5c0", art: <City /> },
  "city-robots": { tone: "#d4f1ec", art: <WoundRobot /> },
  "city-tunes": { tone: "#ffe9c4", art: <Tunes world="city" motif={<LittleCog x={8} y={13} size={7} />} /> },
  "castle-star": {
    tone: "#e8dcff",
    art: (
      <>
        <Star y={29} size={15.5} />
        <LittleCrown x={24} y={9} size={9.5} />
      </>
    ),
  },
  "dragonet-friend": {
    tone: "#d3f2e4",
    art: (
      <>
        <LittleDragon />
        <Heart x={41} y={8.4} size={0.26} />
      </>
    ),
  },
  "pony-star": { tone: "#d6ecff", art: <CastleGallop /> },
  "royal-reader": { tone: "#ffdfe6", art: <RoyalOrders /> },
  "stone-speller": { tone: "#fff0c2", art: <MoatLetters /> },
  "rhyme-maker": { tone: "#d5f1ec", art: <RhymeBanners /> },
  "story-weaver": { tone: "#ffe6cc", art: <StoryTapestry /> },
  "book-keeper": { tone: "#e0e6ff", art: <CastleLibrary /> },
  "castle-gems": {
    tone: "#e3f3c4",
    art: (
      <>
        <LittleTowers />
        <SmallGem />
        <Sparkle x={24} y={5.5} size={3.8} />
      </>
    ),
  },
  "castle-champion": { tone: "#ffcf70", art: <StorybookCastle /> },
  "castle-windows": { tone: "#ffe9dc", art: <OpenShutters /> },
  "castle-tunes": { tone: "#d9ecff", art: <Tunes world="castle" motif={<LittleCushion x={8.6} y={14.5} size={9.5} />} /> },
  "funfair-star": {
    tone: "#e2dcff",
    art: (
      <>
        <Star y={28.5} size={15} />
        <path d="M1.5 4Q24 14 46.5 4" fill="none" stroke="#3d3a78" strokeWidth="1.3" strokeLinecap="round" />
        <PaperLantern x={8.5} y={6.6} size={0.72} />
        <PaperLantern x={39.5} y={6.6} size={0.72} fill="#5fd6d3" pale="#eafffb" />
      </>
    ),
  },
  "batling-friend": {
    tone: "#ffe9c9",
    art: (
      <>
        <Batling />
        <Heart x={41} y={9} size={0.26} />
      </>
    ),
  },
  "marble-roller": { tone: "#fff0b8", art: <MarbleBall /> },
  "coaster-builder": { tone: "#c9eeff", art: <CoasterHills /> },
  "lantern-golfer": { tone: "#e4dcff", art: <GolfGreen /> },
  "hoop-tosser": { tone: "#d5f3d2", art: <HoopPegs /> },
  "wheel-turner": { tone: "#ffe0d2", art: <QuarterWheel /> },
  "stage-tiler": { tone: "#cdf1f0", art: <StageTiles /> },
  "funfair-gems": {
    tone: "#d6e6ff",
    art: (
      <>
        <path d="M6 44.5Q12 36.5 24 37Q36 36.5 42 44.5Z" fill="#63b07f" />
        <SmallGem />
        <PaperLantern x={8.5} y={3.5} size={0.85} />
        <Sparkle x={40.5} y={12.5} size={3.8} />
      </>
    ),
  },
  "funfair-champion": { tone: "#ffb4f5", art: <Fairground /> },
  "funfair-animals": { tone: "#fff0c9", art: <SoftAnimal /> },
  "funfair-tunes": { tone: "#ffdbe8", art: <Tunes world="funfair" motif={<PaperLantern x={7.5} y={3} size={0.95} />} /> },
  "airfield-star": {
    tone: "#c9e6ff",
    art: (
      <>
        <StarWings />
        <Star y={25} size={14.5} />
      </>
    ),
  },
  "glider-friend": {
    tone: "#fff0c4",
    art: (
      <>
        <LittleGlider />
        <Heart x={42} y={7.5} size={0.26} />
      </>
    ),
  },
  "ring-racer": { tone: "#bfe9ff", art: <PlaneThroughRing /> },
  "sky-drawer": { tone: "#d3e2ff", art: <DrawnKite /> },
  "parcel-pilot": { tone: "#ffe6c9", art: <ParcelDrop /> },
  "photo-flyer": { tone: "#ffd9e6", art: <PhotoOfHeart /> },
  "tower-captain": { tone: "#d5f0d6", art: <TwoHeights /> },
  "level-loader": { tone: "#cfeef0", art: <LevelHolds /> },
  "airfield-gems": {
    tone: "#dcd9ff",
    art: (
      <>
        <SmallGem />
        <TwoClouds />
        <Sparkle x={40.5} y={11} size={3.8} />
      </>
    ),
  },
  "airfield-champion": { tone: "#b8c0ff", art: <AirfieldView /> },
  "airfield-pinwheels": { tone: "#c8f0df", art: <BigPinwheel /> },
  "airfield-tunes": { tone: "#ffe9d6", art: <Tunes world="airfield" motif={<SingingBlades x={8.5} y={11} size={0.85} />} /> },
  "cloud-waker": { tone: "#cdf0ff", art: <WakingCloud /> },
  "parade-leader": { tone: "#ffe3ee", art: <ParadeFromAbove /> },
  "everybodys-hero": { tone: FRIENDS_TONE, art: <AllAboard counted /> },
  "wonder-family": { tone: "#d9f5d3", art: <FamilyPhoto /> },
  "follow-me": { tone: FIELD_TONE, art: <FollowMe /> },
  "flower-painter": { tone: "#ffe0c4", art: <FlowerButterfly /> },
};

interface BadgeStickerProps {
  id: BadgeId;
  /** A sticker not yet earned shows its own shape in pale grey. */
  earned?: boolean;
  /** It has just been won, and flies into the sticker book as its card goes. */
  won?: boolean;
  className?: string;
}

/** A round sticker for the sticker book. */
export function BadgeSticker({ id, earned = true, won, className }: BadgeStickerProps) {
  const { tone, art } = BADGE_ART[id] ?? { tone: "", art: null };
  if (!art) {
    return (
      <span className={cx("badge badge--empty", className)} aria-hidden="true">
        ?
      </span>
    );
  }
  return (
    <span className={cx("badge", !earned && "badge--waiting", className)} data-won={won ? "" : undefined} style={earned ? { backgroundColor: tone } : undefined} aria-hidden="true">
      <Sticker>{art}</Sticker>
    </span>
  );
}
