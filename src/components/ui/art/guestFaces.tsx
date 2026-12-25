/**
 * The portraits of those who live on an island and have no game of their own
 * there: whoever Milo has raced or ridden, and Lola's lambs. They come to the
 * big party in the last chapter like everybody else, and are in the same
 * colours as their models. `Faces.tsx` puts them with everyone else's.
 */
import type { ReactNode } from "react";
import type { RivalId } from "@/game/logic/pondLaps";
import type { MarmotId } from "@/game/logic/sledRace";
import { COATS, type Coat } from "../../canvas/worlds/castle/palette";
import { JACKRABBIT, KARTS, MEERKAT, TORTOISE } from "../../canvas/worlds/canyon/palette";
import { DRAGONFLY, FLYERS } from "../../canvas/worlds/garden/palette";
import { LAMB, LAMB_BELLS, MARMOT, RACERS, SLED_TRIM } from "../../canvas/worlds/peaks/palette";
import { FREDDIE } from "./railwayArt";

const EYE = "#3b2a33";

/** Two bright eyes, as everybody has. */
function Eyes({ y, gap, size = 2.6, children }: { y: number; gap: number; size?: number; children?: (x: number) => ReactNode }) {
  return (
    <>
      {[24 - gap, 24 + gap].map((x) => (
        <g key={x}>
          {children?.(x)}
          <circle cx={x} cy={y} r={size} fill={EYE} />
          <circle cx={x + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
        </g>
      ))}
    </>
  );
}

function Cheeks({ y, gap, fill, r = 2.1 }: { y: number; gap: number; fill: string; r?: number }) {
  return (
    <>
      <circle cx={24 - gap} cy={y} r={r} fill={fill} opacity="0.85" />
      <circle cx={24 + gap} cy={y} r={r} fill={fill} opacity="0.85" />
    </>
  );
}

const Smile = ({ y, stroke, wide = 3 }: { y: number; stroke: string; wide?: number }) => (
  <path d={`M${24 - wide} ${y}q${wide} 2.6 ${wide * 2} 0`} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
);

/** Twice the same, on either side of the middle. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="translate(48 0) scale(-1 1)">{children}</g>
  </>
);

/** Round and golden brown, with two front teeth, in a bobble hat of the colour of the sled. */
function marmot({ color, dark }: { color: string; dark: string }): ReactNode {
  return (
    <>
      <path d="M8 48Q9.4 39.6 24 39Q38.6 39.6 40 48Z" fill={MARMOT.fur} />
      <path d="M16.6 48Q17.4 42.4 24 42Q30.6 42.4 31.4 48Z" fill={MARMOT.belly} />
      <Both>
        <circle cx="10.4" cy="21.6" r="4.2" fill={MARMOT.furShade} />
        <circle cx="10.6" cy="22" r="2.1" fill={MARMOT.earInside} />
      </Both>
      <ellipse cx="24" cy="28" rx="15" ry="13" fill={MARMOT.fur} />
      <Eyes y={26.4} gap={6.6} />
      <Cheeks y={32} gap={10.8} fill={MARMOT.cheek} />
      <ellipse cx="24" cy="33.4" rx="7" ry="4.8" fill={MARMOT.muzzle} />
      <path d="M21.6 34.4h4.8v3.8q0 1-1 1h-2.8q-1 0-1-1Z" fill={MARMOT.teeth} stroke={MARMOT.furShade} strokeWidth="0.7" />
      <path d="M24 35v3.8" stroke={MARMOT.furShade} strokeWidth="0.6" />
      <path d="M20.4 34q1.8 1.3 3.6 0.2q1.8 1.1 3.6-0.2" fill="none" stroke={MARMOT.nose} strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="24" cy="31" rx="2.7" ry="1.8" fill={MARMOT.nose} />
      <path d="M10.6 20Q10.6 8 24 8T37.4 20Z" fill={color} />
      <rect x="8.4" y="17.2" width="31.2" height="5.6" rx="2.8" fill={dark} />
      <circle cx="24" cy="7" r="4" fill={SLED_TRIM.bobble} />
    </>
  );
}

/** A racer's helmet: a dome with a white stripe over the middle, and a rim. */
function Helmet({ y, wide, of: { color, dark } }: { y: number; wide: number; of: { color: string; dark: string } }) {
  const high = wide * 0.86;
  return (
    <>
      <path d={`M${24 - wide} ${y}Q${24 - wide} ${y - high} 24 ${y - high}T${24 + wide} ${y}Z`} fill={color} />
      <path d={`M22 ${y}Q21.6 ${y - high * 0.6} 22 ${y - high + 0.1}h4Q26.4 ${y - high * 0.6} 26 ${y}Z`} fill="#fff8ee" />
      <rect x={22.6 - wide} y={y - 1.6} width={2 * wide + 2.8} height="3.8" rx="1.9" fill={dark} />
    </>
  );
}

const SKIP: ReactNode = (
  <>
    <path d="M11 48Q12 41.6 24 41Q36 41.6 37 48Z" fill={JACKRABBIT.fur} />
    <Both>
      <g transform="rotate(-6 16.8 12.2)">
        <ellipse cx="16.8" cy="12.2" rx="4.2" ry="11" fill={JACKRABBIT.fur} />
        <path d="M13.1 6.8Q13.8 1.2 16.8 1.2T20.5 6.8Q18.6 5.2 16.8 7 15 5.2 13.1 6.8Z" fill={JACKRABBIT.earTip} />
        <ellipse cx="16.8" cy="14.6" rx="1.9" ry="6" fill={JACKRABBIT.earInside} />
      </g>
    </Both>
    <ellipse cx="24" cy="31.4" rx="13" ry="11.8" fill={JACKRABBIT.fur} />
    <Eyes y={30} gap={6} />
    <Cheeks y={35} gap={9.4} fill={JACKRABBIT.cheek} />
    <ellipse cx="24" cy="36.6" rx="6" ry="4.2" fill={JACKRABBIT.belly} />
    <ellipse cx="24" cy="34" rx="2.1" ry="1.5" fill={JACKRABBIT.nose} />
    <Smile y={36.6} stroke="#8a6f5a" wide={2.6} />
    <Helmet y={25.4} wide={12.6} of={KARTS.skip} />
  </>
);

const PEPPER: ReactNode = (
  <>
    <path d="M13 48Q14 40.6 24 40Q34 40.6 35 48Z" fill={MEERKAT.fur} />
    <path d="M19 48Q19.6 43 24 42.6Q28.4 43 29 48Z" fill={MEERKAT.belly} />
    <Both>
      <ellipse cx="11" cy="27" rx="2.9" ry="3.4" fill={MEERKAT.patch} />
    </Both>
    <path d="M24 14.6Q37.6 14.6 37.2 27Q36.4 35.4 30 39.4Q24 42.4 18 39.4Q11.6 35.4 10.8 27Q10.4 14.6 24 14.6Z" fill={MEERKAT.fur} />
    <ellipse cx="24" cy="35.4" rx="6.2" ry="4.8" fill={MEERKAT.belly} />
    <Eyes y={27.4} gap={6.4} size={2.5}>
      {(x) => <ellipse cx={x} cy="27.8" rx="4.7" ry="4.5" fill={MEERKAT.patch} opacity="0.62" />}
    </Eyes>
    <Cheeks y={34.4} gap={9.6} fill={MEERKAT.cheek} />
    <ellipse cx="24" cy="32.6" rx="2.4" ry="1.7" fill={MEERKAT.nose} />
    <Smile y={35.6} stroke={MEERKAT.nose} wide={2.8} />
    <Helmet y={21} wide={14} of={KARTS.pepper} />
  </>
);

const MONTY: ReactNode = (
  <>
    {/* His shell, in plates, stands up behind him. */}
    <path d="M1.6 48Q1.6 22 24 21T46.4 48Z" fill={TORTOISE.shell} />
    <Both>
      <path d="M4 44.6Q4.2 36.6 7.6 32.2L13 35.4 12 45ZM9.4 30Q12 27 15 25.2L16.4 32.6 14 33.6Z" fill={TORTOISE.shellDark} />
    </Both>
    <path d="M17 48V38H31V48Z" fill={TORTOISE.shade} />
    <ellipse cx="24" cy="29" rx="13" ry="12.2" fill={TORTOISE.skin} />
    <Eyes y={27.6} gap={6.2} />
    <Cheeks y={33} gap={9.4} fill={TORTOISE.cheek} />
    <circle cx="22.2" cy="31.6" r="0.8" fill={TORTOISE.nose} />
    <circle cx="25.8" cy="31.6" r="0.8" fill={TORTOISE.nose} />
    <Smile y={35} stroke={TORTOISE.nose} wide={4} />
    <Helmet y={21.6} wide={13} of={KARTS.monty} />
  </>
);

/** Straight from the front: big eyes with a white rim, two feelers, and a wing on either side. */
function dragonfly(color: string): ReactNode {
  return (
    <>
      <Both>
        <path d="M12 28Q-0.6 16.4 1.2 25.2Q3.2 33 12 31.6Z" fill={DRAGONFLY.wing} stroke={DRAGONFLY.vein} strokeWidth="1.2" />
        <path d="M13 32.6Q2.4 32.2 4 38.6Q7.4 42.8 15 36.4Z" fill={DRAGONFLY.wing} stroke={DRAGONFLY.vein} strokeWidth="1.2" />
        <path d="M19 15Q18.6 8.6 13.6 6.6" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="13" cy="6.4" r="2.7" fill={DRAGONFLY.ring} />
      </Both>
      <ellipse cx="24" cy="28.4" rx="14.4" ry="14" fill={color} />
      <ellipse cx="24" cy="35.8" rx="7.6" ry="5" fill={DRAGONFLY.belly} />
      <Eyes y={24.6} gap={7.8} size={3.7}>
        {(x) => <circle cx={x} cy="24.6" r="6" fill="#fff" />}
      </Eyes>
      <Cheeks y={33.4} gap={11} fill="#ff9db6" />
      <Smile y={35} stroke="#a4508f" wide={3.4} />
    </>
  );
}

/** A long face with a forelock between the ears, in a bridle of the colour of her saddle cloth. Her smile is pale where her nose is dark. */
function pony({ coat, shade, mane, nose, cloth, ...more }: Coat, smile = "#5d4038"): ReactNode {
  return (
    <>
      <path d="M12.6 48 15.4 30H32.6L35.4 48Z" fill={shade} />
      <Both>
        <path d="M13.4 15.6Q10.4 6.4 14.6 2.4Q20 5.6 20.4 12.6Z" fill={coat} stroke={shade} strokeWidth="1" strokeLinejoin="round" />
        <path d="M15 12.4Q13.4 7.6 15 5.6Q17.6 7.6 18 11.4Z" fill={nose} />
      </Both>
      <path d="M24 8.6Q36.4 8.6 36.6 20Q36.2 27.4 33 32.8Q32.4 45.6 24 45.6T15 32.8Q11.8 27.4 11.4 20Q11.6 8.6 24 8.6Z" fill={coat} />
      {more.patch && <path d="M27 8.8Q36.4 9.4 36.6 20Q36.2 26 33.8 30.4Q27.6 29.6 26.4 21.4Q25.2 14 27 8.8Z" fill={more.patch} />}
      <path d="M15.6 34Q24 30.4 32.4 34Q32 45.6 24 45.6T15.6 34Z" fill={nose} />
      <path d="M12.4 24.8 15.8 33.4M35.6 24.8 32.2 33.4M12.6 15.8Q24 19.4 35.4 15.8M15.2 32.6Q24 29 32.8 32.6" fill="none" stroke={cloth} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <Eyes y={23} gap={8.2} size={2.8}>
        {(x) => <circle cx={x} cy="23" r="3.7" fill="#fff8f0" />}
      </Eyes>
      <ellipse cx="20.6" cy="38" rx="1.1" ry="1.5" fill={smile} />
      <ellipse cx="27.4" cy="38" rx="1.1" ry="1.5" fill={smile} />
      <Smile y={41.2} stroke={smile} wide={3.2} />
      <path d="M17.6 6.8Q24 1.8 30.4 6.8Q31 12.4 27.4 17.6Q26.4 14.8 24.8 19.6Q22.2 17.8 21.8 13.8Q19.6 15.4 19.4 17.4Q16.6 12.4 17.6 6.8Z" fill={mane} />
    </>
  );
}

/** A fluffy fleece round a small taupe face, with a bow and a bell. */
function lamb({ bell, shade }: { bell: string; shade: string }): ReactNode {
  return (
    <>
      <g fill={LAMB.wool} stroke={LAMB.woolShade} strokeWidth="1.2">
        {[
          [11, 41, 7],
          [37, 41, 7],
          [24, 43, 8],
          [12.4, 18, 6.4],
          [35.6, 18, 6.4],
          [18.6, 11.4, 6.4],
          [29.4, 11.4, 6.4],
        ].map(([x, y, r]) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <ellipse cx="24" cy="18" rx="12" ry="8.6" fill={LAMB.wool} />
      <Both>
        <ellipse cx="10" cy="25" rx="5.6" ry="3.2" fill={LAMB.faceShade} transform="rotate(-18 10 25)" />
        <ellipse cx="10" cy="25.2" rx="3.4" ry="1.6" fill={LAMB.earInside} transform="rotate(-18 10 25.2)" />
      </Both>
      <path d="M24 16.4Q34 16.4 34 26Q32.6 37.6 24 37.6T14 26Q14 16.4 24 16.4Z" fill={LAMB.face} />
      <path d="M14.6 21.6Q15.6 13.6 24 13.6T33.4 21.6Q30.6 18.8 28 20.4 26 17.6 24 20.4 22 17.6 20 20.4 17.4 18.8 14.6 21.6Z" fill={LAMB.wool} />
      <Eyes y={26} gap={5.4} size={2.4} />
      <Cheeks y={30.6} gap={7.4} fill={LAMB.cheek} r={1.9} />
      <ellipse cx="24" cy="31" rx="2" ry="1.4" fill={LAMB.nose} />
      <Smile y={33} stroke={LAMB.nose} wide={2.4} />
      <path d="M24 40.4 15.6 36.6V44.2ZM24 40.4 32.4 36.6V44.2Z" fill={bell} stroke={shade} strokeWidth="1" strokeLinejoin="round" />
      <circle cx="24" cy="41.6" r="3" fill={bell} stroke={shade} strokeWidth="1" />
    </>
  );
}

const PALE_SMILE = "#d9a493";

type PonyId = `pony-${keyof typeof COATS}`;
export type GuestId = MarmotId | "skip" | "pepper" | "monty" | "tansy" | "teasel" | RivalId | "shimmer" | PonyId | `lamb-${keyof typeof LAMB_BELLS}`;

interface Portrait {
  backdrop: string;
  art: ReactNode;
}

export const GUEST_FACES: Readonly<Record<GuestId, Portrait>> = {
  barley: { backdrop: "#e3f0ff", art: marmot(RACERS.barley) },
  bramble: { backdrop: "#e2f5d2", art: marmot(RACERS.bramble) },
  clover: { backdrop: "#fff0c2", art: marmot(RACERS.clover) },
  skip: { backdrop: "#d9f1ff", art: SKIP },
  pepper: { backdrop: "#efe0ff", art: PEPPER },
  monty: { backdrop: "#d6f5dd", art: MONTY },
  tansy: { backdrop: "#ffe6cf", art: FREDDIE },
  teasel: { backdrop: "#dcedff", art: FREDDIE },
  glint: { backdrop: "#dff3d3", art: dragonfly(FLYERS.glint) },
  twizzle: { backdrop: "#d6f1f0", art: dragonfly(FLYERS.twizzle) },
  sunbeam: { backdrop: "#fff1c4", art: dragonfly(FLYERS.sunbeam) },
  shimmer: { backdrop: "#ffe4ee", art: dragonfly(FLYERS.shimmer) },
  "pony-domino": { backdrop: "#ffdcd4", art: pony(COATS.domino) },
  "pony-esme": { backdrop: "#ffefc0", art: pony(COATS.esme, "#565a6b") },
  "pony-leo": { backdrop: "#dff0cf", art: pony(COATS.leo, PALE_SMILE) },
  "pony-tabitha": { backdrop: "#efdcf5", art: pony(COATS.tabitha, PALE_SMILE) },
  "pony-cordelia": { backdrop: "#d3ecfb", art: pony(COATS.cordelia, "#a9afc6") },
  "pony-percy": { backdrop: "#ffe0e8", art: pony(COATS.percy) },
  "pony-walter": { backdrop: "#dfe0f7", art: pony(COATS.walter) },
  "pony-pandora": { backdrop: "#d5f2e6", art: pony(COATS.pandora) },
  "lamb-blue": { backdrop: "#d7e8ff", art: lamb(LAMB_BELLS.blue) },
  "lamb-yellow": { backdrop: "#fff0bf", art: lamb(LAMB_BELLS.yellow) },
};
