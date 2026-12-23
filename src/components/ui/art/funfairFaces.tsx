/**
 * The portraits of Lantern Fair's seven friends, in the same colours as their
 * models. `Faces.tsx` puts them with everyone else's.
 */
import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";
import { spikePoints } from "./points";

const EYE = "#3b2a33";

function Eyes({ y, gap, size = 2.6 }: { y: number; gap: number; size?: number }) {
  return (
    <>
      {[24 - gap, 24 + gap].map((x) => (
        <g key={x}>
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

type FairFriend = Extract<NpcId, "vera" | "paco" | "posy" | "kiri" | "tulip" | "wallace" | "nina">;


export const FUNFAIR_FACES: Record<FairFriend, { backdrop: string; art: ReactNode }> = {
  vera: {
    backdrop: "#efe7fd",
    art: (
      <>
        <path d="M9 48Q10 38 24 37.4Q38 38 39 48Z" fill="#8a5fd0" />
        {/* Her big ears, pink inside. */}
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
            <path d="M8.2 20.6Q3.6 8.6 8.4 2.6Q17.4 4.6 21 14.4Z" fill="#8a5fd0" stroke="#8a5fd0" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M10 18.6Q6.8 9.6 9.6 5.4Q15.6 7.6 18 13.8Z" fill="#ffb0c8" />
          </g>
        ))}
        <circle cx="24" cy="24.6" r="14.4" fill="#8a5fd0" />
        {/* A pale face in the shape of a heart. */}
        <path d="M24 17.4Q18.6 12.6 14 17.6Q10.4 23.4 14.6 29.4Q19 35.4 24 35.8Q29 35.4 33.4 29.4Q37.6 23.4 34 17.6Q29.4 12.6 24 17.4Z" fill="#c4adf5" />
        <Eyes y={23.4} gap={5.9} size={2.9} />
        <Cheeks y={29.2} gap={9.4} fill="#ff9dc4" />
        <path d="M22 27.6Q24 26.6 26 27.6Q25.6 29.8 24 30Q22.4 29.8 22 27.6Z" fill="#4b3278" />
        <path d="M21.4 31.6q2.6 2.2 5.2 0" fill="none" stroke="#4b3278" strokeWidth="1.4" strokeLinecap="round" />
        {/* The white collar, and the little lantern that hangs on it. */}
        <g fill="#d6c6fa">
          {[11.4, 16.4, 21.6, 26.4, 31.6, 36.6].map((x, i) => (
            <circle key={x} cx={x} cy={39.4 + [0, 1.6, 2.4, 2.4, 1.6, 0][i]} r="3.3" />
          ))}
        </g>
        <path d="M22.4 43.4h3.2v1.2h-3.2Z" fill="#6643a9" />
        <ellipse cx="24" cy="46.4" rx="2.6" ry="2.4" fill="#ffd257" />
      </>
    ),
  },
  paco: {
    backdrop: "#ffeed8",
    art: (
      <>
        <path d="M9 48Q9.6 38.4 24 38Q38.4 38.4 39 48Z" fill="#d98d42" />
        <path d="M16.6 48Q17 42 24 41.6Q31 42 31.4 48Z" fill="#ffe6c4" />
        {/* A hood of scales, one row over another. */}
        <polygon points={spikePoints(24, 24, 18.4, 15.4, 13, 150, 390)} fill="#b96f31" stroke="#b96f31" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="24" cy="24.4" r="15.4" fill="#d98d42" />
        <polygon points={spikePoints(24, 25, 14.6, 12, 10, 165, 375)} fill="#b96f31" stroke="#b96f31" strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="24" cy="26" rx="11.8" ry="11.4" fill="#f3cfa2" />
        <Eyes y={23} gap={6.2} />
        <Cheeks y={28.4} gap={9.4} fill="#ff9f86" />
        {/* His long snout, with a dark nose at the end of it. */}
        <path d="M19.8 25.6Q24 22.8 28.2 25.6L27 33.2Q24 35.6 21 33.2Z" fill="#ffe6c4" />
        <ellipse cx="24" cy="32.4" rx="2.6" ry="1.9" fill="#6a3f2c" />
        <path d="M21.6 36q2.4 1.4 4.8 0" fill="none" stroke="#8a4c34" strokeWidth="1.3" strokeLinecap="round" />
        {/* The scarf in two colours. */}
        <path d="M10.4 38Q24 44.4 37.6 38L38.6 42.4Q24 49.4 9.4 42.4Z" fill="#fff3dc" />
        <path d="M10.4 38 14.8 39.8 13.8 44.4 9.4 42.4ZM19.4 41 24 41.4V46L18.8 45.6ZM28.6 41 33.2 39.8 34.2 44.4 29.2 45.6Z" fill="#1a9aa4" />
      </>
    ),
  },
  posy: {
    backdrop: "#ffe3ee",
    art: (
      <>
        <path d="M9.4 48Q10 38.6 24 38Q38 38.6 38.6 48Z" fill="#b7b2cb" />
        {[11, 37].map((x) => (
          <g key={x}>
            <circle cx={x} cy="11" r="6.6" fill="#5d5272" />
            <circle cx={x} cy="11.4" r="3.7" fill="#ffb3c2" />
          </g>
        ))}
        <circle cx="24" cy="24" r="14.6" fill="#b7b2cb" />
        {/* Her white face comes to a point at the nose. */}
        <path d="M24 14.6Q17.4 10.8 13.4 17Q10.6 23 14.6 28.4Q19.8 34.2 24 35.4Q28.2 34.2 33.4 28.4Q37.4 23 34.6 17Q30.6 10.8 24 14.6Z" fill="#fffaf4" />
        <path d="M22.8 9.6h2.4l-.5 7.4h-1.4Z" fill="#928cab" />
        <Eyes y={22.4} gap={6} size={2.7} />
        <Cheeks y={27.8} gap={9.4} fill="#ffb0bd" />
        <circle cx="24" cy="28.6" r="2.7" fill="#ff8199" />
        <path d="M20.8 32.4q3.2 2 6.4 0" fill="none" stroke="#75607d" strokeWidth="1.4" strokeLinecap="round" />
        {/* The neckerchief: folded over at the neck, and its corner hanging down in front. */}
        <path d="M11.6 38.6 24 48.4 36.4 38.6Z" fill="#ff6fae" stroke="#ff6fae" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M9.8 36.6Q24 43.2 38.2 36.6L38 40Q24 46.6 10 40Z" fill="#ff8fc1" stroke="#ff8fc1" strokeWidth="1" strokeLinejoin="round" />
        <circle cx="24" cy="46" r="0.9" fill="#fff" />
        <circle cx="19.4" cy="44.4" r="0.9" fill="#fff" />
        <circle cx="28.6" cy="44.4" r="0.9" fill="#fff" />
      </>
    ),
  },
  kiri: {
    backdrop: "#d6f1ee",
    art: (
      <>
        <polygon points={spikePoints(24, 47, 18.6, 15.6, 11, 180, 360, 0.62)} fill="#80502c" stroke="#80502c" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M8.4 48Q10 38 24 37.4Q38 38 39.6 48Z" fill="#a8703f" />
        <circle cx="25" cy="25" r="14" fill="#a8703f" />
        <ellipse cx="25" cy="26.6" rx="10.8" ry="9.4" fill="#e6c196" />
        <g transform="translate(1 0)">
          <Eyes y={24.4} gap={5.9} />
          <Cheeks y={29.6} gap={9} fill="#ff9f86" r={1.9} />
        </g>
        {/* Her long beak, a little bent, that finds everything. */}
        <path d="M22.6 27.4Q26 25.4 28.4 28Q27.6 31.6 21.6 36.4Q14.4 41.8 7.4 42.4Q5.6 41.4 7.6 40.2Q14.6 38 18.4 33.6Q20.8 30.6 22.6 27.4Z" fill="#fff0c9" stroke="#e9cf96" strokeWidth="0.9" strokeLinejoin="round" />
        {/* Her cap in little squares, with a bobble. */}
        <path d="M11.4 17.6Q10.6 6 25 5.4Q39.2 6 38.6 17.6Q25 12.8 11.4 17.6Z" fill="#fff3dc" />
        <g fill="#0f8f98">
          <path d="M18.4 6.8 22.8 5.6 22.6 9.6 17 10.6ZM27.2 5.6 31.6 6.8 33 10.6 27.4 9.6Z" />
          <path d="M12.6 11.4 17 10.6 16 15.4 11.4 17.6Q11.2 14 12.6 11.4ZM22.6 9.6H27.4L27.8 14.2Q25 13.8 22.2 14.2ZM33 10.6 37.4 11.4Q38.8 14 38.6 17.6L34 15.4Z" />
          <circle cx="25" cy="4.4" r="2.6" />
        </g>
        <path d="M9.4 18.4Q24 11.4 39.4 17.6Q37.8 20.4 33.6 18.8Q22 15.6 12 20.8Q9 21.2 9.4 18.4Z" fill="#0b7880" />
      </>
    ),
  },
  tulip: {
    backdrop: "#fff5cf",
    art: (
      <>
        <path d="M9 48Q9.6 38.4 24 38Q38.4 38.4 39 48Z" fill="#5e5680" />
        <path d="M11.4 48 14.6 43.4 18.4 46.2 22 43 26 46 29.8 43 33.4 46 36.6 48Z" fill="#f8f3ea" stroke="#f8f3ea" strokeWidth="1" strokeLinejoin="round" />
        {[11.4, 36.6].map((x) => (
          <g key={x}>
            <circle cx={x} cy="12.4" r="6" fill="#f8f3ea" />
            <circle cx={x} cy="13" r="3.9" fill="#5e5680" />
          </g>
        ))}
        <circle cx="24" cy="24.6" r="14.6" fill="#5e5680" />
        <path d="M24 17.6Q18.4 13.8 14.4 18.8Q11.4 24.4 15 29.6Q19 34.4 24 34.8Q29 34.4 33 29.6Q36.6 24.4 33.6 18.8Q29.6 13.8 24 17.6Z" fill="#c9c0e0" />
        <Eyes y={23} gap={6.6} />
        <Cheeks y={28.8} gap={10} fill="#ff9fb4" />
        {/* Her short trunk, turned up a little at the end. */}
        <path d="M20.6 24.4Q24 21.8 27.4 24.4Q28.4 30.4 28 34.6Q30.4 35 30 37.4Q28.6 40.8 24 40.6Q20.2 40.2 20 36.4Q19.8 30 20.6 24.4Z" fill="#8a80ae" />
        <path d="M21.6 29.4q2.4 1.2 5 0M21.4 33q2.6 1.2 5.6 0" fill="none" stroke="#5e5680" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx="25.6" cy="38.2" rx="1" ry="0.7" fill="#3b3556" />
        {/* The tulip behind her ear. */}
        <path d="M33.4 17.4Q37 14.6 38 11" fill="none" stroke="#4fb06d" strokeWidth="2" strokeLinecap="round" />
        <path d="M35.6 16.8Q42.4 17.6 43.4 12.4Q38.2 12 35.6 16.8Z" fill="#4fb06d" />
        <path d="M34.4 9.6Q33.6 4 34.8 1.8L37.4 4 39.4 1 41 4.2 43.8 2.6Q44.4 8 41.6 10.6Q37.4 13 34.4 9.6Z" fill="#ffcc33" stroke="#ffcc33" strokeWidth="1" strokeLinejoin="round" />
        <path d="M37.4 4.4Q37 8 38.4 11M41 4.4Q41.2 7.6 40 10.6" fill="none" stroke="#ffa928" strokeWidth="1.1" strokeLinecap="round" />
      </>
    ),
  },
  wallace: {
    backdrop: "#dfe9fc",
    art: (
      <>
        <path d="M6.6 48Q7.4 37.6 24 37Q40.6 37.6 41.4 48Z" fill="#2b62b8" />
        <path d="M17.4 37.4 24 47.4 30.6 37.4Z" fill="#dcc0a1" stroke="#dcc0a1" strokeWidth="1" strokeLinejoin="round" />
        <circle cx="24" cy="46.6" r="1.4" fill="#ffd257" />
        {[8.6, 39.4].map((x) => (
          <g key={x}>
            <circle cx={x} cy="14.6" r="5.4" fill="#b4906f" />
            <circle cx={x} cy="15" r="3" fill="#f1c5b0" />
          </g>
        ))}
        <ellipse cx="24" cy="25.4" rx="16.8" ry="14" fill="#b4906f" />
        <ellipse cx="24" cy="31" rx="10.8" ry="7.8" fill="#dcc0a1" />
        <Eyes y={23.4} gap={8} />
        <Cheeks y={29.2} gap={12.4} fill="#ff9f8e" />
        {/* His big soft nose. */}
        <path d="M18.8 27.4Q24 23.8 29.2 27.4Q28.6 32 24 32.4Q19.4 32 18.8 27.4Z" fill="#4f3a3d" />
        <ellipse cx="22" cy="27.6" rx="1.4" ry="0.8" fill="#8a7174" />
        <path d="M24 32.4v1.6M20.2 34.6q3.8 2.8 7.6 0" fill="none" stroke="#5c4137" strokeWidth="1.5" strokeLinecap="round" />
        {/* The cap of the man at the lever, with its gold band. */}
        <path d="M10.8 8.4Q12 3.4 24 3.2Q36 3.4 37.2 8.4L35.2 14H12.8Z" fill="#234f97" />
        <path d="M12.6 11.8Q24 8.8 35.4 11.8L35 15.2Q24 12.2 13 15.2Z" fill="#ffd257" />
        <path d="M13 15.4Q24 12.4 35 15.4Q33.6 18.6 24 17.6Q14.4 18.6 13 15.4Z" fill="#1b3d77" />
        <circle cx="24" cy="7.6" r="2.3" fill="#ffd257" />
      </>
    ),
  },
  nina: {
    backdrop: "#ffe9e0",
    art: (
      <>
        <path d="M10 48Q10.6 39 24 38.4Q37.4 39 38 48Z" fill="#b06a42" />
        <path d="M16.6 48Q17 42 24 41.6Q31 42 31.4 48Z" fill="#fff1da" />
        <circle cx="24" cy="26.6" r="14.4" fill="#b06a42" />
        {/* Her cream face, a wing on either side. */}
        <path d="M24 21.4Q19 16.6 14.8 21.2Q11.8 26.6 15.2 32.2Q19 37 24 37.4Q29 37 32.8 32.2Q36.2 26.6 33.2 21.2Q29 16.6 24 21.4Z" fill="#fff1da" />
        <path d="M10 40.4Q6.6 43.6 6 48H12Q11.8 43.6 13.4 41Z" fill="#8d5233" />
        <path d="M38 40.4Q41.4 43.6 42 48H36Q36.2 43.6 34.6 41Z" fill="#8d5233" />
        <Eyes y={26.2} gap={6} size={2.8} />
        <Cheeks y={31.6} gap={9} fill="#ffab8c" />
        <path d="M20.8 30.2Q24 28 27.2 30.2L24 35.4Z" fill="#ffb84d" stroke="#ffb84d" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M21.6 31.4q2.4.9 4.8 0" fill="none" stroke="#d98a24" strokeWidth="1" strokeLinecap="round" />
        {/* The red bow, with a star where it is tied. */}
        <path d="M24 9.4Q15.6 2.6 13 5.6Q11.4 10 13.4 14Q16.6 16.2 24 9.4ZM24 9.4Q32.4 2.6 35 5.6Q36.6 10 34.6 14Q31.4 16.2 24 9.4Z" fill="#e8434f" stroke="#e8434f" strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points={spikePoints(24, 9.6, 4.6, 2.1, 5, -126, 234)} fill="#ffd257" stroke="#ffd257" strokeWidth="1.1" strokeLinejoin="round" />
      </>
    ),
  },
};
