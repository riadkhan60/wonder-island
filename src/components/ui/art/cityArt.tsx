import { ORDER_SIGNS, outlinePath, waySign, type Outline } from "@/game/world/city/signs";
import { CLOCKWORK } from "../../canvas/world/clockworkModel";
import { BRASS, COPPER, COURT_PAINT, ENAMEL, GEAR_PAINT, GLASSWARE, GROWTH, LIFT_LIGHT, PAVING, RACE, RACERS, RACER_TRIM, ROBOT_PAINT, SORT_PAINT, SPARK_PAINT, STEEL, WALL, WATER } from "../../canvas/worlds/city/palette";

/**
 * Cogwheel City's pictures: what stands for its six games, its job, and the
 * city itself. They are drawn in the colours of the 3D models, with the same
 * arrows as the cards and the gears have, on the 48 by 48 page of every other
 * picture, and joined to the rest in Stickers.tsx.
 */

const EYE = "#3b2a33";
const MILO = { fur: "#fff7ec", rim: "#f4e4d2", ear: "#ffb3c6", cheek: "#ff9db6" } as const;

/** The edge of a gear round (0, 0), with so many teeth that reach out to `tip`. */
export function cogPath(teeth: number, tip: number, root = tip * 0.8, turn = 0): string {
  const step = (Math.PI * 2) / teeth;
  const at = (radius: number, angle: number) => `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
  const corners = Array.from({ length: teeth }, (_, i) => turn + i * step).flatMap((a) => [at(root, a - step * 0.32), at(tip, a - step * 0.18), at(tip, a + step * 0.18), at(root, a + step * 0.32)]);
  return `M${corners.join("L")}Z`;
}

/** A gear with its middle at (x, y). */
function Cog({ x, y, size, teeth = 8, turn = 0, face = BRASS.light, side = BRASS.dark, hole = "#fff" }: { x: number; y: number; size: number; teeth?: number; turn?: number; face?: string; side?: string; hole?: string }) {
  const path = cogPath(teeth, size, size * (teeth > 9 ? 0.83 : 0.76), turn);
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={path} fill={side} transform={`translate(0 ${(size * 0.11).toFixed(2)})`} />
      <path d={path} fill={face} stroke={face} strokeWidth={size * 0.06} strokeLinejoin="round" />
      <circle r={size * 0.26} fill={hole} stroke={side} strokeWidth={size * 0.1} />
    </g>
  );
}

/** A little brass cog on its own, for beside a star, a gem or a music box. */
export const LittleCog = (props: { x: number; y: number; size: number; face?: string; side?: string }) => <Cog {...props} />;

/** The outlines of a sign round (0, 0), so wide. */
export const Sign = ({ of, size, fill }: { of: readonly Outline[]; size: number; fill: string }) => <path d={outlinePath(of, size)} fill={fill} transform={`translate(${-size / 2} ${-size / 2})`} />;

/** Two round eyes that look somewhere, as the machines of the city have. */
const RoundEyes = ({ x, y, gap, r, look = [0, 0], fill, ink }: { x: number; y: number; gap: number; r: number; look?: readonly [number, number]; fill: string; ink: string }) => (
  <>
    {[-1, 1].map((side) => (
      <g key={side}>
        <circle cx={x + side * gap} cy={y} r={r} fill={fill} />
        <circle cx={x + side * gap + look[0]} cy={y + look[1]} r={r * 0.56} fill={ink} />
        <circle cx={x + side * gap + look[0] + r * 0.2} cy={y + look[1] - r * 0.22} r={r * 0.18} fill="#fff" />
      </g>
    ))}
  </>
);

/** Milo in his red hover racer, hopping over the canal. The Hover Cup. */
export function HoverHop() {
  return (
    <>
      <path d="M12 36H36L33 48H15Z" fill={WATER.shallow} />
      <path d="M17 41.5q2.6-1.8 5.2 0M26 44.5q2.6-1.8 5.2 0" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M0 35H13L16 48H0Z" fill={RACE.road} />
      <path d="M48 35H35L32 48H48Z" fill={RACE.road} />
      <path d="M0 35H13L13.9 39M48 35H35L34.1 39" fill="none" stroke={RACE.edge} strokeWidth="2.2" />
      <path d="M2.5 42.5h7M38.5 42.5h7" stroke={RACE.dash} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4.5 30.5Q22 34 42 29.5" fill="none" stroke={LIFT_LIGHT.calm} strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 4" />
      <g transform="translate(24.5 21) rotate(-9)">
        <ellipse cx="0" cy="6.5" rx="13" ry="3" fill={LIFT_LIGHT.calm} opacity="0.75" />
        {/* The key at its back, like everything clever here. */}
        <path d="M-15.5-2.5h-3" stroke={BRASS.dark} strokeWidth="1.8" />
        <circle cx="-19.5" cy="-5" r="2.1" fill="none" stroke={BRASS.mid} strokeWidth="1.7" />
        <circle cx="-19.5" cy="0" r="2.1" fill="none" stroke={BRASS.mid} strokeWidth="1.7" />
        {/* Milo, his ears flying behind him. */}
        <ellipse cx="-8.5" cy="-14.5" rx="2" ry="6" fill={MILO.fur} stroke={MILO.rim} strokeWidth="0.8" transform="rotate(-62 -8.5 -14.5)" />
        <ellipse cx="-6.8" cy="-17.3" rx="2" ry="6" fill={MILO.fur} stroke={MILO.rim} strokeWidth="0.8" transform="rotate(-46 -6.8 -17.3)" />
        <ellipse cx="-6.8" cy="-17.3" rx="0.9" ry="4" fill={MILO.ear} transform="rotate(-46 -6.8 -17.3)" />
        <path d="M-5.5-9.5 -13-10.5-12-7Z" fill="#ff7a66" stroke="#ff7a66" strokeWidth="1" strokeLinejoin="round" />
        <circle cx="-1" cy="-12.5" r="5.6" fill={MILO.fur} stroke={MILO.rim} strokeWidth="0.8" />
        <circle cx="1.5" cy="-13" r="1.25" fill={EYE} />
        <circle cx="1.9" cy="-13.4" r="0.45" fill="#fff" />
        <circle cx="2.6" cy="-10.3" r="1.3" fill={MILO.cheek} opacity="0.8" />
        <path d="M5-6.5 8-10.5" stroke={RACER_TRIM.grip} strokeWidth="1.7" strokeLinecap="round" />
        <path d="M-14.5 1Q-14.5-6.5-7-6.5H5Q13.5-6.5 15.5 1Z" fill={RACERS.milo.color} />
        <path d="M-10.5-4.5H4.5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
        <circle cx="11.5" cy="-2.3" r="1.7" fill={RACER_TRIM.lamp} />
        <rect x="-17" y="-0.5" width="34" height="5.2" rx="2.6" fill={RACER_TRIM.ring} stroke={RACERS.milo.dark} strokeWidth="1.1" />
      </g>
    </>
  );
}

/** A robot, and the row of cards that tells it the way. Robot Orders. */
export function RobotCards() {
  const { tock, face, eye, lamp } = ROBOT_PAINT;
  return (
    <>
      <ellipse cx="24" cy="31.5" rx="12" ry="1.7" fill="#1d2a55" opacity="0.12" />
      <path d="M24 5V2.6" stroke={STEEL.dark} strokeWidth="1.6" />
      <circle cx="24" cy="2.7" r="2.1" fill={lamp} stroke={tock.dark} strokeWidth="1" />
      <rect x="9.5" y="21.5" width="6" height="9.5" rx="2.6" fill={STEEL.dark} />
      <rect x="32.5" y="21.5" width="6" height="9.5" rx="2.6" fill={STEEL.dark} />
      <path d="M12 16.5q-4 1.5-4.5 5M36 16.5q4 1.5 4.5 5" fill="none" stroke={STEEL.mid} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="11.5" y="5" width="25" height="24.5" rx="8" fill={tock.coat} />
      <path d="M11.5 21.5V23.5a6.5 6.5 0 0 0 6.5 6h12a6.5 6.5 0 0 0 6.5-6v-2Z" fill={tock.dark} />
      <rect x="14.5" y="8" width="19" height="13" rx="5.5" fill={face} />
      <RoundEyes x={24} y={13} gap={4.3} r={2.5} fill={eye} ink={eye} />
      <path d="M21 17.2q3 2.6 6 0" fill="none" stroke={eye} strokeWidth="1.5" strokeLinecap="round" />
      {(["forward", "right", "forward"] as const).map((card, i) => (
        <g key={i} transform={`translate(${9.5 + i * 14.5} 39.7)`}>
          <rect x="-6.3" y="-6.3" width="12.6" height="12.6" rx="3" fill={i === 0 ? BRASS.light : "#fff"} stroke={i === 0 ? BRASS.dark : "#7d8cc4"} strokeWidth="1.3" />
          <Sign of={ORDER_SIGNS[card]} size={9.4} fill="#22404d" />
        </g>
      ))}
    </>
  );
}

/** Three gears in a row, each with the way it turns. Gear Train. */
export function ThreeGears() {
  const plate = (x: number, y: number, way: 1 | -1, size: number) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r={size * 0.62} fill="#22404d" />
      <Sign of={waySign(way)} size={size} fill="#fff" />
    </g>
  );
  return (
    <>
      <Cog x={14} y={31.5} size={12.5} teeth={12} face={GEAR_PAINT[12].face} side={GEAR_PAINT[12].side} />
      <Cog x={29.3} y={16.8} size={10.3} teeth={8} turn={0.1} face={GEAR_PAINT[8].face} side={GEAR_PAINT[8].side} />
      <Cog x={37.4} y={35} size={10} teeth={10} turn={0.2} face={GEAR_PAINT[32].face} side={GEAR_PAINT[32].side} />
      {plate(14, 31.5, 1, 8.6)}
      {plate(29.3, 16.8, -1, 7.6)}
      {plate(37.4, 35, 1, 7.6)}
    </>
  );
}

/** A spark on its way round, past a lamp that shines, and home to the battery. Bright Sparks. */
export function SparkLoop() {
  const { wire, lit, shine, spark, child, plusEnd, ink } = SPARK_PAINT;
  return (
    <>
      <rect x="2.5" y="4.5" width="43" height="39.5" rx="5" fill="#1f3f73" stroke={COPPER.mid} strokeWidth="2.6" />
      <path d="M10 27V36.5H38.5V16H10V27" fill="none" stroke={wire} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M33 36.5H38.5V16H10V24" fill="none" stroke={lit} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="24" cy="15.5" r="10.5" fill={shine} opacity="0.35" />
      {[-90, -45, 0, 180, 225].map((degrees) => (
        <path key={degrees} d="M9.5 0h2.8" stroke={shine} strokeWidth="1.7" strokeLinecap="round" transform={`translate(24 15) rotate(${degrees})`} />
      ))}
      <path d="M20.5 20.5Q16.5 17.5 17 13.8Q18 8 24 8T31 13.8Q31.5 17.5 27.5 20.5Z" fill={shine} />
      <rect x="20.7" y="20" width="6.6" height="3.6" rx="1.2" fill={BRASS.mid} />
      {/* A link in its gap, and the spark that has just come to it. */}
      <rect x="7.5" y="27" width="5" height="8" rx="2" fill={child} />
      <path d="M10 18.8 11.7 22.3 15.2 24 11.7 25.7 10 29.2 8.3 25.7 4.8 24 8.3 22.3Z" fill={spark} />
      <rect x="15.5" y="32.7" width="17" height="7.6" rx="2.2" fill={ENAMEL.red} />
      <path d="M26 32.7h4.3a2.2 2.2 0 0 1 2.2 2.2v3.2a2.2 2.2 0 0 1-2.2 2.2H26Z" fill={plusEnd} />
      <path d="M27.4 36.5h3.6M29.2 34.7v3.6" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M18.2 36.5h3.4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** The lantern's light goes up to a mirror, and round the corner to a flower that has just woken. Bounce the Beam. */
export function MirrorBeam() {
  const { petals, heart, cheek, ink, silver, rail, lens } = COURT_PAINT;
  return (
    <>
      <rect x="2.5" y="4" width="43" height="40" rx="5" fill={PAVING.court[0]} stroke={PAVING.courtEdge} strokeWidth="2.4" />
      <path d="M12 36.5 23 13.5 36 30" fill="none" stroke="#ffc04d" strokeWidth="6" strokeLinejoin="round" opacity="0.45" />
      <path d="M12 36.5 23 13.5 36 30" fill="none" stroke="#fff0c2" strokeWidth="2.6" strokeLinejoin="round" />
      <g transform="translate(23.3 11.5) rotate(4)">
        <rect x="-10" y="-3" width="20" height="4.6" rx="1.5" fill={silver} stroke={rail} strokeWidth="1.5" />
        <path d="M-5.5 0.7l2-2.8M-2 .7l2-2.8" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <g transform="translate(10.5 38) rotate(-64)">
        <rect x="-6.5" y="-4" width="10" height="8" rx="2.5" fill={BRASS.mid} />
        <path d="M3-4.5 6.5-5.5v11L3 4.5Z" fill={ENAMEL.red} />
        <ellipse cx="6.6" cy="0" rx="1.2" ry="4.8" fill={lens} />
        <path d="M-3.5-4v8" stroke={COPPER.dark} strokeWidth="1.5" />
      </g>
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx="36" cy="25.3" rx="3.1" ry="4.3" fill={petals[0]} transform={`rotate(${i * 45} 36 32)`} />
      ))}
      <circle cx="36" cy="32" r="5.4" fill={heart} />
      <circle cx="34" cy="31.2" r="0.9" fill={ink} />
      <circle cx="38" cy="31.2" r="0.9" fill={ink} />
      <circle cx="32.7" cy="33.3" r="0.9" fill={cheek} />
      <circle cx="39.3" cy="33.3" r="0.9" fill={cheek} />
      <path d="M34.3 33.5q1.7 1.7 3.4 0" fill="none" stroke={ink} strokeWidth="1" strokeLinecap="round" />
    </>
  );
}

/** The machine with its two boxes: round things to the left, the others to the right. The Sorting Machine. */
export function TwoBoxes() {
  const { toys, coat, boxes, inside, head, eye, pupil, sign, ink, body } = SORT_PAINT;
  return (
    <>
      <rect x="4" y="2.5" width="15" height="12" rx="1.8" fill={sign} stroke={COPPER.mid} strokeWidth="1.8" />
      <circle cx="11.5" cy="8.5" r="3.7" fill={ink} />
      <rect x="19" y="20" width="10" height="24" rx="3" fill={body} />
      <path d="M24 6V3.5" stroke={COPPER.mid} strokeWidth="1.6" />
      <circle cx="24" cy="3.7" r="1.9" fill={BRASS.light} stroke={BRASS.dark} strokeWidth="0.8" />
      <rect x="15.5" y="6" width="17" height="15.5" rx="5" fill={head} />
      <RoundEyes x={24} y={12.5} gap={3.9} r={3.5} look={[-0.9, 0.9]} fill={eye} ink={pupil} />
      <path d="M21.3 17.7q2.7 2 5.4 0" fill="none" stroke={pupil} strokeWidth="1.3" strokeLinecap="round" />
      {/* What is in the boxes, and then their fronts. */}
      <path d="M2.5 29.5H21.5V37H2.5ZM26.5 29.5H45.5V37H26.5Z" fill={inside} />
      <circle cx="12" cy="27.5" r="7" fill={toys[0]} />
      <path d="M5.6 24.7Q12 28 18.4 24.7M5.3 29.5Q12 33 18.7 29.5" fill="none" stroke={coat} strokeWidth="2.2" />
      <rect x="29" y="21.5" width="12" height="12" rx="2" fill={toys[1]} />
      <circle cx="32" cy="24.7" r="1.3" fill={coat} />
      <circle cx="37" cy="24.2" r="1.3" fill={coat} />
      <circle cx="34.7" cy="28.2" r="1.3" fill={coat} />
      <circle cx="38.8" cy="28.7" r="1.3" fill={coat} />
      <rect x="1.5" y="32" width="21" height="13" rx="2.2" fill={boxes.yes} />
      <rect x="25.5" y="32" width="21" height="13" rx="2.2" fill={boxes.no} />
      <path d="M4 34.5H20M28 34.5H44" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
    </>
  );
}

/** A little clockwork robot, wound up with the key in its back and waving. */
export function WoundRobot() {
  const { face, eye, lit, smile, hand, key, joint, foot, plate, plateDark } = CLOCKWORK;
  const coat = "#ff9d5c";
  return (
    <>
      <ellipse cx="25" cy="43" rx="15" ry="4" fill={plateDark} />
      <ellipse cx="25" cy="41.6" rx="15" ry="4" fill={plate} />
      {/* The key, with the turn it is given. */}
      <path d="M14 27.5H8" stroke={key} strokeWidth="2.2" />
      <ellipse cx="6" cy="23.7" rx="2.3" ry="3.2" fill="none" stroke={key} strokeWidth="2" />
      <ellipse cx="6" cy="31.3" rx="2.3" ry="3.2" fill="none" stroke={key} strokeWidth="2" />
      <g transform="translate(7.2 13)">
        <Sign of={waySign(1)} size={12.5} fill="#3f8fe8" />
      </g>
      <path d="M20.5 34v6M29.5 34v6" stroke={joint} strokeWidth="3.2" />
      <path d="M17 41.5q0-3 3.5-3t3.5 3ZM26 41.5q0-3 3.5-3t3.5 3Z" fill={foot} />
      <path d="M34.5 25.5Q40 23 40.5 15" fill="none" stroke={joint} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="40.5" cy="12.5" r="3.3" fill={hand} />
      <path d="M15 27.5Q11.5 31 14.5 34.5" fill="none" stroke={joint} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="15" cy="35" r="2.8" fill={hand} />
      <path d="M15.5 24.5Q15 36.5 25 36.5T34.5 24.5Z" fill={coat} />
      <path d="M25 8V4.5" stroke={joint} strokeWidth="1.5" />
      <circle cx="25" cy="4.5" r="2.3" fill={lit} stroke={key} strokeWidth="1" />
      <path d="M14.5 22.5Q13 8 25 8T35.5 22.5Q35.5 24.5 33 24.5H17Q14.5 24.5 14.5 22.5Z" fill={coat} />
      <rect x="17.5" y="13" width="15" height="9.5" rx="4.3" fill={face} />
      <RoundEyes x={25} y={17} gap={3.4} r={1.9} fill={eye} ink={eye} />
      <path d="M23 20q2 1.7 4 0" fill="none" stroke={smile} strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** The great copper gear behind the roofs, a house with a round window, and the glass garden: the city itself. */
export function City() {
  return (
    <>
      <Cog x={24} y={21} size={19.5} teeth={12} turn={0.13} face={COPPER.light} side={COPPER.dark} hole={COPPER.mid} />
      <path d="M0 39Q24 34 48 39V48H0Z" fill={GROWTH.leaves[1]} />
      {/* The glass garden. */}
      <path d="M27 40Q27 25 36.5 25T46 40Z" fill={GLASSWARE.body} stroke={GLASSWARE.edge} strokeWidth="1.7" />
      <path d="M36.5 25V40M28.5 33H44.5M31.8 26.8Q30 32 31.5 40M41.2 26.8Q43 32 41.5 40" fill="none" stroke={GLASSWARE.edge} strokeWidth="1.1" />
      <circle cx="36.5" cy="24" r="1.9" fill={BRASS.light} />
      {/* A house with a blue roof. */}
      <path d="M4.5 41.5 6 24.5H24L25.5 41.5Z" fill={WALL.cream} />
      <path d="M2.5 25.5 8 15.5H22L27.5 25.5Z" fill={ENAMEL.blue} />
      <path d="M2.5 25.5H27.5" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
      <circle cx="10.8" cy="32" r="3.3" fill="#86dcd4" stroke={COPPER.dark} strokeWidth="1.3" />
      <path d="M16 41.5V34.5a3.2 3.2 0 0 1 6.4 0V41.5Z" fill={ENAMEL.red} />
      <path d="M9.5 43.5 19.2 41.5 26 45.5 20 48H8Z" fill={PAVING.tiles[0]} />
    </>
  );
}
