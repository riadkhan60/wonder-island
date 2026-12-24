/**
 * The portraits of Skylark Airfield's seven friends, in the same colours as
 * their models. `Faces.tsx` puts them with everyone else's.
 */
import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";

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

type Flyer = Extract<NpcId, "suki" | "amelia" | "marco" | "stefan" | "quinn" | "yasmin" | "rufus">;

export const AIRFIELD_FACES: Record<Flyer, { backdrop: string; art: ReactNode }> = {
  suki: {
    backdrop: "#ffeedd",
    art: (
      <>
        <path d="M9 48Q10 39 24 38.4Q38 39 39 48Z" fill="#93a7dc" />
        <path d="M17.6 48Q18 43.4 24 43Q30 43.4 30.4 48Z" fill="#f7f6ff" />
        {/* Her scarf, red and white, under her chin. */}
        <path d="M10.6 34.4H37.4L38 41Q24 47.6 10 41Z" fill="#fbfcfd" />
        <path d="M10.6 34.4H15.4L15 43 10 41ZM20.4 36H25.2L25.4 44.6 20.2 44.4ZM30.4 36H34.8L36 41.9 31 43.8Z" fill="#e8483f" />
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
            <ellipse cx="11.6" cy="11.4" rx="6.4" ry="7.4" fill="#93a7dc" transform="rotate(-18 11.6 11.4)" />
            <ellipse cx="11.9" cy="12.2" rx="3.9" ry="4.9" fill="#ffb9c6" transform="rotate(-18 11.9 12.2)" />
          </g>
        ))}
        <ellipse cx="24" cy="25" rx="15.6" ry="13.8" fill="#93a7dc" />
        {/* Her pale mask, and the dark stripe that runs down between her eyes. */}
        <path d="M24 26.6Q18 20.4 13 25.2Q11.8 31.6 16.6 35.4Q20 37.8 24 37.8Q28 37.8 31.4 35.4Q36.2 31.6 35 25.2Q30 20.4 24 26.6Z" fill="#eef2ff" />
        <path d="M24 11.2Q26.8 12.4 26.4 17L25.2 28H22.8L21.6 17Q21.2 12.4 24 11.2Z" fill="#47507f" />
        <Eyes y={24.6} gap={7} size={3.1} />
        <Cheeks y={31} gap={10.8} fill="#ffa9b8" />
        <ellipse cx="24" cy="30.4" rx="2.4" ry="1.7" fill="#ff8ba0" />
        <path d="M24 32v1M21 33.6q3 2.2 6 0" fill="none" stroke="#5a5f8c" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
  amelia: {
    backdrop: "#d9ecff",
    art: (
      <>
        <path d="M17.6 28h12.8l1.6 14H16Z" fill="#c9bcae" />
        {/* The fleece collar of her jacket. */}
        <path d="M6 48Q6.6 41.6 13 41.8Q14.4 38.8 18.6 40Q21 37.6 24 38.6Q27 37.6 29.4 40Q33.6 38.8 35 41.8Q41.4 41.6 42 48Z" fill="#fff3dc" />
        <circle cx="24" cy="21.6" r="13" fill="#c9bcae" />
        {/* Her flying cap, with a flap over each ear and its straps. */}
        <path d="M10.4 27.6Q7.6 9.4 24 7.6Q40.4 9.4 37.6 27.6Q37 31.4 34.4 31.2Q32.8 30.6 33.4 26Q34.4 16.4 24 15.4Q13.6 16.4 14.6 26Q15.2 30.6 13.6 31.2Q11 31.4 10.4 27.6Z" fill="#9a5a33" />
        <path d="M22.2 7.6h3.6v7.9h-3.6Z" fill="#774224" />
        {/* The goggles are pushed up on her forehead. */}
        <path d="M10.6 13.4Q24 6.6 37.4 13.4" fill="none" stroke="#4f3324" strokeWidth="2.4" />
        {[17.4, 30.6].map((x) => (
          <g key={x}>
            <circle cx={x} cy="10.6" r="5" fill="#e4eaf2" />
            <circle cx={x} cy="10.6" r="3.4" fill="#8fd6f7" />
            <path d={`M${x - 1.9} 10.2q.5-1.7 2.1-1.9`} fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        ))}
        <Eyes y={22.4} gap={5.8} />
        <Cheeks y={27.6} gap={8.4} fill="#ff9f92" />
        <ellipse cx="24" cy="28" rx="4.6" ry="4" fill="#ff9a4a" />
        <path d="M20.4 29.6q3.6 1.8 7.2 0" fill="none" stroke="#e47a26" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="24" cy="26.2" rx="2" ry="1.3" fill="#ffe6c8" />
      </>
    ),
  },
  marco: {
    backdrop: "#d5f3ea",
    art: (
      <>
        <path d="M10 48Q10.6 39.4 24 38.8Q37.4 39.4 38 48Z" fill="#e63b3f" />
        <path d="M10 48Q10 42.2 14.6 40.4L17 48ZM38 48Q38 42.2 33.4 40.4L31 48Z" fill="#2fae6b" />
        {/* The brush behind his ear. */}
        <path d="M33.6 22 39.4 8.6" stroke="#d9a869" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M38.4 9.6Q36.6 5.4 41.6 1.6Q43.8 7 41 10.6Z" fill="#1fb9b0" stroke="#1fb9b0" strokeWidth="1" strokeLinejoin="round" />
        <path d="M37.6 9 41.2 10.6 40.4 12.6 36.7 11Z" fill="#c9d2dc" />
        <circle cx="24" cy="26" r="14.2" fill="#e63b3f" />
        {/* The bare cheeks of a macaw, with a few fine feathers on them. */}
        <path d="M22 20.4Q13.8 18.8 12.6 26.4Q13.4 33.8 21.6 32.6ZM26 20.4Q34.2 18.8 35.4 26.4Q34.6 33.8 26.4 32.6Z" fill="#fff5ea" />
        <path d="M13.6 28.8q2.600.9 5 .4M14.6 31q2 .7 4 .2M34.4 28.8q-2.600.9-5 .4M33.4 31q-2 .7-4 .2" fill="none" stroke="#e63b3f" strokeWidth="0.9" strokeLinecap="round" />
        <Eyes y={24.6} gap={8.2} size={2.4} />
        {/* His big beak comes down to a point. */}
        <path d="M24 18Q19.4 18.8 19.2 25Q19.4 32.8 23.2 38.6Q24 39.6 24.8 38.6Q28.6 32.8 28.8 25Q28.6 18.8 24 18Z" fill="#f8e9cb" stroke="#e3cfa4" strokeWidth="0.9" />
        <path d="M20.8 34.4Q21.8 37.4 24 40.2Q26.2 37.4 27.2 34.4Q24 37.6 20.8 34.4Z" fill="#3b3442" />
        {/* The painter's beret, worn to one side. */}
        <path d="M8 14.4Q7.6 6.8 21 4.2Q34.6 2.6 36.2 9.6Q36 14 30 15.6Q18 18.4 11.4 17.8Q8.2 17 8 14.4Z" fill="#2f4a7d" />
        <path d="M11.6 17.4Q22 18.6 33 14.4L32.6 16.6Q22 20.6 12.4 19.4Z" fill="#22365f" />
        <path d="M20.6 4.6 19.8 1.8" stroke="#22365f" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  stefan: {
    backdrop: "#ffd2c6",
    art: (
      <>
        <path d="M18 30h12l1.4 14H16.6Z" fill="#fdfcf7" />
        <path d="M8 48Q8.6 40.6 24 40Q39.4 40.6 40 48Z" fill="#fdfcf7" />
        <path d="M18 34.6Q24 37.4 30 34.6L30.3 37.4Q24 40 17.7 37.4Z" fill="#e4e6ea" />
        {/* The strap of his post bag. */}
        <path d="M13.4 41.6 17 40.6 32.6 48H26.6Z" fill="#8a5426" />
        <circle cx="24" cy="22.8" r="13.2" fill="#fdfcf7" />
        <Eyes y={22.8} gap={6.8} />
        <Cheeks y={28.2} gap={9} fill="#ffb3a8" />
        {/* His long beak. */}
        <path d="M20.6 23.4Q24 20.6 27.4 23.4L24.7 36.6Q24 37.8 23.3 36.6Z" fill="#f4613f" stroke="#f4613f" strokeWidth="1" strokeLinejoin="round" />
        <path d="M21.6 27.2Q24 28.8 26.4 27.2" fill="none" stroke="#cf4526" strokeWidth="1" strokeLinecap="round" />
        {/* The postman's cap, with its red band and gold badge. */}
        <path d="M10 8.2Q11 2.6 24 2.4Q37 2.6 38 8.2L35.8 13.6H12.2Z" fill="#2f6fc4" />
        <path d="M11.8 11Q24 7.6 36.2 11L35.6 15Q24 11.8 12.4 15Z" fill="#e8483f" />
        <path d="M12.2 15.2Q24 11.6 35.8 15.2Q34.6 18.8 24 17.6Q13.4 18.8 12.2 15.2Z" fill="#234f92" />
        <circle cx="24" cy="8.4" r="2.8" fill="#ffd060" />
        <path d="M22.2 7.4h3.6v2.2h-3.6Z" fill="#fffaf0" />
      </>
    ),
  },
  quinn: {
    backdrop: "#fff0c4",
    art: (
      <>
        <path d="M7.6 48Q8.4 38.6 24 38Q39.6 38.6 40.4 48Z" fill="#b08a68" />
        <path d="M7.6 48Q8.2 40.4 16.4 38.8L18.4 48ZM40.4 48Q39.8 40.4 31.6 38.8L29.6 48Z" fill="#18a198" />
        {[10.6, 37.4].map((x) => (
          <g key={x}>
            <circle cx={x} cy="12" r="5.6" fill="#b08a68" />
            <circle cx={x} cy="12.6" r="3.3" fill="#f0b7a3" />
          </g>
        ))}
        <ellipse cx="24" cy="23.8" rx="15.8" ry="14" fill="#b08a68" />
        {/* Nobody smiles like a quokka. */}
        <path d="M12.8 28.6Q15.4 23.8 24 24Q32.6 23.8 35.2 28.6Q35 36.4 24 37Q13 36.4 12.8 28.6Z" fill="#fae9d2" />
        <Eyes y={20.6} gap={7} size={2.9} />
        <Cheeks y={26} gap={12} fill="#ff9d86" />
        <path d="M20.6 24.6Q24 22.2 27.4 24.6Q27 27.8 24 28.2Q21 27.8 20.6 24.6Z" fill="#3b2b2b" />
        <path d="M16.8 29.2Q24 36.4 31.2 29.2Q29.6 34.8 24 35Q18.4 34.8 16.8 29.2Z" fill="#7c3a37" stroke="#7c3a37" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M21 33.4Q24 31.8 27 33.4Q25.8 34.6 24 34.6Q22.2 34.6 21 33.4Z" fill="#ff8f97" />
        {/* His camera, on its red strap. */}
        <path d="M13.8 37.6 17.8 43M34.2 37.6 30.2 43" stroke="#e8483f" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M16.6 41.6h14.8v6.4H16.6Z" fill="#37415f" stroke="#37415f" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M16 40.6h16v2H16Z" fill="#dfe6ee" />
        <circle cx="24" cy="45.8" r="3.2" fill="#dfe6ee" />
        <circle cx="24" cy="45.8" r="2.2" fill="#8fd6f7" />
      </>
    ),
  },
  yasmin: {
    backdrop: "#ffdcea",
    art: (
      <>
        <path d="M6 48Q7 38.6 24 38Q41 38.6 42 48Z" fill="#6f483d" />
        {/* Her horns sweep out and up. */}
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
            <path d="M15 17.6Q5.8 18.4 4.6 12.6Q4.6 8.4 8 5.4Q10 4.8 10.2 6.8Q8.6 10.4 11 12Q13.4 13.2 17.4 12Z" fill="#f6e9d2" stroke="#e2d0ae" strokeWidth="0.8" strokeLinejoin="round" />
            <path d="M5 9.6Q5.8 7.2 8 5.4Q10 4.8 10.2 6.8Q9.2 8.8 9.3 10.2Z" fill="#cdb899" />
            <path d="M12 21.4Q5.4 19.8 3.6 23.6Q5 27.6 11.6 26.6Z" fill="#6f483d" />
          </g>
        ))}
        <ellipse cx="24" cy="25.4" rx="14" ry="13.4" fill="#6f483d" />
        <ellipse cx="24" cy="26.6" rx="10.6" ry="10" fill="#b98a74" />
        {/* The fringe that hangs over her forehead. */}
        <path d="M11.6 19.4Q12.4 10.4 24 10Q35.6 10.4 36.4 19.4L33 17.2 31.4 20.6 28.2 17.4 26.2 21 24 17.6 21.8 21 19.8 17.4 16.6 20.6 15 17.2Z" fill="#8f6353" stroke="#8f6353" strokeWidth="0.8" strokeLinejoin="round" />
        <Eyes y={24.6} gap={6} size={2.5} />
        <ellipse cx="24" cy="33" rx="8.4" ry="5.6" fill="#efdccb" />
        <Cheeks y={29} gap={10} fill="#ff9d8c" r={1.9} />
        <ellipse cx="21.2" cy="31.2" rx="1.2" ry="0.9" fill="#5a3a34" />
        <ellipse cx="26.8" cy="31.2" rx="1.2" ry="0.9" fill="#5a3a34" />
        <path d="M21 34.6q3 2.4 6 0" fill="none" stroke="#5a342e" strokeWidth="1.4" strokeLinecap="round" />
        {/* Headphones from the tower, and the microphone she calls through. */}
        <path d="M10 25.6Q9.4 7.6 24 7.4Q38.6 7.6 38 25.6" fill="none" stroke="#2f4a7d" strokeWidth="2.2" />
        <path d="M7.6 22.6q0-2.2 2.2-2.2h1.2q1.4 0 1.4 1.8v7q0 1.8-1.4 1.8H9.8q-2.2 0-2.2-2.2ZM40.4 22.6q0-2.2-2.2-2.2H37q-1.4 0-1.4 1.8v7q0 1.8 1.4 1.8h1.2q2.2 0 2.2-2.2Z" fill="#e8483f" />
        <path d="M9.6 31Q10 37.6 17.4 38" fill="none" stroke="#2f4a7d" strokeWidth="1.7" strokeLinecap="round" />
        <ellipse cx="18.4" cy="37.8" rx="2.6" ry="1.9" fill="#2b2f3d" />
      </>
    ),
  },
  rufus: {
    backdrop: "#e3f4c9",
    art: (
      <>
        <path d="M6.6 48Q7.4 38.4 24 37.6Q40.6 38.4 41.4 48Z" fill="#929bb0" />
        {/* His orange waistcoat, with bands that shine. */}
        <path d="M6.6 48Q7.2 40 16.8 38.4L20 48ZM41.4 48Q40.8 40 31.2 38.4L28 48Z" fill="#ff8a1e" />
        <path d="M8.4 43.4 18 41.8 18.9 44.6 7.4 46.4ZM39.6 43.4 30 41.8 29.1 44.6 40.6 46.4Z" fill="#fff8e6" />
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? "translate(48 0) scale(-1 1)" : undefined}>
            <ellipse cx="11.4" cy="11.2" rx="4.4" ry="6.2" fill="#929bb0" transform="rotate(-24 11.4 11.2)" />
            <ellipse cx="11.7" cy="11.8" rx="2.5" ry="4" fill="#f2b6b8" transform="rotate(-24 11.7 11.8)" />
          </g>
        ))}
        <ellipse cx="24" cy="23.4" rx="14" ry="13" fill="#929bb0" />
        {/* His broad snout, and the tall horn on it. */}
        <ellipse cx="24" cy="31.4" rx="12.6" ry="8.6" fill="#b3bbcb" />
        <Eyes y={21.4} gap={8} size={2.7} />
        <Cheeks y={26.4} gap={12} fill="#ff9fa0" />
        <path d="M19.4 26.6Q21.8 14 23.2 4Q24 2 24.8 4Q26.2 14 28.6 26.6Q24 29.6 19.4 26.6Z" fill="#f8f0de" stroke="#dfd2b4" strokeWidth="0.9" strokeLinejoin="round" />
        <ellipse cx="17" cy="30.8" rx="1.6" ry="1.3" fill="#565e75" />
        <ellipse cx="31" cy="30.8" rx="1.6" ry="1.3" fill="#565e75" />
        <path d="M19.8 34.6q4.2 3.2 8.4 0" fill="none" stroke="#4e566c" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
};
