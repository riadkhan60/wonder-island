import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";
import { FRIENDS } from "../../canvas/lib/palette";

/**
 * Dewdrop Garden's pictures: the faces of its friends, and what stands for
 * its games, its job, its little ones and the garden itself. They are drawn
 * in the colours of the 3D models, on the same 48 by 48 page as every other
 * picture, and joined to the rest in Faces.tsx and Stickers.tsx.
 */

const EYE = "#3b2a33";
const { ladybird, dragonfly, ant, firefly, beetle, bee, grasshopper, buglet } = FRIENDS;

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

/** Two curled feelers with a bright tip each. */
function Feelers({ stem, tip, y = 13, spread = 7 }: { stem: string; tip: string; y?: number; spread?: number }) {
  return (
    <>
      <path d={`M20.5 ${y}q-1.5-6-${spread}-7.5M27.5 ${y}q1.5-6 ${spread}-7.5`} fill="none" stroke={stem} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={20.5 - spread} cy={y - 7.5} r="2.3" fill={tip} />
      <circle cx={27.5 + spread} cy={y - 7.5} r="2.3" fill={tip} />
    </>
  );
}

function Cheeks({ y, gap, fill, r = 2.4 }: { y: number; gap: number; fill: string; r?: number }) {
  return (
    <>
      <circle cx={24 - gap} cy={y} r={r} fill={fill} opacity="0.85" />
      <circle cx={24 + gap} cy={y} r={r} fill={fill} opacity="0.85" />
    </>
  );
}

const Smile = ({ y, stroke, wide = 3 }: { y: number; stroke: string; wide?: number }) => (
  <path d={`M${24 - wide} ${y}q${wide} 2.8 ${wide * 2} 0`} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
);

type GardenFriend = "lacey" | "darcy" | "anton" | "ember" | "bert" | "barnaby" | "griff";

export const GARDEN_FACES: Record<Extract<NpcId, GardenFriend>, { backdrop: string; art: ReactNode }> = {
  lacey: {
    backdrop: "#d6f3c4",
    art: (
      <>
        <path d="M4.5 44Q5 24 24 22Q43 24 43.5 44Z" fill={ladybird.shell} />
        <circle cx="10.5" cy="38" r="3.2" fill={ladybird.spot} />
        <circle cx="37.5" cy="38" r="3.2" fill={ladybird.spot} />
        <Feelers stem={ladybird.hood} tip={ladybird.feelerTip} />
        <circle cx="24" cy="26" r="15" fill={ladybird.hood} />
        <ellipse cx="24" cy="28" rx="11.8" ry="11" fill={ladybird.face} />
        <Eyes y={26.5} gap={5} />
        <Cheeks y={31.5} gap={8} fill={ladybird.cheek} />
        <Smile y={32} stroke={ladybird.mouth} />
      </>
    ),
  },
  darcy: {
    backdrop: "#ffe6f0",
    art: (
      <>
        <path d="M14 36Q2 26 3 38Q5 45 16 42ZM34 36Q46 26 45 38Q43 45 32 42Z" fill={dragonfly.wing} stroke="#a9d8ee" strokeWidth="1.2" />
        <Feelers stem={dragonfly.bodyShade} tip={dragonfly.feelerTip} />
        <ellipse cx="24" cy="28" rx="15" ry="14" fill={dragonfly.body} />
        <ellipse cx="24" cy="36" rx="8.5" ry="5" fill={dragonfly.belly} />
        {/* Goggles, for flying lessons. */}
        <path d="M9.5 23h29" stroke={dragonfly.bodyShade} strokeWidth="3" />
        <circle cx="17.3" cy="24.5" r="6.8" fill={dragonfly.goggle} />
        <circle cx="30.7" cy="24.5" r="6.8" fill={dragonfly.goggle} />
        <circle cx="17.3" cy="24.5" r="4.9" fill={dragonfly.lens} />
        <circle cx="30.7" cy="24.5" r="4.9" fill={dragonfly.lens} />
        <Eyes y={24.8} gap={6.5} size={2.5} />
        <Smile y={35} stroke={dragonfly.mouth} />
      </>
    ),
  },
  anton: {
    backdrop: "#dff2b8",
    art: (
      <>
        <path d="M12 48Q12 38 24 38Q36 38 36 48Z" fill={ant.dungarees} />
        <path d="M14 14Q9 9 7.5 5M34 14Q39 9 40.5 5" fill="none" stroke={ant.shade} strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="7.5" cy="5" r="2.3" fill={ant.feelerTip} />
        <circle cx="40.5" cy="5" r="2.3" fill={ant.feelerTip} />
        <ellipse cx="24" cy="28" rx="13.5" ry="12.8" fill={ant.body} />
        {/* His straw hat. */}
        <path d="M14.5 17Q15 7.5 24 7.5Q33 7.5 33.5 17Z" fill={ant.hat} />
        <path d="M15 14.5h18v3H15Z" fill={ant.dungarees} />
        <ellipse cx="24" cy="18" rx="18" ry="3" fill={ant.hat} />
        <Eyes y={26} gap={5.3} />
        <Cheeks y={31.5} gap={8.6} fill={ant.cheek} />
        <Smile y={32} stroke={ant.mouth} />
      </>
    ),
  },
  ember: {
    backdrop: "#fff2b8",
    art: (
      <>
        <circle cx="24" cy="27" r="20" fill={firefly.glow} opacity="0.5" />
        <Feelers stem={firefly.shade} tip={firefly.feelerTip} />
        <circle cx="24" cy="26" r="14" fill={firefly.body} />
        <ellipse cx="24" cy="30" rx="9.5" ry="8" fill={firefly.wing} />
        <Eyes y={25.5} gap={5.2} size={2.6} />
        <Cheeks y={31} gap={8.4} fill={firefly.cheek} />
        <Smile y={32} stroke={firefly.mouth} />
        <path d="M12.5 39q11.5 5.5 23 0l-.5 4.5q-11 4-22 0Z" fill={firefly.scarf} />
        <path d="M30 41.5l4.5 6h-6Z" fill={firefly.scarf} />
      </>
    ),
  },
  bert: {
    backdrop: "#ffe3c4",
    art: (
      <>
        <path d="M5.5 45Q6 27 24 25Q42 27 42.5 45Z" fill={beetle.shell} />
        <path d="M11 38Q12 32 17 30" fill="none" stroke={beetle.shine} strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="28" r="13.5" fill={beetle.face} />
        <path d="M13 15.5Q10 11.5 6.5 11.5M35 16Q38.5 13 41 13.5" fill="none" stroke={beetle.shellShade} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="6.5" cy="11.5" r="2.2" fill={beetle.feelerTip} />
        <circle cx="41" cy="13.5" r="2.2" fill={beetle.feelerTip} />
        {/* A painter's beret, down over one side. */}
        <ellipse cx="22" cy="14.5" rx="13.5" ry="6" fill={beetle.beret} transform="rotate(-9 22 14.5)" />
        <circle cx="20.5" cy="8.3" r="1.9" fill={beetle.beret} />
        <Eyes y={27.5} gap={5.2} />
        <Cheeks y={32.5} gap={8.6} fill={beetle.cheek} />
        <circle cx="33.5" cy="29" r="2" fill={beetle.paintA} />
        <Smile y={33} stroke={beetle.mouth} />
      </>
    ),
  },
  barnaby: {
    backdrop: "#dcedff",
    art: (
      <>
        <path d="M11 34Q-1 28 4 40Q8 46 15 42ZM37 34Q49 28 44 40Q40 46 33 42Z" fill={bee.wing} stroke="#b9d7ee" strokeWidth="1.2" />
        <path d="M13.5 16Q10 13 8 9M34.5 16Q38 13 40 9" fill="none" stroke={bee.feelerTip} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="8" cy="9" r="2.2" fill={bee.feelerTip} />
        <circle cx="40" cy="9" r="2.2" fill={bee.feelerTip} />
        <circle cx="24" cy="29" r="14.5" fill={bee.fluff} />
        <path d="M11.5 36.5q12.5 5 25 0l-2.5 4q-10 3.5-20 0Z" fill={bee.stripe} />
        {/* His baker's hat. */}
        <path d="M15.5 17Q9.5 15 12.5 9.5Q15.5 6.5 18.5 8Q20.5 3.5 25 4Q29 4.5 29.5 8Q34.5 6.5 36 10.5Q37 15.5 32.5 17Z" fill={bee.hat} stroke={bee.hatBand} strokeWidth="1.2" />
        <rect x="15" y="15.5" width="18" height="3.8" rx="1.6" fill={bee.hatBand} />
        <Eyes y={27} gap={5.5} />
        <Cheeks y={31.8} gap={9} fill={bee.cheek} />
        <Smile y={32} stroke={bee.mouth} />
      </>
    ),
  },
  griff: {
    backdrop: "#ffe0ee",
    art: (
      <>
        <path d="M18 14Q14 4 5 5M30 14Q34 4 43 5" fill="none" stroke={grasshopper.shade} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="5" cy="5" r="2.2" fill={grasshopper.feelerTip} />
        <circle cx="43" cy="5" r="2.2" fill={grasshopper.feelerTip} />
        <path d="M12.5 23Q12 12 24 12Q36 12 35.5 23Q35 42 24 42.5Q13 42 12.5 23Z" fill={grasshopper.body} />
        <ellipse cx="24" cy="35.5" rx="7.5" ry="5.5" fill={grasshopper.belly} />
        {/* His headband, for drumming. */}
        <path d="M13 18.5Q24 13.5 35 18.5V22.5Q24 17.5 13 22.5Z" fill={grasshopper.band} />
        <Eyes y={26.5} gap={6} size={2.6} />
        <Cheeks y={31.5} gap={8.6} fill={grasshopper.cheek} />
        <path d="M20.5 34.5h7q-.7 4-3.5 4t-3.5-4Z" fill={grasshopper.mouth} />
      </>
    ),
  },
};

/** A baby ladybird: round, red and spotted, with a big face. */
export function Buglet() {
  return (
    <>
      <ellipse cx="24" cy="44" rx="13" ry="1.8" fill="#1d2a55" opacity="0.12" />
      <path d="M17.5 42.5v2.5M24 43v2.5M30.5 42.5v2.5" stroke={buglet.hood} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M8 34Q8 20 24 19.5Q40 20 40 34Q40 43 24 43Q8 43 8 34Z" fill={buglet.shell} />
      <path d="M8 34Q8 43 24 43T40 34Q36 39.5 24 39.5T8 34Z" fill={buglet.shellShade} />
      <circle cx="12.8" cy="32" r="2.8" fill={buglet.spot} />
      <circle cx="35.2" cy="32" r="2.8" fill={buglet.spot} />
      <Feelers stem={buglet.hood} tip={buglet.feelerTip} y={11} spread={5.5} />
      <circle cx="24" cy="22" r="12.5" fill={buglet.hood} />
      <ellipse cx="24" cy="24" rx="9.8" ry="8.8" fill={buglet.face} />
      <Eyes y={23} gap={4.2} size={2.2} />
      <Cheeks y={27} gap={6.6} fill={buglet.cheek} r={1.8} />
      <Smile y={27.4} stroke="#a34a4a" wide={2.2} />
    </>
  );
}

const Petals = ({ x, y, r, fill, heart = "#ffd43b", count = 6 }: { x: number; y: number; r: number; fill: string; heart?: string; count?: number }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <ellipse key={i} cx={x} cy={y - r * 0.62} rx={r * 0.36} ry={r * 0.52} fill={fill} transform={`rotate(${(360 / count) * i} ${x} ${y})`} />
    ))}
    <circle cx={x} cy={y} r={r * 0.34} fill={heart} />
  </>
);

/** A drop of dew, blue with a bright spot. */
const Dew = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#4fb4ec" />
    <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.32} fill="#fff" />
  </>
);

/** Shimmer the dragonfly seen from above, flying to the right and up, her nose at (x, y). */
function LittleShimmer({ x, y, size = 1, turn = -20 }: { x: number; y: number; size?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(1 ${side})`} fill="#e6f6ff" stroke="#8cc7e6" strokeWidth="0.9">
          <ellipse cx="-10" cy="8.5" rx="3" ry="8.5" transform="rotate(16 -10 1)" />
          <ellipse cx="-13.5" cy="7.5" rx="2.6" ry="7.5" transform="rotate(38 -13.5 1)" />
        </g>
      ))}
      <path d="M-12 0h-14" stroke="#c768e8" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M-17 -1.6v3.2M-21.5 -1.6v3.2" stroke="#ffe27a" strokeWidth="1.3" />
      <ellipse cx="-9" cy="0" rx="6" ry="3.5" fill="#c768e8" />
      <circle cx="-2" cy="0" r="3.4" fill="#c768e8" />
      <circle cx="-0.8" cy="-1.9" r="1.3" fill={EYE} />
      <circle cx="-0.8" cy="1.9" r="1.3" fill={EYE} />
    </g>
  );
}

/** A dragonfly coming out of a ring of reed over the pond. Pond Laps. */
export function PondLaps() {
  return (
    <>
      <path d="M2.5 38Q24 32 45.5 38V44Q24 48 2.5 44Z" fill="#4fb8dc" />
      <path d="M8 41.5q4-1.6 8 0M31 42.5q4-1.6 8 0" fill="none" stroke="#c9f0fb" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="22" cy="21" rx="13.5" ry="16.5" fill="none" stroke="#e0a800" strokeWidth="5.6" />
      <ellipse cx="22" cy="21" rx="13.5" ry="16.5" fill="none" stroke="#ffd23f" strokeWidth="3.6" />
      <LittleShimmer x={41} y={14.5} size={1.15} />
      <path d="M22 37.5l-5-2.5v5ZM22 37.5l5-2.5v5Z" fill="#ff86b3" />
    </>
  );
}

/** Three rows of four sprouts in dug earth. Seed Rows. */
export function SeedRows() {
  return (
    <>
      <rect x="4" y="7" width="40" height="37" rx="5" fill="#8a5c3c" />
      {[16, 27.5, 39].map((y) => (
        <g key={y}>
          <path d={`M8.5 ${y}h31`} stroke="#6b452c" strokeWidth="4.6" strokeLinecap="round" />
          {[10.5, 19.5, 28.5, 37.5].map((x) => (
            <g key={x}>
              <path d={`M${x} ${y}v-5.5`} stroke="#4fae4a" strokeWidth="1.7" strokeLinecap="round" />
              <path d={`M${x} ${y - 4.5}q-3.6.2-4-3.5q3.8-.3 4 3.5q.2-3.8 4-3.5q-.4 3.7-4 3.5Z`} fill="#9be065" />
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

/** Two leaves with three drops on each. Double Dew. */
export function DoubleDew() {
  return (
    <>
      <path d="M24 44Q23 34 24 26" stroke="#3f9a52" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M23.5 33Q3 38 3.5 14Q21 13 23.5 33Z" fill="#5fbf62" />
      <path d="M24.5 33Q45 38 44.5 14Q27 13 24.5 33Z" fill="#5fbf62" />
      <path d="M23 32Q14 27 7 18M25 32Q34 27 41 18" stroke="#a6e08e" strokeWidth="1.2" fill="none" />
      {[[9, 18.5], [17, 22], [10.5, 27.5]].map(([x, y]) => (
        <g key={x}>
          <Dew x={x} y={y} r={3.5} />
          <Dew x={48 - x} y={y} r={3.5} />
        </g>
      ))}
    </>
  );
}

/** A butterfly with the same squares on either wing. Matching Wings. */
export function MatchingWings() {
  return (
    <>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(24 0) scale(${side} 1)`}>
          <rect x="2.5" y="8.5" width="19" height="29" rx="4" fill="#b9add0" />
          {["#ffd23f", "#ffffff", "#ee5a7c", "#ffd23f", "#2f62c9", "#ee5a7c"].map((fill, i) => (
            <rect key={i} x={4 + (i % 2) * 8.3} y={10.5 + Math.floor(i / 2) * 8.7} width="7.6" height="8" rx="1.2" fill={fill} />
          ))}
        </g>
      ))}
      <rect x="21.8" y="9" width="4.4" height="31" rx="2.2" fill="#5b4a78" />
      <circle cx="24" cy="8.5" r="3.4" fill="#5b4a78" />
      <path d="M22.5 6Q21 2.5 18 2.5M25.5 6Q27 2.5 30 2.5" fill="none" stroke="#5b4a78" strokeWidth="1.5" strokeLinecap="round" />
    </>
  );
}

/** A round pink cake cut in two halves, a flower on each. Petal Cake. */
export function PetalCake() {
  return (
    <>
      <ellipse cx="24" cy="37" rx="21.5" ry="7" fill="#fff8ee" stroke="#ff9fbd" strokeWidth="1.6" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${24 + side * 2} 0) scale(${side} 1)`}>
          <path d="M0 14v10.5v14Q17 37 17 28.5V20Z" fill="#f3c778" />
          <path d="M0 27.5v3.4Q16 30 17 23.5V20.5Q15 27 0 27.5Z" fill="#fffaf0" />
          <path d="M0 10Q17 11 17 19Q17 26.5 0 27.5Z" fill="#ff9ec4" />
        </g>
      ))}
      <Petals x={14.5} y={18.5} r={4.4} fill="#fff" />
      <Petals x={33.5} y={18.5} r={4.4} fill="#fff" />
    </>
  );
}

/** A leaf drum, and over it a row of beats with a rest between. Beat and Rest. */
export function BeatAndRest() {
  return (
    <>
      <path d="M8 27Q8.5 43 24 43.5T40 27Z" fill="#a9693c" />
      <path d="M12 33l5 9M20 34.5l2 9M36 33l-5 9M28 34.5l-2 9" stroke="#f1f5ff" strokeWidth="1.3" />
      <ellipse cx="24" cy="26.5" rx="17" ry="5.6" fill="#b9e27a" stroke="#f1f5ff" strokeWidth="1.6" />
      <ellipse cx="24" cy="26.5" rx="8" ry="2.4" fill="none" stroke="#8cc450" strokeWidth="1.4" />
      <Petals x={8.5} y={11} r={6.2} fill="#ff8a3c" />
      <Petals x={39.5} y={11} r={6.2} fill="#ff8a3c" />
      <circle cx="24" cy="11" r="3.4" fill="none" stroke="#8b93b8" strokeWidth="2" />
    </>
  );
}

/** A seedling standing up straight against its twig, with a flower on top. */
export function ProppedSeedling() {
  return (
    <>
      <ellipse cx="24" cy="42.5" rx="13" ry="3.6" fill="#8a5c3c" />
      <path d="M29.5 43V13" stroke="#a9764a" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M22.5 42Q21 30 23.5 17" fill="none" stroke="#4fae4a" strokeWidth="3" strokeLinecap="round" />
      <path d="M21.8 31Q12 32 9.5 23.5Q19 22 21.8 31ZM22.5 37Q32 38 36 30.5Q26.5 28 22.5 37Z" fill="#7fd04f" />
      <path d="M21.5 24.5q5 2.6 9.5-.5" fill="none" stroke="#f1f5ff" strokeWidth="1.9" strokeLinecap="round" />
      <Petals x={23.5} y={12.5} r={9.5} fill="#ff8fc0" />
    </>
  );
}

/** A tulip with a drop of dew on its leaf, and a dragonfly over it: the garden itself. */
export function Garden() {
  return (
    <>
      <path d="M0 40Q24 33 48 40V48H0Z" fill="#6cc85f" />
      <path d="M17 44Q16.5 34 17 24" stroke="#3f9a52" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M17 41Q3 40 4 26Q15.5 28 17 41ZM17.5 42Q30 43 33 31.5Q20.5 30.5 17.5 42Z" fill="#58b84e" />
      <path d="M8.5 11.5Q12 14 13 11Q15 6.5 17 6.5T21 11Q22 14 25.5 11.5Q28 26 17 26.5Q6 26 8.5 11.5Z" fill="#ff7fb0" />
      <path d="M13 11Q15 6.5 17 6.5T21 11Q22 20 17 26.5Q12 20 13 11Z" fill="#ff9ec4" />
      <Dew x={27} y={34.5} r={3.4} />
      <LittleShimmer x={45} y={9.5} size={0.95} />
    </>
  );
}

/** A toadstool with white spots, small, its foot at (x, y). */
export function Toadstool({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <path d="M-2 0Q-1.4-3-1.6-5h3.2Q1.4-3 2 0Z" fill="#fff4e0" />
      <path d="M-5.5-4.6Q-5-10.5 0-10.5T5.5-4.6Q0-3.2-5.5-4.6Z" fill="#ec5a5a" />
      <circle cx="-2.3" cy="-6.8" r="1" fill="#fff" />
      <circle cx="1.8" cy="-7.8" r="1.2" fill="#fff" />
    </g>
  );
}

/** A little flower on its own, for beside a star or a gem. */
export function LittleFlower({ x, y, size, fill = "#ff8fc0" }: { x: number; y: number; size: number; fill?: string }) {
  return <Petals x={x} y={y} r={size} fill={fill} />;
}
