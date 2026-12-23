import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";
import { FRIENDS } from "../../canvas/lib/palette";

/**
 * The faces of Cogwheel City's friends, and Kora's joey: in the colours of
 * the 3D models, on the same 48 by 48 page as every other picture, and
 * joined to the rest in Faces.tsx and Stickers.tsx.
 */

const EYE = "#3b2a33";
const { koala, lynx, crow, gorilla, gecko, lemur, platypus, joey } = FRIENDS;

/** Two bright eyes, as every friend has. */
function Eyes({ y, gap, size = 2.3 }: { y: number; gap: number; size?: number }) {
  return (
    <>
      {[24 - gap, 24 + gap].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={y} r={size} fill={EYE} />
          <circle cx={cx + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
        </g>
      ))}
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

const Smile = ({ y, stroke, wide = 3, deep = 2.8 }: { y: number; stroke: string; wide?: number; deep?: number }) => (
  <path d={`M${24 - wide} ${y}q${wide} ${deep} ${wide * 2} 0`} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
);

/** The same on either side: what is drawn is for the right, with the middle of the picture at nothing. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {[1, -1].map((side) => (
      <g key={side} transform={`translate(24 0) scale(${side} 1)`}>
        {children}
      </g>
    ))}
  </>
);

/** A great round ear with fluff along its rim, pale inside. */
const FluffyEar = ({ x, y, r, fur, inside }: { x: number; y: number; r: number; fur: string; inside: string }) => (
  <>
    {[-100, -62, -24, 14, 52].map((degrees) => (
      <circle key={degrees} cx={x + Math.round(Math.cos((degrees * Math.PI) / 180) * r * 8) / 10} cy={y + Math.round(Math.sin((degrees * Math.PI) / 180) * r * 8) / 10} r={r * 0.36} fill={fur} />
    ))}
    <circle cx={x} cy={y} r={r * 0.86} fill={fur} />
    <circle cx={x - r * 0.04} cy={y + r * 0.08} r={r * 0.56} fill={inside} />
  </>
);

/** Two gum leaves on a stalk, their foot at (x, y). */
const GumLeaves = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill={koala.leaf} stroke="#fff" strokeWidth="0.7">
    <path d="M0 0Q-5.5-4-3-11.5Q3.5-7 0 0Z" />
    <path d="M0 0Q3-7.5 10.5-8Q9 .5 0 0Z" />
  </g>
);

type CityFriend = "kora" | "jett" | "ada" | "gordon" | "greta" | "iris" | "pascal";

/** Greta's lamps along their cord: where each hangs, and its colour. */
const LAMPS = [
  [10.5, 39.5, gecko.lampA], [16.5, 42.5, gecko.lampB], [24, 43.8, gecko.lampC], [31.5, 42.5, gecko.lampD], [37.5, 39.5, gecko.lampE],
] as const;
/** The rings of Iris's tail, from its foot up to its tip. */
const RINGS = [[4.8, 40], [3.7, 34], [3.4, 28], [4, 22], [5.4, 16], [8, 10.8]] as const;

export const CITY_FACES: Record<Extract<NpcId, CityFriend>, { backdrop: string; art: ReactNode }> = {
  kora: {
    backdrop: "#ffe2cf",
    art: (
      <>
        <Both>
          <FluffyEar x={14.6} y={14.5} r={9} fur={koala.fur} inside={koala.earInside} />
        </Both>
        <path d="M9 48Q10.5 37.5 24 37.5T39 48Z" fill={koala.fur} />
        <path d="M14 48Q14.5 40 24 40T34 48Z" fill={koala.apron} />
        <path d="M18.5 45.5h11V48h-11Z" fill={koala.pouch} />
        <ellipse cx="24" cy="25.5" rx="15.8" ry="14.5" fill={koala.fur} />
        <ellipse cx="24" cy="35" rx="8.5" ry="4.6" fill={koala.bib} />
        <Eyes y={22.5} gap={8.6} />
        <Cheeks y={29.5} gap={10.8} fill={koala.cheek} />
        <ellipse cx="24" cy="26.5" rx="4.3" ry="6" fill={koala.nose} />
        <ellipse cx="22.6" cy="23.6" rx="1.2" ry="1.8" fill="#fff" opacity="0.45" />
        <Smile y={35} stroke={koala.mouth} />
        <GumLeaves x={35} y={16} />
      </>
    ),
  },
  jett: {
    backdrop: "#d6ecff",
    art: (
      <>
        {/* His scarf flies behind him. */}
        <path d="M14 40.5Q6 37 1 40.5Q4 42 2 46.5Q9 44 14 46Z" fill={lynx.scarf} />
        <Both>
          <path d="M4.5 13.5 13.5 3.5 15.5 20Z" fill={lynx.fur} stroke={lynx.fur} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M8.3 13.5 12.7 8 13.8 17Z" fill={lynx.earInside} />
          <path d="M11.3 6.2 14.8-.5 15.2 8Z" fill={lynx.tuft} stroke={lynx.tuft} strokeWidth="1.2" strokeLinejoin="round" />
          {/* The soft white ruff on either cheek. */}
          <path d="M11 22 20 26.5 16.5 29 19.5 34 14.5 34.5 15 40 8 38Z" fill={lynx.ruff} stroke={lynx.ruff} strokeWidth="1.6" strokeLinejoin="round" />
        </Both>
        <ellipse cx="24" cy="27" rx="14" ry="12.8" fill={lynx.fur} />
        <circle cx="13.4" cy="25" r="1.2" fill={lynx.spot} />
        <circle cx="34.6" cy="25" r="1.2" fill={lynx.spot} />
        <circle cx="14.6" cy="29" r="1" fill={lynx.spot} />
        <circle cx="33.4" cy="29" r="1" fill={lynx.spot} />
        <ellipse cx="24" cy="33.5" rx="7.5" ry="5" fill={lynx.ruff} />
        {/* The goggles, pushed up on his forehead. */}
        <path d="M10.5 19.5Q24 12 37.5 19.5" fill="none" stroke={lynx.strap} strokeWidth="3.4" />
        <Both>
          <circle cx="5.7" cy="15.8" r="5.2" fill={lynx.rim} />
          <circle cx="5.7" cy="15.8" r="3.6" fill={lynx.lens} />
          <path d="M3.9 15.5q.3-1.7 2-2" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
        </Both>
        <Eyes y={26.5} gap={6} />
        <path d="M21.5 30.5h5L24 33.2Z" fill={lynx.nose} stroke={lynx.nose} strokeWidth="1.2" strokeLinejoin="round" />
        <Cheeks y={31} gap={9.8} fill={lynx.cheek} r={2} />
        <Smile y={35} stroke={lynx.mouth} wide={2.8} deep={2.4} />
        <path d="M11.5 40Q24 45.5 36.5 40L36 45.5Q24 50 12 45.5Z" fill={lynx.scarf} />
      </>
    ),
  },
  ada: {
    backdrop: "#fff3c4",
    art: (
      <>
        <path d="M7 48Q8 36 24 36T41 48Z" fill={crow.shade} />
        {/* Three ruffled feathers on her crown. */}
        <path d="M19.5 13Q15.5 8 17 3.5Q22 6 22.5 12ZM22 12Q21 5.5 24.5 1.5Q28 6 26.5 12ZM25.5 12Q26.5 6.5 31.5 4.5Q32 9.5 28.5 13Z" fill={crow.sheen} />
        <circle cx="24" cy="25" r="15" fill={crow.body} />
        <Both>
          <circle cx="7" cy="22" r="5.3" fill={crow.eyeRing} />
          <circle cx="7" cy="22" r="2.9" fill={EYE} />
          <circle cx="8" cy="21" r="1" fill="#fff" />
        </Both>
        <Cheeks y={29.5} gap={11} fill={crow.cheek} r={2.2} />
        <path d="M17.8 27.5Q24 23.5 30.2 27.5Q29.5 34 24 38.5Q18.5 34 17.8 27.5Z" fill={crow.beak} />
        <path d="M18.6 30.5Q24 35 29.4 30.5" fill="none" stroke={crow.mouth} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M10.5 37.5Q24 46 37.5 37.5L36 42.5Q31 44.8 28 45L24 48.5 20 45Q17 44.8 12 42.5Z" fill={crow.kerchief} />
      </>
    ),
  },
  gordon: {
    backdrop: "#d9f4de",
    art: (
      <>
        <path d="M3 48Q4 35.5 24 35.5T45 48Z" fill={gorilla.fur} />
        <path d="M12 48Q12.5 39.5 24 39.5T36 48Z" fill={gorilla.apron} />
        <circle cx="24" cy="45.2" r="3" fill={gorilla.cog} stroke={gorilla.cog} strokeWidth="2" strokeDasharray="1.5 1.1" />
        <circle cx="24" cy="45.2" r="1.1" fill={gorilla.strap} />
        {/* The high crown, and his head. */}
        <ellipse cx="24" cy="12.5" rx="10.5" ry="9.5" fill={gorilla.fur} />
        <ellipse cx="24" cy="23.5" rx="16" ry="14.5" fill={gorilla.fur} />
        <Both>
          <ellipse cx="16" cy="24" rx="2.8" ry="4" fill={gorilla.skin} />
        </Both>
        <path d="M12 23.5Q12 16.5 18 16.5Q22 16.5 24 18.5Q26 16.5 30 16.5Q36 16.5 36 23.5Q36 27.5 33.5 29.5Q33.5 37.5 24 37.5T14.5 29.5Q12 27.5 12 23.5Z" fill={gorilla.skin} />
        <path d="M13.5 19Q18.5 14.8 23 18M34.5 19Q29.5 14.8 25 18" fill="none" stroke={gorilla.brow} strokeWidth="2.6" strokeLinecap="round" />
        <Eyes y={23} gap={6} />
        <Cheeks y={27.5} gap={9.3} fill={gorilla.cheek} r={2.2} />
        <ellipse cx="22" cy="28" rx="1.4" ry="1" fill={gorilla.nose} />
        <ellipse cx="26" cy="28" rx="1.4" ry="1" fill={gorilla.nose} />
        <Smile y={32} stroke={gorilla.mouth} wide={4.2} deep={3.2} />
      </>
    ),
  },
  greta: {
    backdrop: "#ffe6ee",
    art: (
      <>
        <path d="M9 48Q10 36 24 36T39 48Z" fill={gecko.skin} />
        <path d="M18 48Q18.5 39 24 39T30 48Z" fill={gecko.belly} />
        <Both>
          <circle cx="8.8" cy="14.5" r="8.3" fill={gecko.skin} />
        </Both>
        <ellipse cx="24" cy="26.5" rx="18" ry="12.5" fill={gecko.skin} />
        <Both>
          <circle cx="8.8" cy="14.5" r="6.3" fill={gecko.eyeRing} />
          <circle cx="8.8" cy="14.5" r="3.7" fill={EYE} />
          <circle cx="10.2" cy="13" r="1.3" fill="#fff" />
          <circle cx="14.8" cy="23.5" r="1.5" fill={gecko.spot} />
          <circle cx="12.3" cy="27" r="1" fill={gecko.spot} />
          <circle cx="1.3" cy="26" r="0.7" fill={gecko.nostril} />
        </Both>
        <circle cx="24" cy="18" r="1.7" fill={gecko.spot} />
        <Cheeks y={31} gap={12} fill={gecko.cheek} />
        <Smile y={29.5} stroke={gecko.mouth} wide={9} deep={7.5} />
        {/* The string of little lamps round her neck. */}
        <path d="M7 37.5Q24 45 41 37.5" fill="none" stroke={gecko.cord} strokeWidth="1.3" strokeLinecap="round" />
        {LAMPS.map(([x, y, fill]) => (
          <g key={x}>
            <circle cx={x} cy={y + 1} r="3.6" fill={fill} opacity="0.35" />
            <ellipse cx={x} cy={y + 1} rx="2" ry="2.5" fill={fill} />
          </g>
        ))}
      </>
    ),
  },
  iris: {
    backdrop: "#e4d9fb",
    art: (
      <>
        {/* Her long tail, ring by ring, held up high. */}
        <path d="M12 44Q3 42 3.4 30T12 6.5" fill="none" stroke={lemur.ringPale} strokeWidth="6.4" strokeLinecap="round" />
        {RINGS.map(([x, y], i) => (
          <path key={y} d={`M${x - 3.2} ${y + (i > 3 ? 1.6 : 0)}l6.4 ${i > 3 ? -2.4 : 0}`} stroke={lemur.ringDark} strokeWidth="3" />
        ))}
        <path d="M9 48Q10 37 25 37T41 48Z" fill={lemur.cape} />
        <path d="M19 48Q19.5 40.5 25 40.5T31 48Z" fill={lemur.face} />
        <g transform="translate(1 0)">
          <Both>
            <circle cx="12.5" cy="12.5" r="5" fill={lemur.fur} />
            <circle cx="12.5" cy="13" r="2.8" fill={lemur.face} />
          </Both>
          <ellipse cx="24" cy="24.5" rx="14.5" ry="14" fill={lemur.fur} />
          <path d="M11.5 25Q12 15.5 24 15.5T36.5 25Q36 38.5 24 38.5T11.5 25Z" fill={lemur.face} />
          <Both>
            <path d="M1.8 22Q2 16.8 7 16.8T12 23Q11 28.5 6.5 28Q1.8 27.5 1.8 22Z" fill={lemur.mask} />
            <circle cx="6.8" cy="22.5" r="3.7" fill={lemur.amber} />
            <circle cx="6.8" cy="22.5" r="2.2" fill={EYE} />
            <circle cx="7.6" cy="21.7" r="0.8" fill="#fff" />
          </Both>
          <ellipse cx="24" cy="30" rx="2.6" ry="1.9" fill={lemur.nose} />
          <Cheeks y={31} gap={8.8} fill={lemur.cheek} r={2.1} />
          <Smile y={33.5} stroke={lemur.mouth} wide={2.6} deep={2.4} />
        </g>
        {/* The round mirror in its brass ring. */}
        <circle cx="39.5" cy="40.5" r="5.6" fill={lemur.frame} />
        <circle cx="39.5" cy="40.5" r="4" fill={lemur.mirror} />
        <path d="M37.5 42.5l3.5-4" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
  pascal: {
    backdrop: "#d6f3ef",
    art: (
      <>
        <path d="M10 48Q11 37.5 24 37.5T38 48Z" fill={platypus.fur} />
        <path d="M17 48Q17.5 41 24 41T31 48Z" fill={platypus.belly} />
        <ellipse cx="24" cy="25.5" rx="15" ry="13.5" fill={platypus.fur} />
        {/* The cap in four colours, and its propeller. */}
        <path d="M12.5 18.5Q12.5 7.5 24 7.5V18.5Z" fill={platypus.capC} />
        <path d="M35.5 18.5Q35.5 7.5 24 7.5V18.5Z" fill={platypus.capA} />
        <path d="M18.5 18.5Q18.5 9 24 7.5V18.5Z" fill={platypus.capD} />
        <path d="M29.5 18.5Q29.5 9 24 7.5V18.5Z" fill={platypus.capB} />
        <path d="M11.5 18.7Q24 15.5 36.5 18.7" fill="none" stroke={platypus.capRim} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M24 7.5V4.5" stroke={platypus.capRim} strokeWidth="1.6" />
        <ellipse cx="17.8" cy="4" rx="6" ry="1.9" fill={platypus.propeller} transform="rotate(6 17.8 4)" />
        <ellipse cx="30.2" cy="4" rx="6" ry="1.9" fill={platypus.propeller} transform="rotate(6 30.2 4)" />
        <circle cx="24" cy="4" r="1.7" fill={platypus.capRim} />
        <Eyes y={23.5} gap={8} />
        <Cheeks y={27.5} gap={12} fill={platypus.cheek} r={2.2} />
        {/* The broad flat bill. */}
        <path d="M12 31.5Q12 27 24 27T36 31.5Q36 37.5 24 37.5T12 31.5Z" fill={platypus.bill} />
        <path d="M13 33Q24 38.5 35 33" fill="none" stroke={platypus.mouth} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="21.3" cy="30" r="0.9" fill={platypus.nostril} />
        <circle cx="26.7" cy="30" r="0.9" fill={platypus.nostril} />
        <path d="M24 42.5 16.5 39.5V46.5ZM24 42.5 31.5 39.5V46.5Z" fill={platypus.tie} stroke={platypus.tie} strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="24" cy="42.7" r="1.9" fill={platypus.capD} />
      </>
    ),
  },
};

/** A baby koala, sitting up: a big head, big ears, and the red neckerchief it is found by. */
export function Joey() {
  return (
    <>
      <ellipse cx="24" cy="45" rx="13" ry="1.9" fill="#1d2a55" opacity="0.12" />
      <path d="M13 41Q11.5 31 24 30.5T35 41Q34.5 44.5 24 44.5T13 41Z" fill={joey.fur} />
      <ellipse cx="24" cy="39" rx="6.5" ry="5.2" fill={joey.bib} />
      <Both>
        <ellipse cx="7.5" cy="43" rx="4.3" ry="2.6" fill={joey.shade} />
        <ellipse cx="10" cy="36" rx="2.3" ry="4" fill={joey.shade} transform="rotate(-24 10 36)" />
        <FluffyEar x={13} y={11.5} r={7.8} fur={joey.fur} inside={joey.earInside} />
      </Both>
      <ellipse cx="24" cy="20.5" rx="13.8" ry="12.6" fill={joey.fur} />
      <Eyes y={18.5} gap={7.3} />
      <Cheeks y={24.5} gap={9} fill={joey.cheek} r={2.1} />
      <ellipse cx="24" cy="21.8" rx="3.4" ry="4.6" fill={joey.nose} />
      <ellipse cx="23" cy="19.5" rx="0.9" ry="1.3" fill="#fff" opacity="0.45" />
      <Smile y={28.5} stroke={joey.nose} wide={2.4} deep={2.2} />
      <path d="M13.5 31Q24 36.5 34.5 31L33.5 34.5Q29 36.5 26.5 36.7L24 40.5 21.5 36.7Q19 36.5 14.5 34.5Z" fill={joey.scarf} />
    </>
  );
}
