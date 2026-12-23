import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";
import { FRIENDS } from "../../canvas/lib/palette";
import { COATS } from "../../canvas/worlds/castle/palette";

/**
 * Storybook Castle's pictures: the faces of its friends, and what stands for
 * its games, its job, its little ones and the castle itself. They are drawn
 * in the colours of the 3D models, on the same 48 by 48 page as every other
 * picture, and joined to the rest in Faces.tsx and Stickers.tsx.
 */

const EYE = "#3b2a33";
const { dragon, lion, tiger, swan, peacock, wolf, panda, dragonet } = FRIENDS;

/** Everything on the right is drawn once more on the left, as in a mirror. */
const BothSides = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="translate(48 0) scale(-1 1)">{children}</g>
  </>
);

/** Two bright eyes, as every friend has. */
function Eyes({ y, gap, size = 2.3, x = 24 }: { y: number; gap: number; size?: number; x?: number }) {
  return (
    <>
      {[x - gap, x + gap].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={y} r={size} fill={EYE} />
          <circle cx={cx + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
        </g>
      ))}
    </>
  );
}

const Cheeks = ({ y, gap, fill, r = 2.3 }: { y: number; gap: number; fill: string; r?: number }) => (
  <g fill={fill} opacity="0.85">
    <circle cx={24 - gap} cy={y} r={r} />
    <circle cx={24 + gap} cy={y} r={r} />
  </g>
);

const Smile = ({ y, stroke, wide = 3, deep = 2.8 }: { y: number; stroke: string; wide?: number; deep?: number }) => (
  <path d={`M${24 - wide} ${y}q${wide} ${deep} ${wide * 2} 0`} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
);

/** One feather of a peacock's fan, with its eye, standing straight up from (24, 40) and then turned. */
const Feather = ({ turn, far = 31 }: { turn: number; far?: number }) => (
  <g transform={`rotate(${turn} 24 40)`}>
    <path d={`M24 40V${40 - far}`} stroke={peacock.rib} strokeWidth="1" />
    <ellipse cx="24" cy={40 - far} rx="3.7" ry="4.6" fill={peacock.eyeGold} />
    <ellipse cx="24" cy={40.4 - far} rx="2.6" ry="3.3" fill={peacock.eyeBlue} />
    <circle cx="24" cy={41 - far} r="1.5" fill={peacock.eyeInk} />
  </g>
);

type CastleFriend = "esme" | "leo" | "tabitha" | "cordelia" | "percy" | "walter" | "pandora";

export const CASTLE_FACES: Record<Extract<NpcId, CastleFriend>, { backdrop: string; art: ReactNode }> = {
  esme: {
    backdrop: "#d9f2ec",
    art: (
      <>
        <BothSides>
          <path d="M33 30 47 17.5 45.6 27 48 33.5 42.5 36.5 40.5 42 34 40Z" fill={dragon.wingSkin} stroke={dragon.wing} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M32.6 15Q36.6 11 35.6 4.6" fill="none" stroke={dragon.horn} strokeWidth="4.2" strokeLinecap="round" />
        </BothSides>
        <path d="M21.6 12 24 4 26.4 12Z" fill={dragon.spine} />
        <path d="M10 48Q12 38 24 38Q36 38 38 48Z" fill={dragon.skin} />
        <path d="M12.6 41.4Q24 47 35.4 41.4" fill="none" stroke={dragon.ribbon} strokeWidth="3" strokeLinecap="round" />
        <circle cx="24" cy="46.4" r="2.7" fill="none" stroke={dragon.ring} strokeWidth="1.6" />
        <ellipse cx="24" cy="24.5" rx="15" ry="14.5" fill={dragon.skin} />
        <ellipse cx="24" cy="32" rx="12" ry="8.4" fill="#f796a8" />
        <circle cx="19.6" cy="29" r="1.6" fill={dragon.nostril} />
        <circle cx="28.4" cy="29" r="1.6" fill={dragon.nostril} />
        <Eyes y={21} gap={7} size={2.7} />
        <Cheeks y={27} gap={12} fill={dragon.cheek} />
        <Smile y={34} stroke={dragon.mouth} wide={3.6} deep={3.2} />
      </>
    ),
  },
  leo: {
    backdrop: "#dcefff",
    art: (
      <>
        <path d="M5.5 48Q7 37.5 24 37.5Q41 37.5 42.5 48Z" fill={lion.waistcoat} />
        <path d="M18 38H30L25.5 48H22.5Z" fill={lion.pale} />
        <path d="M18 38 22.5 48M30 38 25.5 48" stroke={lion.trim} strokeWidth="1.4" />
        {Array.from({ length: 14 }, (_, i) => (
          <ellipse key={i} cx="24" cy="6.8" rx="4.8" ry="6.2" fill={i % 2 ? lion.mane : lion.maneShade} transform={`rotate(${(360 / 14) * i} 24 21.5)`} />
        ))}
        <circle cx="24" cy="21.5" r="13.5" fill={lion.mane} />
        <BothSides>
          <circle cx="33" cy="11.4" r="4.2" fill={lion.fur} />
          <circle cx="32.8" cy="11.8" r="2.2" fill={lion.earInside} />
        </BothSides>
        <ellipse cx="24" cy="21.8" rx="11.6" ry="11.6" fill={lion.fur} />
        <ellipse cx="24" cy="27.4" rx="7.2" ry="4.8" fill={lion.pale} />
        <path d="M20.9 23.4h6.2Q26.4 26.8 24 27Q21.6 26.8 20.9 23.4Z" fill={lion.nose} />
        <Eyes y={19.8} gap={5.3} />
        <Cheeks y={24.8} gap={9} fill={lion.cheek} r={2} />
        <Smile y={28.5} stroke={lion.mouth} wide={2.6} />
        {/* The rosette on his waistcoat. */}
        <path d="M34.4 43 33 48M36.6 43 38 48" stroke={lion.rosette} strokeWidth="2" />
        <circle cx="35.5" cy="41.6" r="3.3" fill={lion.rosette} />
        <circle cx="35.5" cy="41.6" r="1.6" fill={lion.rosetteMid} />
      </>
    ),
  },
  tabitha: {
    backdrop: "#e4f3c6",
    art: (
      <>
        <path d="M9 48Q11 38.5 24 38.5Q37 38.5 39 48Z" fill={tiger.fur} />
        <path d="M33 39.4 38 42 27 48H18Z" fill={tiger.sash} stroke={tiger.sashEdge} strokeWidth="1.1" />
        <BothSides>
          <circle cx="35.4" cy="14.6" r="5" fill={tiger.fur} />
          <circle cx="35.2" cy="15" r="2.6" fill={tiger.earInside} />
        </BothSides>
        <ellipse cx="24" cy="26" rx="16" ry="14.4" fill={tiger.fur} />
        <BothSides>
          <path d="M39.6 20.6 34.8 22.4M40.2 25.8 35.4 26M39 31 34.6 29.6" stroke={tiger.stripe} strokeWidth="1.9" strokeLinecap="round" />
          <ellipse cx="30" cy="18.6" rx="2.9" ry="1.7" fill={tiger.pale} />
        </BothSides>
        <path d="M24 14.6v4.6M20.6 15.6l.8 3M27.4 15.6l-.8 3" stroke={tiger.stripe} strokeWidth="1.9" strokeLinecap="round" />
        <ellipse cx="24" cy="33" rx="8.8" ry="5.6" fill={tiger.pale} />
        <ellipse cx="24" cy="29.4" rx="2.8" ry="1.9" fill={tiger.nose} />
        <Eyes y={24.2} gap={6.6} size={2.5} />
        <Cheeks y={29.8} gap={11.2} fill={tiger.cheek} r={2.1} />
        <Smile y={33.2} stroke={tiger.mouth} wide={2.6} />
        {/* A cap with a long feather, for reading the orders in. */}
        <path d="M32 11Q37.6 7 40.4 1" fill="none" stroke={tiger.feather} strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="25.6" cy="11.4" rx="11.6" ry="4.6" fill={tiger.cap} transform="rotate(7 25.6 11.4)" />
        <path d="M15.6 13.4Q25 17 36 15.2" fill="none" stroke={tiger.capBand} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  cordelia: {
    backdrop: "#c9e4ff",
    art: (
      <>
        <path d="M6 48Q8 41 17.6 40.6H30.4Q40 41 42 48Z" fill={swan.body} />
        <path d="M18.2 44Q16.4 32 18.6 24H29.4Q31.6 32 29.8 44Z" fill={swan.body} />
        <path d="M17.2 39.4Q24 42.6 30.8 39.4L30.6 42.8Q24 45.8 17.4 42.8Z" fill={swan.ribbon} />
        <path d="M24 42.6 19.6 47.8 24 46.4 28.4 47.8Z" fill={swan.ribbon} />
        <ellipse cx="24" cy="18.4" rx="12.6" ry="12" fill={swan.body} />
        <path d="M19.8 21.6Q24 18.4 28.2 21.6L27.4 28.6Q24 32.4 20.6 28.6Z" fill={swan.beak} />
        <path d="M21 28Q24 30 27 28L26.4 29.8Q24 32 21.6 29.8Z" fill={swan.beakTip} />
        <ellipse cx="24" cy="18.8" rx="3" ry="2.2" fill={swan.knob} />
        <Eyes y={17} gap={6.6} size={2.3} />
        <Cheeks y={22} gap={8.4} fill={swan.cheek} r={2.2} />
        {/* A water lily. */}
        {Array.from({ length: 7 }, (_, i) => (
          <ellipse key={i} cx="11.6" cy="3" rx="1.7" ry="3.2" fill={swan.lily} transform={`rotate(${(360 / 7) * i} 11.6 6.8)`} />
        ))}
        <circle cx="11.6" cy="6.8" r="1.9" fill={swan.lilyHeart} />
      </>
    ),
  },
  percy: {
    backdrop: "#fff0c9",
    art: (
      <>
        <path d="M24 42 1 41Q0 22 9 11.6Q15.6 3.6 24 3.4Q32.4 3.6 39 11.6Q48 22 47 41Z" fill={peacock.fan} />
        <path d="M24 42 10 41Q9.6 28 14.6 21.6Q18.6 17 24 17T33.4 21.6Q38.4 28 38 41Z" fill={peacock.fanShade} />
        {[-72, -48, -24, 0, 24, 48, 72].map((turn) => (
          <Feather key={turn} turn={turn} far={turn === 0 ? 32 : 30} />
        ))}
        <path d="M13.6 48Q14.6 36.6 24 36.4Q33.4 36.6 34.4 48Z" fill={peacock.body} />
        <path d="M19.4 40Q18.6 30 20 26H28Q29.4 30 28.6 40Z" fill={peacock.body} />
        <path d="M24 15.6 19.6 8.6M24 15.6V7M24 15.6 28.4 8.6" stroke={peacock.crest} strokeWidth="1.2" />
        <g fill={peacock.crestTip}>
          <circle cx="19.4" cy="8.2" r="1.6" />
          <circle cx="24" cy="6.6" r="1.6" />
          <circle cx="28.6" cy="8.2" r="1.6" />
        </g>
        {/* His quill, for writing verses with. */}
        <path d="M33 23.6Q36.8 17 36 9.4Q31.6 15 31.2 23Z" fill={peacock.quill} stroke={peacock.nib} strokeWidth="0.8" />
        <circle cx="24" cy="23.4" r="9.2" fill={peacock.body} />
        <BothSides>
          <path d="M26.2 18.8Q28.6 16.8 31 18.8" fill="none" stroke={peacock.face} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M26.4 25.8Q28.8 27.6 31.4 25.8" fill="none" stroke={peacock.face} strokeWidth="1.9" strokeLinecap="round" />
        </BothSides>
        <Eyes y={22} gap={4.6} size={2} />
        <path d="M21.9 24.4h4.2L24 28.6Z" fill={peacock.beak} stroke={peacock.beak} strokeWidth="1" strokeLinejoin="round" />
        <Cheeks y={28.2} gap={6} fill={peacock.cheek} r={1.6} />
        <path d="M24 38.4 16.4 34.8V42ZM24 38.4 31.6 34.8V42Z" fill={peacock.bow} stroke={peacock.bow} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M23 39 20.4 46.6M25 39 27.6 46.6" stroke={peacock.bow} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="38.4" r="2" fill={peacock.bow} />
      </>
    ),
  },
  walter: {
    backdrop: "#ffe3d3",
    art: (
      <>
        <path d="M8 48Q10 39.6 24 39.6Q38 39.6 40 48Z" fill={wolf.fur} />
        <BothSides>
          <path d="M27.8 13.6 36.6 2.8 38.6 18.8Z" fill={wolf.fur} stroke={wolf.fur} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M31.6 12.8 35.8 7.2 36.8 15.8Z" fill={wolf.earInside} />
          {/* The soft fur of his cheeks. */}
          <path d="M37 21 43.6 24.4 39.6 26.2 43 31 37.6 31 38.6 36.2 31.6 34.4Z" fill={wolf.pale} />
        </BothSides>
        <ellipse cx="24" cy="24" rx="15" ry="14" fill={wolf.fur} />
        <path d="M24 26.6Q31 25.6 33.4 30.6Q32 37.6 24 38Q16 37.6 14.6 30.6Q17 25.6 24 26.6Z" fill={wolf.pale} />
        <BothSides>
          <path d="M27.4 17.4Q30 15.2 32.8 17" fill="none" stroke={wolf.pale} strokeWidth="2.2" strokeLinecap="round" />
        </BothSides>
        <Eyes y={21.4} gap={6} size={2.4} />
        {/* Half-moon glasses, for reading stories. */}
        <path d="M13.6 26.4h8.6a4.3 4 0 0 1-8.6 0ZM25.8 26.4h8.6a4.3 4 0 0 1-8.6 0Z" fill="#fff" fillOpacity="0.45" stroke={wolf.rims} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M22.2 26.6Q24 25.4 25.8 26.6" fill="none" stroke={wolf.rims} strokeWidth="1.3" />
        <ellipse cx="24" cy="30.4" rx="3.2" ry="2.4" fill={wolf.nose} />
        <Smile y={33.6} stroke={wolf.smile} wide={2.8} deep={2.4} />
        <Cheeks y={32} gap={10.6} fill={wolf.cheek} r={2} />
        <path d="M10 38.6Q24 44.6 38 38.6L38.4 43.6Q24 49.4 9.6 43.6Z" fill={wolf.scarf} />
        <path d="M27 42.6 34.4 41 36.4 48H28.4Z" fill={wolf.scarf} />
        <path d="M27.8 45.2 35.4 43.6" stroke={wolf.scarfBand} strokeWidth="1.5" />
        <path d="M27 42.6 28.4 48M34.4 41 36.4 48" stroke="#a8432f" strokeWidth="0.9" />
      </>
    ),
  },
  pandora: {
    backdrop: "#ffe0ec",
    art: (
      <>
        <path d="M8 48Q10 38.6 24 38.6Q38 38.6 40 48Z" fill={panda.black} />
        <path d="M15.6 48V43.4H32.4V48ZM16.8 44 14.6 39.4M31.2 44 33.4 39.4" fill={panda.apron} stroke={panda.apron} strokeWidth="2.2" strokeLinecap="round" />
        <BothSides>
          <circle cx="36" cy="11.6" r="5.6" fill={panda.black} />
        </BothSides>
        {/* The pencil behind her ear. */}
        <path d="M38.4 20.6 43.6 9.6" stroke={panda.pencil} strokeWidth="2.6" strokeLinecap="butt" />
        <path d="M42.4 9 44.8 10.2 44.8 6.6Z" fill={panda.lead} />
        <ellipse cx="24" cy="25" rx="17" ry="15" fill={panda.white} stroke={panda.shade} strokeWidth="0.8" />
        <BothSides>
          <ellipse cx="31.4" cy="23.4" rx="4.6" ry="5.8" fill={panda.black} transform="rotate(-24 31.4 23.4)" />
          <circle cx="30.8" cy="23" r="2.9" fill={panda.eyeRim} />
        </BothSides>
        <Eyes y={23} gap={6.8} size={2.2} />
        <ellipse cx="24" cy="29.2" rx="2.9" ry="2" fill={panda.nose} />
        <Smile y={32} stroke={panda.mouth} wide={2.8} />
        <Cheeks y={30.8} gap={11.6} fill={panda.cheek} />
      </>
    ),
  },
};

/** A baby dragon: round and coral, with little wings and a big smile. */
export function LittleDragon() {
  return (
    <>
      <ellipse cx="24" cy="45" rx="12" ry="1.8" fill="#1d2a55" opacity="0.12" />
      <BothSides>
        <path d="M31 27 45.6 19 43.6 26 46 30.6 41 32.2 39.4 36.6 32 34Z" fill={dragonet.wing} stroke={dragonet.leaf} strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M31 9.6Q34 7.6 33.4 3.8" fill="none" stroke={dragonet.horn} strokeWidth="3.8" strokeLinecap="round" />
        <ellipse cx="29.6" cy="43.2" rx="4.2" ry="2.3" fill={dragonet.shade} />
      </BothSides>
      <path d="M22 8.6 24 3 26 8.6Z" fill={dragonet.spine} />
      <ellipse cx="24" cy="35" rx="9.8" ry="8.8" fill={dragonet.skin} />
      <ellipse cx="24" cy="36.6" rx="6.2" ry="6.6" fill={dragonet.belly} />
      <ellipse cx="24" cy="18.6" rx="13" ry="12" fill={dragonet.skin} />
      <ellipse cx="24" cy="24.2" rx="9.6" ry="6.2" fill="#ffa593" />
      <circle cx="20.8" cy="22" r="1.2" fill={dragonet.nostril} />
      <circle cx="27.2" cy="22" r="1.2" fill={dragonet.nostril} />
      <Eyes y={16} gap={6} size={2.5} />
      <Cheeks y={20.6} gap={10.2} fill={dragonet.cheek} r={1.9} />
      <Smile y={25.6} stroke={dragonet.mouth} />
    </>
  );
}

const GOLD = "#ffc93c";
const GOLD_EDGE = "#d99a1c";
const PLUM = "#7a4490";
const PLUM_EDGE = "#5b2f70";
const HONEY = "#f0d3a0";
const HONEY_EDGE = "#cfa66a";
const INK = "#3b2f55";

/** Domino in the air over a striped pole. Castle Gallop. */
export function CastleGallop() {
  const { coat, shade, patch, tip, nose, hoof, cloth, trim } = COATS.domino;
  return (
    <>
      <path d="M0 42.5Q24 38 48 42.5V48H0Z" fill="#8fd06a" />
      <path d="M14.5 45V31.5M34.5 45V31.5" stroke={PLUM} strokeWidth="3" strokeLinecap="round" />
      <path d="M14.5 35H34.5" stroke="#fff" strokeWidth="3.2" />
      <path d="M17.5 35h4M25 35h4M32.4 35h1.6" stroke="#ff7f8f" strokeWidth="3.2" />
      <path d="M11.5 18Q4 14.5 2.2 21Q1.4 26 4.6 28.8Q6 23.5 12.5 22.4Z" fill={patch} />
      <path d="M4.6 28.8Q2 27 1.8 23.6Q4.6 24.6 6 25.4Z" fill={tip} stroke={shade} strokeWidth="0.5" />
      {/* Her legs on the far side, then on this one, each with its hoof. */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 22 8.4 27.4 3.6 32.6" stroke={shade} strokeWidth="3.4" />
        <path d="M28 19.6 36.6 19 40.2 23.6" stroke={shade} strokeWidth="3.4" />
        <path d="M15.5 23.4 11.2 30.2 6.8 35.4" stroke={coat} strokeWidth="4" />
        <path d="M27.5 22 34.8 23.6 36.4 28.8" stroke={coat} strokeWidth="4" />
        <path d="M4.2 32 3 33.2M39.7 23 40.6 24.2M7.4 34.7 6.2 36.1M36.2 28 36.7 29.6" stroke={hoof} strokeWidth="3.6" />
      </g>
      <ellipse cx="21" cy="19" rx="11.4" ry="6.6" fill={coat} stroke={shade} strokeWidth="0.8" transform="rotate(-10 21 19)" />
      <path d="M10.6 18.4Q12.6 14 17 14.4Q17.6 19.6 14.6 24Q10.6 23 10.6 18.4Z" fill={patch} />
      <path d="M24 16.5 29 6.5 37 9 32.4 20.6Q27.6 23.6 24 21Z" fill={coat} />
      <path d="M29.8 4.4Q33.6 1.6 37.4 4.4L45 11Q46.6 14.2 43.6 15.6Q40.6 16 38 13.4L32.6 12.6Z" fill={coat} stroke={shade} strokeWidth="0.7" />
      <path d="M43.2 9.6 45 11Q46.6 14.2 43.6 15.6Q42 15.8 40.8 15.2Q40.4 12 43.2 9.6Z" fill={nose} />
      <path d="M33.8 3Q37 3.6 38.8 7Q37.4 10.4 34.4 9.4Q32.8 6 33.8 3Z" fill={patch} />
      <path d="M32.6 2.6Q24.6 6.6 23 16.4Q26.8 16.4 28.2 12.6Q30 8.8 33.6 6Z" fill={patch} />
      <path d="M31.6 4 32 0.5 35 3.2Z" fill={coat} stroke={patch} strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="37" cy="7.2" r="1.5" fill={EYE} stroke={coat} strokeWidth="0.6" />
      <path d="M40.4 7.6 38.8 13.4M39.4 11 31.4 14.2" fill="none" stroke={cloth} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M17.6 11.8 25.4 10.4 26.8 17.6 18.8 19.2Z" fill={cloth} stroke={trim} strokeWidth="1.1" strokeLinejoin="round" />
    </>
  );
}

/** A letter rolled out, with a crown on it, three lines to read and a seal. Royal Orders. */
export function RoyalOrders() {
  return (
    <>
      <path d="M10 8.6h28v32H10Z" fill="#fdf0cf" stroke="#dcc48c" strokeWidth="1.2" />
      <rect x="6.6" y="4.6" width="34.8" height="6.4" rx="3.2" fill="#f6dfa8" stroke="#dcc48c" strokeWidth="1.2" />
      <rect x="6.6" y="38.2" width="34.8" height="6.4" rx="3.2" fill="#f6dfa8" stroke="#dcc48c" strokeWidth="1.2" />
      <path d="M17 21.6 15.6 13.4 20.6 16.8 24 11.8 27.4 16.8 32.4 13.4 31 21.6Z" fill={GOLD} stroke={GOLD_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="24" cy="18.6" r="1.5" fill="#d9485a" />
      <path d="M15 26h18M15 30.4h18M15 34.8h9" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <circle cx="32.6" cy="36.6" r="4.6" fill="#d9485a" />
      <path d="M32.6 34 33.4 35.8 35.3 36 33.9 37.3 34.3 39.2 32.6 38.2 30.9 39.2 31.3 37.3 29.9 36 31.8 35.8Z" fill="#ffb0a6" />
    </>
  );
}

/** Three stepping stones in the water, with c, a and t on them. Moat Letters. */
export function MoatLetters() {
  const stones = [
    { x: 9.6, y: 33, letter: "M11.9 28.6a3.3 3.5 0 1 0 0 5.4" },
    { x: 24, y: 24.6, letter: "M26.8 20.2V26.4M26.8 23.2a3 3.3 0 1 0 0 .2" },
    { x: 38.4, y: 16.2, letter: "M37.8 8.6V16.4q.2 1.9 2.4 1.5M35.2 11.8h5.4" },
  ];
  return (
    <>
      <path d="M0 7Q12 3.6 24 7T48 7V48H0Z" fill="#55b7e0" />
      <path d="M4 15q4-1.8 8 0M31 38q4-1.8 8 0M17 41.6q3.6-1.6 7.2 0M14 10.6q3-1.4 6 0" fill="none" stroke="#c9eefb" strokeWidth="1.5" strokeLinecap="round" />
      {stones.map(({ x, y, letter }) => (
        <g key={x}>
          <ellipse cx={x} cy={y + 2.6} rx="8.8" ry="6.4" fill="#b9a383" />
          <ellipse cx={x} cy={y} rx="8.8" ry="6.4" fill="#fff4dc" />
          <path d={letter} fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
    </>
  );
}

/** Two banners alike on a pole, with a cat on one and a hat on the other. Rhyme Banners. */
export function RhymeBanners() {
  return (
    <>
      <path d="M3 7.6H45" stroke="#a9764a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="3.6" cy="7.6" r="2.4" fill={GOLD} />
      <circle cx="44.4" cy="7.6" r="2.4" fill={GOLD} />
      {[6, 26].map((x) => (
        <g key={x}>
          <path d={`M${x} 7.6h16V42l-8-5.6-8 5.6Z`} fill="#fff8ea" stroke={PLUM} strokeWidth="2" strokeLinejoin="round" />
          <path d={`M${x} 7.6h16v4H${x}Z`} fill={PLUM} />
        </g>
      ))}
      {/* The cat … */}
      <path d="M9.2 21.6 8.8 15.6 13 18.6ZM18.8 21.6 19.2 15.6 15 18.6Z" fill="#f0a24a" stroke="#f0a24a" strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="14" cy="24" rx="5.8" ry="5.2" fill="#f0a24a" />
      <circle cx="11.9" cy="23.2" r="1" fill={EYE} />
      <circle cx="16.1" cy="23.2" r="1" fill={EYE} />
      <path d="M13 25.4h2l-1 1.2Z" fill="#c9556a" />
      <path d="M8.4 25.4l-1 .2M19.6 25.4l1 .2" stroke={EYE} strokeWidth="0.7" />
      {/* … and the hat. */}
      <path d="M29.6 25.6V18.8Q34 16.6 38.4 18.8V25.6Z" fill="#4f7fd0" />
      <path d="M29.6 23h8.8v2.6h-8.8Z" fill="#ffd25a" />
      <ellipse cx="34" cy="26.4" rx="7" ry="1.9" fill="#4f7fd0" />
    </>
  );
}

/** A cloth on a rod with three pictures in a row: a seed, a sprout and a flower. Story Tapestry. */
export function StoryTapestry() {
  return (
    <>
      <path d="M2.6 8.6H45.4" stroke={GOLD_EDGE} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M4.6 8.6H43.4V38H4.6Z" fill={PLUM} />
      <path d="M4.6 38h38.8" stroke={GOLD} strokeWidth="2" />
      <path d="M7 38v5M11.8 38v5M16.6 38v5M21.4 38v5M26.6 38v5M31.4 38v5M36.2 38v5M41 38v5" stroke={GOLD} strokeWidth="1.9" strokeLinecap="round" />
      {[6.6, 18.2, 29.8].map((x) => (
        <rect key={x} x={x} y="13.6" width="11.6" height="19" rx="2" fill="#fff8ea" stroke={GOLD} strokeWidth="1.2" />
      ))}
      <g fill="#8a5c3c">
        <path d="M7.3 27.6h10.2v3q0 1.3-1.3 1.3H8.6q-1.3 0-1.3-1.3Z" />
        <path d="M18.9 27.6h10.2v3q0 1.3-1.3 1.3h-7.6q-1.3 0-1.3-1.3Z" />
        <path d="M30.5 27.6h10.2v3q0 1.3-1.3 1.3h-7.6q-1.3 0-1.3-1.3Z" />
      </g>
      <ellipse cx="12.4" cy="24.6" rx="1.9" ry="2.7" fill="#d99a4a" transform="rotate(20 12.4 24.6)" />
      <path d="M24 28V22.6M24 25q-4.2.2-4.4-3.6 4.2 0 4.4 3.6q.2-3.8 4.4-3.6-.2 3.8-4.4 3.6Z" fill="#6cbf4a" stroke="#4f9f3c" strokeWidth="1.1" />
      <path d="M35.6 28V20" stroke="#4f9f3c" strokeWidth="1.5" />
      {Array.from({ length: 6 }, (_, i) => (
        <ellipse key={i} cx="35.6" cy="16.2" rx="1.5" ry="2.2" fill="#ff7fb0" transform={`rotate(${i * 60} 35.6 19)`} />
      ))}
      <circle cx="35.6" cy="19" r="1.5" fill={GOLD} />
    </>
  );
}

/** Books on a shelf with a, b and c on their backs, and one that goes in last. Castle Library. */
export function CastleLibrary() {
  return (
    <>
      <path d="M2.6 40.6H45.4" stroke="#a9693c" strokeWidth="5" strokeLinecap="round" />
      <path d="M2.6 39H45.4" stroke="#c98a55" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="4.6" y="13" width="10.8" height="25" rx="1.8" fill="#e2606a" />
      <rect x="16.4" y="9.6" width="10.8" height="28.4" rx="1.8" fill="#4f9fd8" />
      <g transform="translate(0.5 -3.5) rotate(11 36 38)">
        <rect x="31" y="11.6" width="10.8" height="25.6" rx="1.8" fill="#69a856" />
        <path d="M31 16h10.8M31 32.6h10.8" stroke={GOLD} strokeWidth="1.5" />
        <rect x="32.3" y="18.8" width="8.2" height="10.6" rx="1.2" fill="#fff8ea" />
        <path d="M38.7 22.2a2.7 2.8 0 1 0 0 4" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
      </g>
      <path d="M4.6 17.4h10.8M4.6 33.4h10.8M16.4 14h10.8M16.4 33.4h10.8" stroke={GOLD} strokeWidth="1.5" />
      <rect x="5.9" y="20" width="8.2" height="10.6" rx="1.2" fill="#fff8ea" />
      <rect x="17.7" y="18.4" width="8.2" height="12.2" rx="1.2" fill="#fff8ea" />
      <path d="M12.3 23V27.8M12.3 25.4a2.3 2.5 0 1 0 0 .2" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M19.5 20.4V28.4M19.5 26a2.3 2.5 0 1 0 0-.2" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
    </>
  );
}

/** A window with its shutters open, and a rainbow in it. */
export function OpenShutters() {
  return (
    <>
      <path d="M12.6 41V20Q12.6 7.6 24 7.6T35.4 20V41Z" fill="#bfe6ff" stroke={HONEY_EDGE} strokeWidth="3" />
      {[[10, "#ff7f8f"], [7.8, "#ffc93c"], [5.6, "#6cc85f"], [3.4, "#6f8fe8"]].map(([r, stroke]) => (
        <path key={stroke} d={`M${24 - Number(r)} 32a${r} ${Number(r) * 1.15} 0 0 1 ${Number(r) * 2} 0`} fill="none" stroke={String(stroke)} strokeWidth="2.3" />
      ))}
      <g fill="#fff">
        <circle cx="16.6" cy="33" r="2.6" />
        <circle cx="19.6" cy="34" r="2" />
        <circle cx="31.4" cy="33" r="2.6" />
        <circle cx="28.4" cy="34" r="2" />
      </g>
      <BothSides>
        <path d="M36 41V17.6Q37 12.6 40.6 10.6L46.6 14V44.6Z" fill={PLUM} stroke={PLUM_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M38.6 21.6 44.2 23.2M38.6 27.6 44.2 29.4M38.6 33.6 44.2 35.6" stroke="#a873bd" strokeWidth="1.6" strokeLinecap="round" />
      </BothSides>
      <path d="M9.6 42.6h28.8" stroke={HONEY} strokeWidth="4.2" strokeLinecap="round" />
    </>
  );
}

/** A tower with a pointed roof and a flag, its foot in the middle at (x, y). */
const Tower = ({ x, y, wide, high, roof, roofEdge }: { x: number; y: number; wide: number; high: number; roof: string; roofEdge: string }) => (
  <g>
    <rect x={x - wide / 2} y={y - high} width={wide} height={high} fill={HONEY} stroke={HONEY_EDGE} strokeWidth="1" />
    <path d={`M${x - wide / 2 - 2} ${y - high}L${x} ${y - high - wide * 1.25}L${x + wide / 2 + 2} ${y - high}Z`} fill={roof} stroke={roofEdge} strokeWidth="1" strokeLinejoin="round" />
    <path d={`M${x - 1.7} ${y - high + 8.2}v-2.6a1.7 1.8 0 0 1 3.4 0v2.6Z`} fill="#8a5c3c" />
  </g>
);

/** The castle on its hill, with the moat before it: Storybook Castle itself. */
export function StorybookCastle() {
  return (
    <>
      <path d="M0 37Q24 29.6 48 37V48H0Z" fill="#7cc75c" />
      <path d="M24 13.2V6.2" stroke={GOLD_EDGE} strokeWidth="1.2" />
      <path d="M24 5.2 31 7.6 24 10Z" fill={GOLD} stroke={GOLD_EDGE} strokeWidth="0.8" strokeLinejoin="round" />
      <Tower x={24} y={36} wide={10} high={14.6} roof="#5f9a52" roofEdge="#3f7a38" />
      <path d="M10.6 36V25.6h3v2.2h3v-2.2h3v2.2h8.8v-2.2h3v2.2h3v-2.2h3V36Z" fill={HONEY} stroke={HONEY_EDGE} strokeWidth="1" strokeLinejoin="round" />
      <Tower x={9} y={38} wide={9} high={17} roof={PLUM} roofEdge={PLUM_EDGE} />
      <Tower x={39} y={38} wide={9} high={17} roof={PLUM} roofEdge={PLUM_EDGE} />
      <path d="M19.6 37.6V33q0-4.4 4.4-4.4t4.4 4.4v4.6Z" fill="#8a5c3c" stroke={HONEY_EDGE} strokeWidth="1.2" />
      <path d="M24 28.8V37" stroke="#6b452c" strokeWidth="1" />
      <path d="M0 40.6Q24 35.6 48 40.6V45.6Q24 40.6 0 45.6Z" fill="#4fb4ec" />
      <path d="M19 37.4h10l2 7.2H17Z" fill="#e2bd80" stroke={HONEY_EDGE} strokeWidth="1" strokeLinejoin="round" />
    </>
  );
}

/** A velvet cushion with a tassel at each corner, its middle at (x, y). */
export function LittleCushion({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <path d="M-6-3.8Q0-6 6-3.8Q8 0 6 3.8Q0 6-6 3.8Q-8 0-6-3.8Z" fill="#d9508a" stroke="#a83468" strokeWidth="1" />
      <path d="M-3-1.6Q0-2.6 3-1.6" fill="none" stroke="#ff9cc2" strokeWidth="1.2" strokeLinecap="round" />
      <g fill={GOLD}>
        <circle cx="-6.4" cy="-4.2" r="1.5" />
        <circle cx="6.4" cy="-4.2" r="1.5" />
        <circle cx="-6.4" cy="4.2" r="1.5" />
        <circle cx="6.4" cy="4.2" r="1.5" />
      </g>
    </g>
  );
}

/** A gold crown on its own, for beside a star. */
export function LittleCrown({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <path d="M-7 5-8.6-4-3.6-.6 0-6 3.6-.6 8.6-4 7 5Z" fill={PLUM} stroke={PLUM_EDGE} strokeWidth="1" strokeLinejoin="round" />
      <g fill={GOLD}>
        <circle cx="-8.6" cy="-4.6" r="1.5" />
        <circle cx="0" cy="-6.8" r="1.7" />
        <circle cx="8.6" cy="-4.6" r="1.5" />
        <circle cx="0" cy="2" r="1.5" />
      </g>
    </g>
  );
}

/** Two small towers on a green hill, for behind a gem. */
export function LittleTowers() {
  return (
    <>
      <path d="M3 45Q12 36.5 24 37Q36 36.5 45 45Z" fill="#7cc75c" />
      <Tower x={9} y={41} wide={8.6} high={15} roof={PLUM} roofEdge={PLUM_EDGE} />
      <Tower x={39} y={41} wide={8.6} high={15} roof={PLUM} roofEdge={PLUM_EDGE} />
    </>
  );
}
