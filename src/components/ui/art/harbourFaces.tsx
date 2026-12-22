/**
 * The portraits of Puffin Harbour's seven friends, in the same colours as
 * their models. `Faces.tsx` puts them with everyone else's.
 */
import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";

const EYE = "#3b2a33";

function Eyes({ y, gap, size = 2.2 }: { y: number; gap: number; size?: number }) {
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

type HarbourFriend = Extract<NpcId, "marnie" | "gulliver" | "sylvie" | "lottie" | "winnie" | "hector" | "flora">;

export const HARBOUR_FACES: Record<HarbourFriend, { backdrop: string; art: ReactNode }> = {
  marnie: {
    backdrop: "#cdeee6",
    art: (
      <>
        {/* Her green shawl, over her slate coat. */}
        <path d="M6 48Q8 36.5 24 36Q40 36.5 42 48Z" fill="#7fc8b4" />
        <path d="M8 45.5 11 41M15.5 47 17 42M24 47.5V42.5M32.5 47 31 42M40 45.5 37 41" stroke="#5da994" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="24" cy="23" r="16" fill="#4a4f60" />
        {/* Her white face either side, and her tall beak of three colours. */}
        <ellipse cx="16.6" cy="24.4" rx="8" ry="9.6" fill="#fbf8f1" />
        <ellipse cx="31.4" cy="24.4" rx="8" ry="9.6" fill="#fbf8f1" />
        <path d="M22 9.5h4v10h-4Z" fill="#4a4f60" />
        <Eyes y={21.4} gap={7.6} />
        <Cheeks y={29} gap={11} fill="#ffb0a8" />
        <path d="M18.8 22.4Q24 17.4 29.2 22.4L28.8 27H19.2Z" fill="#5b7391" />
        <path d="M19.2 26h9.6l-.5 2.8h-8.6Z" fill="#ffd257" />
        <path d="M19.7 28.8h8.6Q27 35.4 24 37.4Q21 35.4 19.7 28.8Z" fill="#f4702f" />
        <path d="M20.2 30.8q3.8 2 7.6 0" fill="none" stroke="#c94f18" strokeWidth="1.2" strokeLinecap="round" />
      </>
    ),
  },
  gulliver: {
    backdrop: "#cfe4fb",
    art: (
      <>
        <path d="M7 48Q8 38 24 37.5Q40 38 41 48Z" fill="#69748a" />
        <path d="M15.5 48Q16 40 24 39.5Q32 40 32.5 48Z" fill="#fbfbf9" />
        <circle cx="24" cy="26.5" r="14.5" fill="#fbfbf9" />
        <path d="M12.4 21.6q4-2.6 8 .4M35.6 21.6q-4-2.6-8 .4" fill="none" stroke="#c3cad4" strokeWidth="1.8" strokeLinecap="round" />
        <Eyes y={25.4} gap={7} />
        <Cheeks y={31} gap={10.2} fill="#ffb0a8" />
        {/* A long pink beak with a hook at its tip. */}
        <path d="M20.2 27.6Q24 25.6 27.8 27.6L26.8 36.6Q24 38.4 21.2 36.6Z" fill="#f6b7a4" />
        <path d="M21 34.6h6l-.4 3.2Q24 40.8 21.4 37.8Z" fill="#e98d78" />
        {/* His captain's cap. */}
        <path d="M10.6 13.6Q10 6.4 24 6Q38 6.4 37.4 13.6L34 16.6H14Z" fill="#fdfdfb" stroke="#dfe4ea" strokeWidth="1" />
        <path d="M13 14.4h22v4.2H13Z" fill="#2f4f86" />
        <path d="M14 18.4Q24 23 34 18.4Q32 21.4 24 21.6Q16 21.4 14 18.4Z" fill="#22395f" />
        <circle cx="24" cy="14" r="2.8" fill="#ffd43b" />
        <path d="M24 12.4v3M22.6 14.4q1.4 1.8 2.8 0" fill="none" stroke="#2f4f86" strokeWidth="0.9" strokeLinecap="round" />
      </>
    ),
  },
  sylvie: {
    backdrop: "#e9dcf5",
    art: (
      <>
        <path d="M10 48Q11 40.5 24 40Q37 40.5 38 48Z" fill="#9db3c9" />
        <path d="M18.6 34h10.8l1.2 14H17.4Z" fill="#e6ecf1" />
        <path d="M21.6 40v5M26.4 40v5" stroke="#5d7590" strokeWidth="1.4" strokeLinecap="round" />
        {/* The long dark feathers of her crest. */}
        <path d="M31 13.6Q39 10 43.6 14.2Q39 14 34.6 19Z" fill="#3f5470" />
        <path d="M17 13.6Q9 10 4.4 14.2Q9 14 13.4 19Z" fill="#3f5470" />
        <circle cx="24" cy="23" r="13.5" fill="#e6ecf1" />
        <path d="M11.4 19Q14 9.6 24 9.5Q34 9.6 36.6 19Q31 14.6 24 14.6Q17 14.6 11.4 19Z" fill="#3f5470" />
        <Eyes y={23} gap={6.2} size={2} />
        {/* Her round purple glasses. */}
        <circle cx="17.8" cy="23" r="5" fill="#fff" fillOpacity="0.25" stroke="#8a4fb0" strokeWidth="1.7" />
        <circle cx="30.2" cy="23" r="5" fill="#fff" fillOpacity="0.25" stroke="#8a4fb0" strokeWidth="1.7" />
        <path d="M22.8 22.4q1.2-.9 2.4 0" fill="none" stroke="#8a4fb0" strokeWidth="1.7" />
        <Cheeks y={30} gap={9} fill="#ffb0a8" r={1.8} />
        <path d="M21.4 27.6Q24 26 26.6 27.6L24 41Z" fill="#f0b23e" stroke="#f0b23e" strokeWidth="1" strokeLinejoin="round" />
        <path d="M24 29v9" stroke="#c98a1e" strokeWidth="0.9" strokeLinecap="round" />
      </>
    ),
  },
  lottie: {
    backdrop: "#ffe6cf",
    art: (
      <>
        {/* Her feelers, and a claw up at either side. */}
        <path d="M18.6 12.6Q15 5 7.6 3.6M29.4 12.6Q33 5 40.4 3.6" fill="none" stroke="#c94435" strokeWidth="1.9" strokeLinecap="round" />
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
            <path d="M9.6 40Q5.4 36 6.2 31" fill="none" stroke="#ec5a47" strokeWidth="4" strokeLinecap="round" />
            <path d="M6.4 33.6Q-.4 29 2.2 20.6Q6.6 21.4 7 26Q8.4 20.6 12.4 20.8Q13.6 29.6 6.4 33.6Z" fill="#f26a53" stroke="#f26a53" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        ))}
        <path d="M12.6 48Q12.4 38 24 37.6Q35.6 38 35.4 48Z" fill="#fbfaf5" />
        <path d="M17.6 48V40M24 48V38.6M30.4 48V40" stroke="#3f8fc9" strokeWidth="2.2" />
        <ellipse cx="24" cy="25.6" rx="13" ry="14" fill="#ec5a47" />
        <ellipse cx="24" cy="31.6" rx="8.6" ry="6.6" fill="#ffc9b2" />
        <Eyes y={23.4} gap={5.8} />
        <Cheeks y={28.6} gap={10} fill="#ff9c93" />
        <path d="M20 31.4q4 3.8 8 0" fill="none" stroke="#8c2c22" strokeWidth="1.7" strokeLinecap="round" />
        {/* A blue bow between her feelers. */}
        <path d="M24 13.4 17.6 9.8v7.2ZM24 13.4 30.4 9.8v7.2Z" fill="#3f8fc9" stroke="#3f8fc9" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="24" cy="13.4" r="2.1" fill="#2d6fa3" />
      </>
    ),
  },
  winnie: {
    backdrop: "#dff0d2",
    art: (
      <>
        <path d="M6.6 48Q7 38 24 37Q41 38 41.4 48Z" fill="#98a5b3" />
        <ellipse cx="24" cy="26" rx="16.6" ry="15" fill="#98a5b3" />
        {/* Her big soft muzzle, with its whiskers. */}
        <ellipse cx="24" cy="31.8" rx="12" ry="8.2" fill="#c0cad3" />
        <ellipse cx="20.6" cy="27.4" rx="1.3" ry="0.9" fill="#5d6876" />
        <ellipse cx="27.4" cy="27.4" rx="1.3" ry="0.9" fill="#5d6876" />
        <path d="M24 29v3.2M18.8 33.2q2.6 2.4 5.2-1q2.6 3.4 5.2 1" fill="none" stroke="#56616e" strokeWidth="1.5" strokeLinecap="round" />
        <g fill="#5d6876">
          {[15.6, 17.4, 30.6, 32.4].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 30 : 32.4} r="0.55" />
          ))}
        </g>
        <Eyes y={21.6} gap={8.6} size={2.1} />
        <Cheeks y={26.6} gap={13} fill="#ffaaa4" />
        <path d="M9.6 40.4Q24 45.6 38.4 40.4L39.6 44.6Q24 50 8.4 44.6Z" fill="#ffb62e" />
        <path d="M31.6 43h5.2v5h-5.2Z" fill="#e08e10" />
        {/* Her yellow sou'wester. */}
        <path d="M6.2 17.6Q24 9.2 41.8 17.6Q39.6 20 36.4 18.6Q24 13.6 11.6 18.6Q8.4 20 6.2 17.6Z" fill="#f0b92a" />
        <path d="M12.2 15.6Q12.6 4.6 24 4.4Q35.4 4.6 35.8 15.6Q24 10.8 12.2 15.6Z" fill="#ffd34f" />
      </>
    ),
  },
  hector: {
    backdrop: "#ffe3dc",
    art: (
      <>
        <path d="M7 48Q8 37 24 36.6Q40 37 41 48Z" fill="#fbfaf5" />
        <path d="M9.4 41.6Q24 36.8 38.6 41.6M7.8 46.6Q24 41.6 40.2 46.6" fill="none" stroke="#2d6aa8" strokeWidth="2.7" />
        <circle cx="24" cy="25.6" r="14.8" fill="#c3cad4" />
        <g fill="#8792a3" opacity="0.7">
          <circle cx="12.6" cy="22.4" r="1.3" />
          <circle cx="35.4" cy="22.4" r="1.3" />
          <circle cx="13.4" cy="18.6" r="0.9" />
          <circle cx="34.6" cy="18.6" r="0.9" />
        </g>
        <Eyes y={23.6} gap={6} size={2.6} />
        {/* Two round cheeks full of whiskers, and a shiny nose. */}
        <circle cx="19.8" cy="31.6" r="5" fill="#eef1f4" />
        <circle cx="28.2" cy="31.6" r="5" fill="#eef1f4" />
        <path d="M17.4 31 8.8 29.4M17.4 33 9.4 34.4M30.6 31 39.2 29.4M30.6 33 38.6 34.4" stroke="#69748a" strokeWidth="1" strokeLinecap="round" />
        <path d="M20.8 27.4Q24 26 27.2 27.4Q26.4 30.8 24 31Q21.6 30.8 20.8 27.4Z" fill="#2c3039" />
        <path d="M21.4 35.6q2.6 2 5.2 0" fill="none" stroke="#59606c" strokeWidth="1.4" strokeLinecap="round" />
        <Cheeks y={29} gap={12} fill="#ffaaa4" r={1.9} />
        {/* His blue woolly hat, with a white bobble. */}
        <path d="M11.8 16.2Q12.6 5.8 24 5.6Q35.4 5.8 36.2 16.2Z" fill="#2d6aa8" />
        <path d="M10.6 13.8Q24 8.8 37.4 13.8V18.2Q24 13.4 10.6 18.2Z" fill="#3c7fc2" />
        <circle cx="24" cy="5" r="3.5" fill="#fbfaf5" />
      </>
    ),
  },
  flora: {
    backdrop: "#d4f1ee",
    art: (
      <>
        <path d="M12 48Q13 42.5 24 42Q35 42.5 36 48Z" fill="#ff9db4" />
        <path d="M20 33h8l1 15H19Z" fill="#ff9db4" />
        <circle cx="24" cy="24.6" r="12.8" fill="#ff9db4" />
        <Eyes y={23.6} gap={5.8} />
        <Cheeks y={28.4} gap={9.6} fill="#ff7d98" r={2} />
        {/* Her bent beak: cream, with a dark tip. */}
        <path d="M19.6 27.6Q24 25.4 28.4 27.6Q29 34.6 24 40.6Q19 34.6 19.6 27.6Z" fill="#fff1e6" />
        <path d="M20.6 33.6h6.8Q26.6 37.8 24 40.8Q21.4 37.8 20.6 33.6Z" fill="#4a4452" />
        <path d="M21.4 30.4q2.6 1.6 5.2 0" fill="none" stroke="#e0b9a4" strokeWidth="1.1" strokeLinecap="round" />
        {/* The pencil tucked by her ear, and her straw hat with a teal ribbon. */}
        <path d="M34 22.6 41.6 10.4" stroke="#ffd43b" strokeWidth="3" strokeLinecap="round" />
        <path d="M33.2 23.9 34 22.6" stroke="#4a4550" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="24" cy="15.4" rx="16" ry="3.5" fill="#f3dfae" />
        <path d="M15.8 15Q16 6 24 5.8Q32 6 32.2 15Z" fill="#f3dfae" />
        <path d="M15.9 11.2h16.2v3.2H15.9Z" fill="#37a3a0" />
      </>
    ),
  },
};
