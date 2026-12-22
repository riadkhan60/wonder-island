/**
 * Whistle Junction drawn small: the faces of its seven friends, and the
 * pictures of its fawn, its six games, its job and the railway itself, for
 * the cards and the sticker book. The same colours as in the world.
 */
import type { ReactNode } from "react";
import type { RailwayGameId } from "@/game/world/types";

const EYE = "#3b2a33";

function Eyes({ y, gap, size = 2.5 }: { y: number; gap: number; size?: number }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <g key={side}>
          <circle cx={24 + side * gap} cy={y} r={size} fill={EYE} />
          <circle cx={24 + side * gap + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
        </g>
      ))}
    </>
  );
}

function Cheeks({ y, gap }: { y: number; gap: number }) {
  return (
    <>
      <circle cx={24 - gap} cy={y} r="2.1" fill="#ff9d95" opacity="0.85" />
      <circle cx={24 + gap} cy={y} r="2.1" fill="#ff9d95" opacity="0.85" />
    </>
  );
}

const Smile = ({ y, colour = "#4a3329" }: { y: number; colour?: string }) => (
  <path d={`M21.2 ${y}q1.4 1.5 2.8 0q1.4 1.5 2.8 0`} fill="none" stroke={colour} strokeWidth="1.2" strokeLinecap="round" />
);

/** A peaked cap, its band and its badge: the ticket seller's in red, the stationmaster's in blue. */
function Cap({ y, crown, band, peak }: { y: number; crown: string; band: string; peak: string }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <path d="M12.6 0 11 -8.4Q24 -12.6 37 -8.4L35.4 0Z" fill={crown} stroke={crown} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12.4 -2.6Q24 -5.4 35.6 -2.6V1Q24 -1.8 12.4 1Z" fill={band} />
      <path d="M12.2 1Q24 -2 35.8 1Q24 6.4 12.2 1Z" fill={peak} />
      <circle cx="24" cy="-5.6" r="2" fill="#fffdf6" />
    </g>
  );
}

export const FREDDIE: ReactNode = (
  <>
    <circle cx="11.6" cy="17.6" r="4" fill="#d9c19a" />
    <circle cx="36.4" cy="17.6" r="4" fill="#d9c19a" />
    <ellipse cx="24" cy="26" rx="14.6" ry="13" fill="#f0dfbc" />
    {/* His dark mask, like a ferret's. */}
    <ellipse cx="17.2" cy="24.4" rx="5.6" ry="4.8" fill="#6b4c3c" />
    <ellipse cx="30.8" cy="24.4" rx="5.6" ry="4.8" fill="#6b4c3c" />
    <Eyes y={24.4} gap={6.6} />
    <ellipse cx="24" cy="32" rx="6.4" ry="4.8" fill="#fffaf0" />
    <ellipse cx="24" cy="29.4" rx="2.2" ry="1.6" fill="#e58a84" />
    <Smile y={32.6} />
    <Cheeks y={31.4} gap={11.4} />
    {/* His striped engine driver's cap. */}
    <path d="M10.6 16.6Q9.6 6.6 24 5.8Q38.4 6.6 37.4 16.6Q24 11.8 10.6 16.6Z" fill="#3f7fd6" />
    <path d="M15.4 8.6 14.6 14M21.2 6.4 21 12.8M26.8 6.4 27 12.8M32.6 8.6 33.4 14" stroke="#e8f0ff" strokeWidth="2" />
    <path d="M12 16.4Q24 11.6 36 16.4Q24 20.6 12 16.4Z" fill="#2f63ad" />
    <path d="M12.6 40.4Q24 44.6 35.4 40.4L34 45H14Z" fill="#dd4238" />
    <path d="M20 43h8l-4 5Z" fill="#b2312b" />
  </>
);

export const MAGGIE: ReactNode = (
  <>
    <path d="M9 48Q9.6 38 24 37.400Q38.4 38 39 48Z" fill="#272b41" />
    <path d="M15.6 48Q17 41.6 24 41.400Q31 41.6 32.4 48Z" fill="#fffdf6" />
    <ellipse cx="24" cy="26.6" rx="15.4" ry="13.8" fill="#272b41" />
    <circle cx="17.4" cy="24.6" r="5.2" fill="#fffdf6" />
    <circle cx="30.6" cy="24.6" r="5.2" fill="#fffdf6" />
    <Eyes y={24.6} gap={6.2} size={3} />
    <path d="M20.6 28.600Q24 26.8 27.4 28.600L24 35Z" fill="#5a627e" stroke="#5a627e" strokeWidth="1.2" strokeLinejoin="round" />
    <Cheeks y={31.8} gap={10.4} />
    <Cap y={16.6} crown="#cf3f3c" band="#f2bd3a" peak="#a52c2c" />
  </>
);

export const CLYDE: ReactNode = (
  <>
    <path d="M12.4 14.6 11.4 5.6 18.4 11Z" fill="#a4582c" stroke="#a4582c" strokeWidth="2" strokeLinejoin="round" />
    <path d="M35.6 14.6 36.6 5.6 29.6 11Z" fill="#a4582c" stroke="#a4582c" strokeWidth="2" strokeLinejoin="round" />
    <path d="M12.6 24Q12 12 24 12Q36 12 35.4 24Q34.8 36 31 41H17Q13.2 36 12.6 24Z" fill="#b5652f" />
    <path d="M24 15.600Q27 20 25.8 30H22.200Q21 20 24 15.600Z" fill="#fff6e4" />
    <ellipse cx="24" cy="36.6" rx="10" ry="8" fill="#fff6e4" />
    <Eyes y={25} gap={8} size={2.6} />
    <circle cx="20.4" cy="34.6" r="1.2" fill="#6b4226" />
    <circle cx="27.6" cy="34.6" r="1.2" fill="#6b4226" />
    <Smile y={38.8} />
    <Cheeks y={31} gap={11} />
    <Cap y={14.8} crown="#2a4f9e" band="#f2bd3a" peak="#1f3b78" />
  </>
);

export const PIPPA: ReactNode = (
  <>
    {/* Her quills, dark with pale tips, all round behind her head. */}
    {Array.from({ length: 15 }, (_, i) => {
      const a = Math.PI * (0.03 + (i / 14) * 0.94);
      const out = (r: number) => `${(24 - Math.cos(a) * r).toFixed(2)} ${(25 - Math.sin(a) * r).toFixed(2)}`;
      return (
        <g key={i} strokeLinecap="round">
          <path d={`M${out(12)}L${out(19)}`} stroke="#453a42" strokeWidth="3.2" />
          <path d={`M${out(18.6)}L${out(21.6)}`} stroke="#fff3dc" strokeWidth="2" />
        </g>
      );
    })}
    <circle cx="13" cy="18.6" r="3.8" fill="#7d6052" />
    <circle cx="35" cy="18.6" r="3.8" fill="#7d6052" />
    <circle cx="13" cy="18.6" r="1.9" fill="#f0b8a8" />
    <circle cx="35" cy="18.6" r="1.9" fill="#f0b8a8" />
    <ellipse cx="24" cy="28" rx="14" ry="12.6" fill="#7d6052" />
    <ellipse cx="24" cy="33.4" rx="7" ry="5.2" fill="#ffeedd" />
    <Eyes y={26.4} gap={6.4} />
    <ellipse cx="24" cy="31" rx="2.7" ry="1.9" fill="#3b2a33" />
    <Smile y={34.4} />
    <Cheeks y={32} gap={11} />
    <path d="M12.8 40.600Q24 45 35.2 40.600L34 45H14Z" fill="#ffc935" />
    <path d="M20 43h8l-4 5Z" fill="#dca01b" />
  </>
);

export const GILBERT: ReactNode = (
  <>
    <path d="M10 48Q10.4 34 24 33.600Q37.6 34 38 48Z" fill="#f0a030" />
    <path d="M13.6 48Q15 42.6 24 42.400Q33 42.6 34.4 48Z" fill="#6b4798" />
    <path d="M18.4 12Q15 5.6 19.4 4.800Q20.4 1.6 23.6 3.400Q27 1 28.2 4.800Q32.6 5.6 29.6 12Z" fill="#dd4238" stroke="#dd4238" strokeWidth="1" strokeLinejoin="round" />
    <ellipse cx="24" cy="23.6" rx="13.6" ry="13" fill="#ffc951" />
    <Eyes y={22.4} gap={6.4} />
    <path d="M19.6 26Q24 23.8 28.4 26L24 31.600Z" fill="#f08a24" stroke="#f08a24" strokeWidth="1.2" strokeLinejoin="round" />
    <ellipse cx="21.6" cy="34.4" rx="2.2" ry="3.4" fill="#dd4238" />
    <ellipse cx="26.4" cy="34.4" rx="2.2" ry="3.4" fill="#dd4238" />
    <Cheeks y={28.4} gap={9.8} />
    <path d="M18 45.400Q22 48 27.6 45" fill="none" stroke="#f2bd3a" strokeWidth="1.3" />
    <circle cx="29" cy="44.8" r="2.3" fill="#fffaf0" stroke="#f2bd3a" strokeWidth="1.2" />
  </>
);

export const ANGUS: ReactNode = (
  <>
    {[-1, 1].map((side) => (
      <g key={side} transform={side < 0 ? undefined : "translate(48 0) scale(-1 1)"}>
        <path d="M18 14Q12 13.6 8.4 9.400M9.6 10.4 3.4 9.600M10.4 10.8 4.2 14M8.6 9.6 6 4.200M9.8 10 11.4 4.2" fill="none" stroke="#e8cd94" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M14.6 18.800Q7.6 15.8 5.6 19.600Q8.8 23.4 14.4 22.600Z" fill="#6a4835" />
      </g>
    ))}
    <path d="M9 48Q9.6 40.6 24 40.400Q38.4 40.6 39 48Z" fill="#2f8f63" />
    <ellipse cx="24" cy="21.8" rx="11.4" ry="10.2" fill="#6a4835" />
    <ellipse cx="24" cy="33.6" rx="10.6" ry="9" fill="#8a6148" />
    <Eyes y={20.8} gap={6} />
    <ellipse cx="19.8" cy="31" rx="1.7" ry="2.2" fill="#4a3025" />
    <ellipse cx="28.2" cy="31" rx="1.7" ry="2.2" fill="#4a3025" />
    <Smile y={37} />
    <Cheeks y={27} gap={10.4} />
    <path d="M22 42.400h4l-2 5.200Z" fill="#4a3025" />
  </>
);

/** A deer's head: Daphne's, and, without her garland, one of her fawns'. */
function Deer({ young = false }: { young?: boolean }) {
  return (
    <>
      <path d="M14.6 17.600Q3.6 13.6 3.2 6.600Q12.6 5.8 18.8 13Z" fill="#c67d42" />
      <path d="M33.4 17.600Q44.4 13.6 44.8 6.600Q35.4 5.8 29.2 13Z" fill="#c67d42" />
      <path d="M13.6 14.800Q7 12 6 8.400Q11.8 8.6 16 13Z" fill="#f7c3b2" />
      <path d="M34.4 14.800Q41 12 42 8.400Q36.2 8.6 32 13Z" fill="#f7c3b2" />
      <ellipse cx="24" cy="24" rx="13.4" ry="12.6" fill="#d58c4e" />
      <ellipse cx="24" cy="31" rx="8" ry="6.4" fill="#fff3e0" />
      <Eyes y={23} gap={7} size={young ? 3 : 2.7} />
      {!young && <path d="M13.6 20.8 11.8 19.400M34.4 20.8 36.2 19.4" stroke={EYE} strokeWidth="1.2" strokeLinecap="round" />}
      <ellipse cx="24" cy="28.2" rx="3" ry="2.1" fill={EYE} />
      <Smile y={32} />
      <Cheeks y={28.6} gap={11} />
      {young && (
        <g fill="#fff3e0">
          <circle cx="20" cy="14.6" r="1.2" />
          <circle cx="24" cy="13.6" r="1.2" />
          <circle cx="28" cy="14.6" r="1.2" />
        </g>
      )}
    </>
  );
}

export const DAPHNE: ReactNode = (
  <>
    <path d="M14 48Q14.6 36 24 35.600Q33.4 36 34 48Z" fill="#c67d42" />
    <Deer />
    {/* Her garland of bluebells. */}
    <path d="M12.8 39.800Q24 45.4 35.2 39.8" fill="none" stroke="#4d9a44" strokeWidth="2.8" strokeLinecap="round" />
    {[14.4, 19.2, 24, 28.8, 33.6].map((x, i) => (
      <path key={x} d={`M${x} ${40.6 + [0, 1.6, 2.2, 1.6, 0][i]}l-2.3 4.600h4.600Z`} fill="#7f8ff0" stroke="#7f8ff0" strokeWidth="0.8" strokeLinejoin="round" />
    ))}
  </>
);

/** One of Daphne's fawns, curled up with white spots on its back. */
export function Fawn() {
  return (
    <>
      <ellipse cx="25" cy="39.6" rx="15.4" ry="7.6" fill="#d58c4e" />
      <ellipse cx="25" cy="43.2" rx="11" ry="4" fill="#fff3e0" />
      <g fill="#fff3e0">
        <circle cx="33.6" cy="35.8" r="1.4" />
        <circle cx="37" cy="38.6" r="1.4" />
        <circle cx="32.6" cy="39.4" r="1.2" />
      </g>
      <g transform="translate(1.5 1) scale(0.94)">
        <Deer young />
      </g>
    </>
  );
}

/** A little engine seen from the side, running to the right. (x, y) is the middle of the rail under it. */
function Engine({ x, y, size = 1, body, dark }: { x: number; y: number; size?: number; body: string; dark: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-15" y="-17" width="10" height="12" rx="1.4" fill={body} />
      <rect x="-15.8" y="-18.2" width="11.6" height="2.4" rx="1.2" fill="#fff3d6" />
      <rect x="-5.6" y="-14" width="17.6" height="9" rx="3" fill={dark} />
      <rect x="8" y="-14.4" width="6" height="9.8" rx="2.2" fill="#3a424f" />
      <path d="M9.6-14.2 9-20.600H13.400L12.8-14.200Z" fill="#2f3541" />
      <rect x="8.2" y="-22" width="6" height="2.2" rx="1.1" fill="#f2bd3a" />
      <path d="M-0.8-14a3 3 0 0 1 6 0Z" fill="#f2bd3a" />
      <rect x="-5" y="-12" width="10" height="6.6" rx="1" fill={body} />
      <rect x="-16.4" y="-6.2" width="32" height="2.6" rx="1" fill="#d8453a" />
      {[-9, 0.5, 9.6].map((wheel) => (
        <g key={wheel}>
          <circle cx={wheel} cy="-3.6" r="3.9" fill="#c9d0d9" />
          <circle cx={wheel} cy="-3.6" r="2.5" fill="#d8453a" />
        </g>
      ))}
      <path d="M-9-2.600H9.6" stroke="#e6ebf1" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

const Rail = ({ y }: { y: number }) => (
  <>
    <path d={`M7 ${y + 1.8}v2M14 ${y + 1.8}v2M21 ${y + 1.8}v2M28 ${y + 1.8}v2M35 ${y + 1.8}v2M42 ${y + 1.8}v2`} stroke="#6e4e38" strokeWidth="3.4" strokeLinecap="round" />
    <path d={`M3 ${y + 0.8}H45`} stroke="#8d95a3" strokeWidth="1.8" strokeLinecap="round" />
  </>
);

const Steam = ({ x, y }: { x: number; y: number }) => (
  <g fill="#fff" stroke="#d5e2ef" strokeWidth="0.7">
    <circle cx={x} cy={y} r="2.3" />
    <circle cx={x - 5} cy={y - 2.6} r="3.2" />
    <circle cx={x - 11.5} cy={y - 3.2} r="3.9" />
  </g>
);

function Number({ x, y, size, children, fill = "#2c3440" }: { x: number; y: number; size: number; children: ReactNode; fill?: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={fill}>
      {children}
    </text>
  );
}

/** Two engines side by side on the loop: Freddie's race. */
function EngineRace() {
  return (
    <>
      <Steam x={27} y={7.6} />
      <Engine x={19} y={27} size={0.8} body="#ffc22e" dark="#df951a" />
      <Rail y={27} />
      <Engine x={27} y={44} size={0.92} body="#7cc93f" dark="#4f9a2c" />
      <Rail y={43.4} />
    </>
  );
}

/** A coach for ten and a truck for one: Maggie's tens and ones. */
function TensAndOnes() {
  const wheel = (x: number) => <circle key={x} cx={x} cy="37.6" r="3.2" fill="#6b7482" />;
  return (
    <>
      {[8, 13, 18, 23, 28].map((x, i) => (
        <circle key={x} cx={x} cy="17" r="2.9" fill={["#ffd9a8", "#f4a988", "#b8d8ee", "#ffe9a3", "#d9b7e8"][i]} />
      ))}
      <circle cx="39.5" cy="19.8" r="2.9" fill="#f7c6cf" />
      <rect x="4" y="18.4" width="28" height="17" rx="2.4" fill="#3f7fd6" />
      <rect x="3.4" y="17.6" width="29.2" height="2.6" rx="1.3" fill="#eef3fb" />
      <Number x={18} y={32.6} size={12.5} fill="#fff">
        10
      </Number>
      <rect x="34.5" y="21.6" width="10" height="13.8" rx="2" fill="#ffc935" />
      <Number x={39.5} y={32.2} size={10.5} fill="#5a3a12">
        1
      </Number>
      {[9.5, 26.5, 37, 42].map(wheel)}
      <path d="M31.6 34.400h3.4" stroke="#3a424f" strokeWidth="2" />
      <Rail y={40} />
    </>
  );
}

/** An engine stopped at 30 on the numbers beside the line: Clyde's game. */
function StopAtTheNumber() {
  return (
    <>
      <Engine x={24} y={26} size={0.95} body="#7cc93f" dark="#4f9a2c" />
      <Rail y={25.4} />
      {[
        [8.5, "20"],
        [24, "30"],
        [39.5, "40"],
      ].map(([x, text]) => (
        <g key={text}>
          <rect x={+x - 6.4} y="32.5" width="12.8" height="11.5" rx="2" fill={text === "30" ? "#ffd43b" : "#fffdf6"} stroke="#1f6b4a" strokeWidth="1.5" />
          <Number x={+x} y={41.7} size={8.6}>
            {text}
          </Number>
        </g>
      ))}
    </>
  );
}

/** Two trucks of crates, six and four, coming together to make ten: Pippa's yard. */
function TenTruckYard() {
  const crates = (x: number, y: number, count: number, wide: number) =>
    Array.from({ length: count }, (_, i) => (
      <rect key={`${x}-${i}`} x={x + (i % wide) * 5.4} y={y - Math.floor(i / wide) * 5.4} width="5" height="5" rx="0.8" fill="#f0c37d" stroke="#cf9a52" strokeWidth="0.8" />
    ));
  const truck = (x: number, body: string) => (
    <>
      <rect x={x} y="30.4" width="19" height="6" rx="1.4" fill={body} />
      <circle cx={x + 4.5} cy="38" r="2.8" fill="#6b7482" />
      <circle cx={x + 14.5} cy="38" r="2.8" fill="#6b7482" />
    </>
  );
  return (
    <>
      <Number x={24} y={14.6} size={13}>
        10
      </Number>
      {crates(5.6, 25, 6, 3)}
      {crates(29, 25, 4, 2)}
      {truck(4, "#3f86c9")}
      {truck(25, "#dd4238")}
      <path d="M22.6 35h3" stroke="#3a424f" strokeWidth="2" />
      <Rail y={40} />
    </>
  );
}

/** The station clock at three o'clock, its short hand red and its long hand blue: Gilbert's game. */
function StationClock() {
  return (
    <>
      <path d="M12 14 24 3.6 36 14Z" fill="#1f6b4a" stroke="#1f6b4a" strokeWidth="2" strokeLinejoin="round" />
      <rect x="12.5" y="13" width="23" height="33" fill="#c26a4e" />
      <circle cx="24" cy="25" r="14" fill="#fffaf0" stroke="#f2bd3a" strokeWidth="2.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={24 + Math.sin(a) * 11} cy={25 - Math.cos(a) * 11} r={i % 3 ? 0.7 : 1.3} fill="#2c3440" />;
      })}
      <path d="M24 25V16.4" stroke="#2f6fd0" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 25H30" stroke="#dd4238" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="24" cy="25" r="1.8" fill="#f2bd3a" />
    </>
  );
}

/** A line that forks, an arrow laid at the points, and a parcel at the end: Angus's plan. */
function RoutePlan() {
  return (
    <>
      <path d="M24 46V30Q24 22 14 18V6M24 30Q24 22 34 18V6" fill="none" stroke="#6e4e38" strokeWidth="6.4" strokeLinecap="round" strokeDasharray="2.2 2.2" />
      <path d="M24 46V30Q24 22 14 18V6M24 30Q24 22 34 18V6" fill="none" stroke="#c9d0d9" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M27.6 24.6 36.2 21.4 34.6 30.4 32.4 28.2 26.8 33.6 23.8 30.6 29.6 25.800Z" fill="#fff" stroke="#1f6b4a" strokeWidth="1.8" strokeLinejoin="round" transform="rotate(-24 30 27)" />
      <rect x="27.6" y="3" width="13" height="10.6" rx="1.6" fill="#ff7fb0" />
      <path d="M34.1 3V13.600M27.6 8.300H40.6" stroke="#f2bd3a" strokeWidth="2.2" />
      <circle cx="14" cy="6.6" r="4.4" fill="#fffdf6" stroke="#1f6b4a" strokeWidth="1.5" />
      <Number x={14} y={9.2} size={7}>
        1
      </Number>
    </>
  );
}

export const RAILWAY_GAME_ART: Record<RailwayGameId, ReactNode> = {
  steaming: <EngineRace />,
  coupling: <TensAndOnes />,
  stopping: <StopAtTheNumber />,
  shunting: <TenTruckYard />,
  chiming: <StationClock />,
  routing: <RoutePlan />,
};

/** Milo's green engine puffing past the hill with the tunnel. */
export function Junction() {
  return (
    <>
      <path d="M22 35Q24 13 38 13Q47 14 47 35Z" fill="#6cb54f" />
      <path d="M31 35V28a6.5 6.5 0 0 1 13 0V35Z" fill="#4a4048" stroke="#d0c5b2" strokeWidth="2.2" />
      <Steam x={24.6} y={12.4} />
      <Engine x={17} y={37.6} size={0.98} body="#7cc93f" dark="#4f9a2c" />
      <Rail y={37.6} />
    </>
  );
}

/** A brass bell on its post, polished till it shines. */
export function ShinyBell() {
  return (
    <>
      <path d="M8 45V9.500H34" fill="none" stroke="#1f6b4a" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 18 16.5 9.5" stroke="#1f6b4a" strokeWidth="2.4" />
      <path d="M27 10v4" stroke="#c8902a" strokeWidth="2.6" />
      <path d="M27 13.600Q35.4 14 35.8 24Q36 31.6 39.6 35H14.400Q18 31.6 18.2 24Q18.6 14 27 13.600Z" fill="#f2bd3a" stroke="#c8902a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M22.4 18.600Q20.8 22 20.9 28" fill="none" stroke="#fff6cf" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="27" cy="38" r="3" fill="#c8902a" />
      <path d="M41.5 12.500l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3-3.3-1.2 3.3-1.200Z" fill="#fff" />
    </>
  );
}

/** A singing sleeper, tied at its ends, for the railway's music box. */
export function LittleSleeper({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-18)`}>
      <rect x="-6.5" y="-2.2" width="13" height="4.4" rx="1.4" fill="#8e5f39" />
      <path d="M-4-2.200v4.400M4-2.200v4.4" stroke="#f2bd3a" strokeWidth="1.2" />
    </g>
  );
}
