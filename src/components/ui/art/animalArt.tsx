/**
 * Seven animals and nothing but the animals: what Stefan's card shows when a
 * parcel is for "the giraffe" and Milo has to know where it lives. They are of
 * the same kinds as friends of the game, in the same colours, without what
 * those friends wear.
 */
import type { ReactNode } from "react";
import type { HedgeAnimal } from "@/game/world/airfield/continents";
import { FRIENDS } from "../../canvas/lib/palette";

const EYE = "#3b2a33";

function Eyes({ y, gap, size = 2.7 }: { y: number; gap: number; size?: number }) {
  return (
    <>
      {[24 - gap, 24 + gap].map((x) => (
        <g key={x}>
          <circle data-eye="" cx={x} cy={y} r={size} fill={EYE} />
          <circle data-light="" cx={x + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
        </g>
      ))}
    </>
  );
}

function Cheeks({ y, gap, fill, r = 2.2 }: { y: number; gap: number; fill: string; r?: number }) {
  return (
    <>
      <circle cx={24 - gap} cy={y} r={r} fill={fill} opacity="0.85" />
      <circle cx={24 + gap} cy={y} r={r} fill={fill} opacity="0.85" />
    </>
  );
}

/** What is on the left of a face, and the same again on the right. */
function Both({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(48 0) scale(-1 1)">{children}</g>
    </>
  );
}

const { raccoon, llama, stork, giraffe, panda, kangaroo, penguin } = FRIENDS;

export const ANIMAL_HEADS: Readonly<Record<HedgeAnimal, { backdrop: string; art: ReactNode }>> = {
  raccoon: {
    backdrop: "#dff3c8",
    art: (
      <>
        <path d="M9 48Q10 38.6 24 38Q38 38.6 39 48Z" fill={raccoon.shade} />
        <Both>
          <path d="M7.6 17.6Q6 5.6 9.4 4.8Q14.6 4.8 19 12Z" fill={raccoon.shade} />
          <path d="M10 15Q9 8.4 10.8 7.8Q13.6 8.4 16 12Z" fill={raccoon.earInside} />
        </Both>
        <path d="M24 10Q40.4 10.4 42.4 26.6Q38.4 39.8 24 40.4Q9.6 39.8 5.6 26.6Q7.6 10.4 24 10Z" fill={raccoon.fur} />
        {/* Its mask: a dark patch round each eye, with a pale brow over it. */}
        <Both>
          <path d="M21.6 21.4Q13.6 13.6 8.6 21.8Q14.8 18.6 21.6 24Z" fill={raccoon.light} />
          <path d="M22 23Q14.4 17.4 7 25.4Q8.4 32.6 15.6 31.4Q21.4 30 22 23Z" fill={raccoon.mask} />
        </Both>
        <ellipse cx="24" cy="33.4" rx="8" ry="5.8" fill={raccoon.light} />
        <Eyes y={25.6} gap={7.6} />
        <path d="M20.6 30.2Q24 28 27.4 30.2Q26.6 33.4 24 33.8Q21.4 33.4 20.6 30.2Z" fill={raccoon.nose} />
        <path d="M21 35.6q3 2.2 6 0" fill="none" stroke={raccoon.nose} strokeWidth="1.3" strokeLinecap="round" />
        <Cheeks y={34} gap={12.6} fill={raccoon.cheek} />
      </>
    ),
  },
  llama: {
    backdrop: "#d6d2ff",
    art: (
      <>
        {/* Its long woolly neck. */}
        <path d="M13.6 48Q15.4 40 13.8 30H34.2Q32.6 40 34.4 48Z" fill={llama.wool} />
        <Both>
          <path d="M16.8 13.6Q11.4 9.6 12.6 1.4Q18.8 3 20.4 11Z" fill={llama.ear} />
          <path d="M16.8 10.8Q14.2 8 14.6 4.4Q17.4 6 18.4 10Z" fill={llama.earInside} />
        </Both>
        <circle cx="24" cy="23" r="12.6" fill={llama.wool} />
        <path d="M24 16.6Q33.4 17 33 27Q32.4 38.6 24 39Q15.6 38.6 15 27Q14.6 17 24 16.6Z" fill={llama.face} />
        {/* The curls that fall over its brow. */}
        {[
          [16.6, 15.6, 4.2],
          [31.4, 15.6, 4.2],
          [20.4, 12, 4.6],
          [27.6, 12, 4.6],
          [24, 15.4, 4.6],
        ].map(([x, y, r]) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill={llama.wool} />
        ))}
        <ellipse cx="24" cy="33.4" rx="6.8" ry="5.4" fill={llama.muzzle} />
        <Eyes y={24.8} gap={6.2} />
        <path d="M22 30.8h4M24 31v2.6M21 34.8Q22.6 36.6 24 33.6Q25.4 36.6 27 34.8" fill="none" stroke={llama.nose} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <Cheeks y={30} gap={8.4} fill={llama.cheek} r={1.9} />
      </>
    ),
  },
  stork: {
    backdrop: "#9fd8f4",
    art: (
      <>
        {/* White, with black at the ends of its wings, and its neck drawn in. */}
        <path d="M4.6 48Q5.6 35 24 33.6Q42.4 35 43.4 48Z" fill={stork.body} />
        <Both>
          <path d="M4.6 48Q5.4 38.4 14 35.4Q13.6 42 16.6 48Z" fill={stork.feather} />
        </Both>
        <path d="M17.4 22H30.6L31.6 36.4Q24 39.6 16.4 36.4Z" fill={stork.body} />
        <circle cx="24" cy="17.4" r="13" fill={stork.body} />
        <Eyes y={16.4} gap={6.4} />
        {/* The longest beak of all: down to the middle of its chest. */}
        <path d="M18.8 20.4Q24 16.8 29.2 20.4Q27.4 32 24 44.6Q20.6 32 18.8 20.4Z" fill={stork.beak} />
        <path d="M24 21.4V41" stroke="#b02f1c" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
        <Cheeks y={22} gap={9} fill={stork.cheek} />
      </>
    ),
  },
  giraffe: {
    backdrop: "#c9ecff",
    art: (
      <>
        {/* Its neck, with the patches no other animal has. */}
        <path d="M15.2 48L17 29H31L32.8 48Z" fill={giraffe.coat} />
        <path d="M17.4 40.4 22 38.8 23.2 43.4 19.6 46.4 16 45ZM26.4 38.4 30.8 39.4 31.8 44.4 27.4 45.8 25 42.4Z" fill={giraffe.patch} />
        <Both>
          <path d="M20.4 11.6 19.2 4.4" stroke={giraffe.horn} strokeWidth="3" strokeLinecap="round" />
          <circle cx="19" cy="3.6" r="2.7" fill={giraffe.knob} />
          <path d="M14.6 17.8Q6.4 18 4.4 11.2Q12 9.6 17 14.2Z" fill={giraffe.coat} />
          <path d="M13.4 16Q9 15.8 7.4 12.6Q11.6 12 14.8 14.4Z" fill={giraffe.cheek} />
        </Both>
        <path d="M24 8.6Q35.4 9.4 34.4 21Q33.6 28 31.8 32H16.2Q14.4 28 13.6 21Q12.6 9.4 24 8.6Z" fill={giraffe.coat} />
        <path d="M21.4 10.4 26.8 10.2 28 14.2 24 16.4 20 14.2Z" fill={giraffe.patch} />
        <Both>
          <path d="M14.2 23.4 17.6 24.6 17.8 28.4 15.4 29.2Z" fill={giraffe.patch} />
        </Both>
        <ellipse cx="24" cy="31.6" rx="9.8" ry="7" fill={giraffe.muzzle} />
        <Eyes y={20.4} gap={6.4} />
        <Both>
          <ellipse cx="20.6" cy="29.2" rx="1.1" ry="1.5" fill={giraffe.nose} />
        </Both>
        <path d="M20 33.6q4 3 8 0" fill="none" stroke={giraffe.nose} strokeWidth="1.4" strokeLinecap="round" />
        <Cheeks y={26.6} gap={9.6} fill={giraffe.cheek} r={1.9} />
      </>
    ),
  },
  panda: {
    backdrop: "#ffc9d4",
    art: (
      <>
        <path d="M7 48Q8.6 38 24 37.4Q39.4 38 41 48Z" fill={panda.black} />
        <Both>
          <circle cx="9.8" cy="11.4" r="6.8" fill={panda.black} />
        </Both>
        <path d="M24 7.8Q42.4 8.2 42.8 25.4Q41.4 40.4 24 40.8Q6.6 40.4 5.2 25.4Q5.6 8.2 24 7.8Z" fill={panda.white} />
        {/* The black round its eyes hangs down a little at the outside. */}
        <Both>
          <ellipse cx="15.2" cy="24.6" rx="5.4" ry="6.6" fill={panda.black} transform="rotate(34 15.2 24.6)" />
          <circle cx="16.2" cy="23.8" r="3.5" fill={panda.eyeRim} />
        </Both>
        <Eyes y={23.8} gap={7.8} />
        <path d="M21 30.6Q24 28.8 27 30.6Q26.4 33.2 24 33.6Q21.6 33.2 21 30.6Z" fill={panda.nose} />
        <path d="M20 35Q22.4 37 24 34.4Q25.6 37 28 35" fill="none" stroke={panda.mouth} strokeWidth="1.4" strokeLinecap="round" />
        <Cheeks y={33.2} gap={13.2} fill={panda.cheek} r={2.6} />
      </>
    ),
  },
  kangaroo: {
    backdrop: "#d4f2e4",
    art: (
      <>
        <path d="M7 48Q6.4 33 24 31Q41.6 33 41 48Z" fill={kangaroo.fur} />
        <path d="M13.6 48Q13.6 36 24 34.6Q34.4 36 34.4 48Z" fill={kangaroo.belly} />
        {/* Its little one looks out of the pouch. */}
        <Both>
          <path d="M20.8 41Q16.8 38.4 17 33.6Q21.2 34.6 22.8 39.4Z" fill={kangaroo.shade} />
        </Both>
        <circle cx="24" cy="43" r="5.8" fill={kangaroo.fur} />
        <circle cx="21.8" cy="42" r="1" fill={EYE} />
        <circle cx="26.2" cy="42" r="1" fill={EYE} />
        <ellipse cx="24" cy="44" rx="1.2" ry="0.9" fill={kangaroo.nose} />
        <path d="M14.4 45.8Q24 48.8 33.6 45.8V48H14.4Z" fill={kangaroo.pouchRim} />
        <Both>
          <path d="M17.2 14Q9.4 10.4 9.8 0.6Q18.4 1.4 21.6 10.6Z" fill={kangaroo.fur} />
          <path d="M17 11.2Q12.8 8.6 12.6 3.4Q17 5 19 10Z" fill={kangaroo.earInside} />
        </Both>
        <path d="M24 9Q34 9.4 33.6 18.4Q32.4 32.4 24 33Q15.6 32.4 14.4 18.4Q14 9.4 24 9Z" fill={kangaroo.fur} />
        <path d="M24 18.6Q30 21 29.6 27.4Q28 32.6 24 32.8Q20 32.6 18.4 27.4Q18 21 24 18.6Z" fill={kangaroo.belly} />
        <Eyes y={18.8} gap={6} />
        <path d="M20.6 25.4Q24 23.2 27.4 25.4Q26.6 28.2 24 28.6Q21.4 28.2 20.6 25.4Z" fill={kangaroo.nose} />
        <path d="M22 30.4q2 1.3 4 0" fill="none" stroke={kangaroo.mouth} strokeWidth="1.2" strokeLinecap="round" />
        <Cheeks y={24} gap={8.4} fill={kangaroo.cheek} r={1.8} />
      </>
    ),
  },
  penguin: {
    backdrop: "#ffe08a",
    art: (
      <>
        <path d="M5.4 48Q6 32 24 31Q42 32 42.6 48Z" fill={penguin.body} />
        <path d="M13 48Q13.6 37 24 36.4Q34.4 37 35 48Z" fill={penguin.belly} />
        <path d="M24 4.4Q41 5 41.4 22.4Q40.8 38.6 24 39Q7.2 38.6 6.6 22.4Q7 5 24 4.4Z" fill={penguin.body} />
        {/* The white of its face comes to a point between its eyes. */}
        <path d="M24 17.6Q20 9.8 13.6 14.6Q9 20.4 12.4 28.8Q16 36.4 24 36.6Q32 36.4 35.6 28.8Q39 20.4 34.4 14.6Q28 9.8 24 17.6Z" fill={penguin.belly} />
        <Eyes y={21.4} gap={6.8} />
        <path d="M18.6 26.2Q24 22.4 29.4 26.2Q27.4 31.4 24 31.8Q20.6 31.4 18.6 26.2Z" fill={penguin.beak} />
        <path d="M19.4 26.8Q24 28.6 28.6 26.8" fill="none" stroke="#e0852a" strokeWidth="1.2" strokeLinecap="round" />
        <Cheeks y={28} gap={10} fill={penguin.cheek} />
      </>
    ),
  },
};

/** One of them on its own colour, in a picture of 48 by 48. */
export function AnimalArt({ animal }: { animal: HedgeAnimal }) {
  const { backdrop, art } = ANIMAL_HEADS[animal];
  return (
    <>
      <circle cx="24" cy="24" r="24" fill={backdrop} />
      {art}
    </>
  );
}
