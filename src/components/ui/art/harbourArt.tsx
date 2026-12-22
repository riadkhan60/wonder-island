/**
 * The little pictures of Puffin Harbour: a puffling, what each of its six
 * games is played with, a mended net, a glass float, and the harbour itself.
 * Each fills a 48 by 48 sticker; `Stickers.tsx` puts them with the rest.
 */

const NAVY = "#24405f";

/** A gentle sea across the foot of a sticker. */
function Sea({ y = 34 }: { y?: number }) {
  return (
    <>
      <path d={`M2.5 ${y}q3.6-2.6 7.2 0t7.2 0 7.2 0 7.2 0 7.2 0 7 0Q43 46.5 24 46.5T2.5 ${y}Z`} fill="#2f9fc4" />
      <path d={`M9 ${y + 5}q3 -2 6 0t6 0M27 ${y + 6.5}q3 -2 6 0t6 0`} fill="none" stroke="#bfeaf5" strokeWidth="1.5" strokeLinecap="round" />
    </>
  );
}

/** A little boat side on, with a pennant in its own colour. */
function LittleBoat({ x, y, size = 1, fill }: { x: number; y: number; size?: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M0-3V-20" stroke="#8a5a33" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M1.2-20 13-15.5 1.2-11Z" fill={fill} stroke={fill} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M-14-4H15Q13 6 6 7H-8Q-13 6-14-4Z" fill={fill} />
      <path d="M-14.5-4H15.5" stroke="#fff7ea" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function PufflingArt() {
  return (
    <>
      <path d="M14 43.5q3-2.5 6 0M28 43.5q3-2.5 6 0" fill="none" stroke="#f58a3c" strokeWidth="3" strokeLinecap="round" />
      <path d="M8.5 27Q5 33 9 37.5L14 33ZM39.5 27Q43 33 39 37.5L34 33Z" fill="#646a7c" stroke="#646a7c" strokeWidth="1.5" strokeLinejoin="round" />
      <ellipse cx="24" cy="26.5" rx="16" ry="17" fill="#7b8194" />
      <path d="M20 10.5 18.5 5.5M24 9.5V4M28 10.5 29.5 5.5" stroke="#7b8194" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="24" cy="35" rx="10.5" ry="8.3" fill="#f1eee8" />
      <ellipse cx="24" cy="21.5" rx="12.2" ry="8.8" fill="#e9e6e2" />
      <circle cx="17.5" cy="20.5" r="2.6" fill="#3b2a33" />
      <circle cx="30.5" cy="20.5" r="2.6" fill="#3b2a33" />
      <circle cx="18.4" cy="19.6" r="0.9" fill="#fff" />
      <circle cx="31.4" cy="19.6" r="0.9" fill="#fff" />
      <circle cx="14.2" cy="25.5" r="2" fill="#ffb0a8" />
      <circle cx="33.8" cy="25.5" r="2" fill="#ffb0a8" />
      <path d="M20.8 22.5Q24 19.8 27.2 22.5L24 29.5Z" fill="#6d7f96" />
      <path d="M22.3 26h3.4L24 29.8Z" fill="#f58a3c" />
    </>
  );
}

/** Harbour Regatta: Milo's orange boat coming round buoy number one. */
export function RegattaArt() {
  return (
    <>
      <LittleBoat x={29} y={31} fill="#ff8a3c" />
      <Sea y={36} />
      <path d="M11 24v-2" stroke={NAVY} strokeWidth="2" />
      <path d="M4.5 38Q6 29 11 26.5Q16 29 17.5 38Z" fill="#ff5f45" />
      <path d="M5.6 34h10.8" stroke="#fff" strokeWidth="2.6" />
      <circle cx="11" cy="15.5" r="7.5" fill="#fff" stroke={NAVY} strokeWidth="2.2" />
      <path d="M9 13.5 11.4 11.5V19.5" fill="none" stroke={NAVY} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** Captain's Compass: a chart in squares, with a compass on it. */
export function CompassArt() {
  return (
    <>
      <path d="M5 11 17 7.5 31 11 43 7.5V37L31 40.5 17 37 5 40.5Z" fill="#fbf1d8" stroke="#d3b685" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M17 7.5V37M31 11V40.5M5 21 17 17.3 31 21 43 17.3M5 31 17 27.3 31 31 43 27.3" fill="none" stroke="#7fb9cd" strokeWidth="1.5" />
      <circle cx="28" cy="27.5" r="12.5" fill="#fff" stroke={NAVY} strokeWidth="2.6" />
      <path d="M28 17.5 31.3 27.5H24.7Z" fill="#ef4f43" stroke="#ef4f43" strokeWidth="1" strokeLinejoin="round" />
      <path d="M28 37.5 31.3 27.5H24.7Z" fill="#9fb3c8" stroke="#9fb3c8" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="28" cy="27.5" r="1.9" fill={NAVY} />
      <path d="M18.5 27.5h2M35.5 27.5h2" stroke={NAVY} strokeWidth="1.8" strokeLinecap="round" />
    </>
  );
}

/** Harbour Shop: three play coins, for a loaf of bread. */
export function ShopArt() {
  const coins = [
    { x: 13, y: 34, r: 9.5, face: "#9cc6ee", rim: "#5587bd", mark: "M15.2 30.2H11.6L11.2 33.4Q15.6 32.4 15.4 35.4Q15 38.2 11 37.6" },
    { x: 34, y: 35.5, r: 8.2, face: "#8fd0b4", rim: "#4f9c80", mark: "M31.6 33.6Q32.4 31.2 34.6 31.8Q37 33 34.2 36L31.8 38.8H36.6" },
  ];
  return (
    <>
      <path d="M8 21Q6 9.5 24 9Q42 9.5 40 21Q40 24.5 36 24.5H12Q8 24.5 8 21Z" fill="#d9964a" />
      <path d="M15 12.5 18.5 19M23 10.5 26.5 17.5M31 11.5 34.5 18.5" stroke="#f6d9a0" strokeWidth="3" strokeLinecap="round" />
      {coins.map(({ x, y, r, face, rim, mark }) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} fill={rim} />
          <circle cx={x} cy={y - 0.6} r={r - 2} fill={face} />
          <path d={mark} fill="none" stroke={NAVY} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
    </>
  );
}

function Crate({ x, y, size = 10, fill = "#d9a657", dark = "#a8763a" }: { x: number; y: number; size?: number; fill?: string; dark?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={size} height={size * 0.86} rx="1" fill={dark} />
      {[0.04, 0.33, 0.62].map((at) => (
        <rect key={at} x={x} y={y + size * at} width={size} height={size * 0.2} rx="0.5" fill={fill} />
      ))}
    </g>
  );
}

/** Fair Shares: two boats, each with the same two crates. */
export function SharesArt() {
  return (
    <>
      {[4, 26].map((x, i) => (
        <g key={x}>
          <Crate x={x + 1} y={16} size={8} />
          <Crate x={x + 9.5} y={16} size={8} />
          <path d={`M${x - 1.5} 22.5H${x + 20}Q${x + 18} 34 ${x + 13} 34H${x + 4.5}Q${x} 34 ${x - 1.5} 22.5Z`} fill={i ? "#f4c431" : "#4fb8c9"} />
          <path d={`M${x - 1.5} 23H${x + 20}`} stroke="#fff7ea" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ))}
      <Sea y={33.5} />
      <path d="M21.5 9.5h5M21.5 12.8h5" stroke={NAVY} strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Measure the Berth: a boat with a row of crates just as long. */
export function BerthArt() {
  return (
    <>
      <path d="M5.5 14.5H43Q41 25.5 34 25.5H9.5Q6 25 5.5 14.5Z" fill="#4fb8c9" />
      <path d="M5.5 14.5H43" stroke="#fff7ea" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="6" width="9" height="7.5" rx="1" fill="#fff" />
      <rect x="8" y="4.5" width="11" height="2.6" rx="1.2" fill={NAVY} />
      <path d="M2.5 29.5H45.5V44.5H2.5Z" fill="#b98f5a" />
      <path d="M2.5 29.5H45.5" stroke="#8a6439" strokeWidth="2.4" />
      {[5, 14.5, 24, 33.5].map((x) => (
        <Crate key={x} x={x} y={32} size={9} />
      ))}
      <path d="M4.3 19V31M43.6 19V31" stroke="#ef4f43" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Tally the Catch: a tally of five on a board, with a biscuit shaped like a fish. */
export function TallyArt() {
  return (
    <>
      <rect x="4" y="6" width="40" height="36" rx="4" fill="#8a5a33" />
      <rect x="7" y="9" width="34" height="30" rx="2" fill="#33545a" />
      <path d="M12 13.5v10M17.5 13.5v10M23 13.5v10M28.5 13.5v10M9.5 21.5 31.5 14.5" stroke="#fdf9ee" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17 32.5Q23 26.5 32 28.5Q37.5 30 38 32.5Q37.5 35 32 36.5Q23 38.5 17 32.5Z" fill="#e2a75a" />
      <path d="M19.5 32.5 11 27.8Q12.5 32.5 11 37.2Z" fill="#e2a75a" stroke="#e2a75a" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="33" cy="31.5" r="1.2" fill="#6d4426" />
      <path d="M26.5 30v0M26.5 34.5v0M23.5 32.3v0" stroke="#fff1d0" strokeWidth="1.9" strokeLinecap="round" />
    </>
  );
}

/** What comes ashore, as on Flora's board: a biscuit shaped like a fish, a shell, or a sprig of seaweed. */
export function CatchArt({ item }: { item: "biscuit" | "shell" | "weed" }) {
  if (item === "biscuit") {
    return (
      <>
        <path d="M14 24Q22 12 34 15.5Q43.5 19 45 24Q43.5 29 34 32.5Q22 36 14 24Z" fill="#e2a75a" stroke="#b9803a" strokeWidth="1.6" />
        <path d="M17.5 24 4.5 14.500Q7 24 4.5 33.500Z" fill="#e2a75a" stroke="#b9803a" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="36.5" cy="21.5" r="2" fill="#6d4426" />
        <path d="M36.5 27.500q2.6.8 4.4-1.2" fill="none" stroke="#6d4426" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M22 21v.1M22 27v.1M28 20v.1M28 28v.1M25 24v.1" stroke="#fff1d0" strokeWidth="2.8" strokeLinecap="round" />
      </>
    );
  }
  if (item === "shell") {
    return (
      <>
        <path d="M24 42 6 21Q6 8.5 24 7Q42 8.5 42 21Z" fill="#ff9d8a" stroke="#d96f5c" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M24 40V9.500M22.5 39 13 12M25.5 39 35 12M21 37 8.5 19.500M27 37 39.5 19.5" stroke="#ffd9cf" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M17 39.500h14l-2.5 4.500h-9Z" fill="#ff9d8a" stroke="#d96f5c" strokeWidth="1.6" strokeLinejoin="round" />
      </>
    );
  }
  return (
    <>
      <path d="M24 42Q14 34 17.5 25.500Q20.5 18 15 8M24 42Q27 32 24.5 24Q22 15 27.5 5.500M24 42Q36 35 31.5 26.500Q29 20 36.5 12" fill="none" stroke="#3f9a5a" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M17 30q-5-.5-8-5M31.5 31q6 0 9-4.5" fill="none" stroke="#3f9a5a" strokeWidth="4" strokeLinecap="round" />
      <g fill="#8ccf5e">
        <circle cx="16" cy="18" r="2.2" />
        <circle cx="25" cy="13.5" r="2.2" />
        <circle cx="32.5" cy="19.5" r="2.2" />
      </g>
      <ellipse cx="24" cy="42.5" rx="8" ry="2.8" fill="#2f7d49" />
    </>
  );
}

/** A crate with a plus for one more, or a minus for one less. */
export function CrateArt({ more }: { more: boolean }) {
  return (
    <>
      <Crate x={6} y={17} size={29} />
      <circle cx="34" cy="16" r="11" fill={more ? "#3fae63" : "#f08a3c"} stroke="#fff" strokeWidth="2.4" />
      <path d={more ? "M28.5 16h11M34 10.500v11" : "M28.5 16h11"} stroke="#fff" strokeWidth="3.8" strokeLinecap="round" />
    </>
  );
}

/** A fishing net hung up and mended, with a patch of new blue twine. */
export function NetArt() {
  return (
    <>
      <path d="M6 44V8M42 44V8" stroke="#8a5a33" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M6 11Q24 15 42 11" fill="none" stroke="#e2c08a" strokeWidth="2.4" />
      <path d="M8 12 32.5 38M15 12.5 40 38M24 13.5 40.5 30M33 12.5 40.5 20M40 12 15.5 38M33 12.5 8 38M24 13.5 7.5 30M15 12.5 7.5 20" fill="none" stroke="#5b8f8a" strokeWidth="1.6" />
      <path d="M8 38Q24 42.5 40 38" fill="none" stroke="#e2c08a" strokeWidth="2.2" />
      <path d="M24 17.5 31 24.8 24 32.2 17 24.8Z" fill="#dff3ff" fillOpacity="0.7" stroke="#3f8fdc" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20.5 21.2 27.5 28.5M27.5 21.2 20.5 28.5" stroke="#3f8fdc" strokeWidth="1.9" />
      {[12, 24, 36].map((x) => (
        <ellipse key={x} cx={x} cy={x === 24 ? 14 : 12.6} rx="3" ry="2.1" fill="#ff8a5c" />
      ))}
    </>
  );
}

/** A glass float in its net of rope. */
export function GlassFloat({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="7" fill="#58c8b4" />
      <path d="M-6.8-1.5Q0 2 6.8-1.5M-3-6.3Q-5.5 0-3 6.3M3-6.3Q5.5 0 3 6.3" fill="none" stroke="#e2c08a" strokeWidth="1.3" />
      <circle cx="-2.6" cy="-2.8" r="1.4" fill="#fff" />
    </g>
  );
}

/** An anchor. */
export function Anchor({ x, y, size = 1, fill = NAVY }: { x: number; y: number; size?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} fill="none" stroke={fill} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cy="-8" r="2.6" />
      <path d="M0-5.4V9M-4.5-2h9M-8.5 2.5Q-7.5 9 0 9Q7.5 9 8.5 2.5" />
    </g>
  );
}

/** Puffin Harbour: a boat off the quay, under the red and white beacon. */
export function HarbourArt() {
  return (
    <>
      <circle cx="37.5" cy="10.5" r="4.5" fill="#ffd84a" />
      <path d="M6 35 8 13.5H16L18 35Z" fill="#fff" />
      <path d="M7.6 18 7.2 23H16.9L16.4 18ZM6.6 28.5 6.2 33.5H17.9L17.4 28.5Z" fill="#ef4f43" />
      <rect x="8.5" y="7.5" width="7" height="6" rx="0.8" fill="#ffe9a8" stroke={NAVY} strokeWidth="1.5" />
      <path d="M7 7.8 12 3.5 17 7.8Z" fill="#ef4f43" stroke="#ef4f43" strokeWidth="1.5" strokeLinejoin="round" />
      <LittleBoat x={31} y={31} size={0.85} fill="#ff8a3c" />
      <Sea y={34.5} />
    </>
  );
}
