import { useEffect, useRef } from "react";
import { HOUSE_COLOURS } from "@/components/canvas/worlds/canyon/palette";
import { BLOCKS } from "@/components/canvas/worlds/town/palette";
import type { Block } from "@/game/logic/craneStack";
import { runtime } from "@/game/state/runtime";
import { COMPASS, type CompassPoint } from "@/game/world/compass";
import { Face } from "../art/Faces";
import { shotHeading } from "./actionPad";
import type { CardPicture } from "./cardPicture";

const INK = "#2b2738";
const LETTERS: Readonly<Record<CompassPoint, string>> = {
  north: "N", "north-east": "NE", east: "E", "south-east": "SE", south: "S", "south-west": "SW", west: "W", "north-west": "NW",
};

/** A point of a circle round the middle of a 48 by 48 picture, so far clockwise from the top. */
const round = (turn: number, reach: number, x = 24, y = 24) => ({ x: +(x + Math.sin(turn) * reach).toFixed(2), y: +(y - Math.cos(turn) * reach).toFixed(2) });

/**
 * The compass, laid flat before the camera: whatever way the kart turns, its
 * lit letter stands on the side of the card the way to it lies. It turns
 * every frame, straight on the page, as the arrow on the card does.
 */
function Compass({ lit }: { lit: CompassPoint }) {
  const rose = useRef<SVGSVGElement>(null);
  useEffect(() => {
    let frame = 0;
    const turn = () => {
      if (runtime.shot && rose.current) rose.current.style.setProperty("--north", `${(shotHeading(runtime.shot) - Math.PI).toFixed(3)}rad`);
      frame = requestAnimationFrame(turn);
    };
    turn();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <svg ref={rose} viewBox="0 0 48 48" className="picture__compass">
      <circle cx="24" cy="24" r="23" fill="#fff8ee" stroke="#3d86f0" strokeWidth="2.5" />
      <g className="picture__rose">
        <path d="M24 13l3.2 11h-6.4z" fill="#e0483e" />
        <path d="M24 35l3.2-11h-6.4z" fill="#b9bdd6" />
        {COMPASS.map((point, i) => {
          const main = i % 2 === 0;
          const at = round((i * Math.PI) / 4, point === lit ? 14.5 : 17.5);
          if (point === lit)
            return (
              <g key={point} style={{ transformOrigin: `${at.x}px ${at.y}px` }} className="picture__letter">
                <circle cx={at.x} cy={at.y} r="8.6" fill="#ffd13b" stroke={INK} strokeWidth="1.4" />
                <text x={at.x} y={at.y} fontSize={LETTERS[point].length > 1 ? 9 : 12.5}>{LETTERS[point]}</text>
              </g>
            );
          return main ? (
            <text key={point} x={at.x} y={at.y} fontSize="8" style={{ transformOrigin: `${at.x}px ${at.y}px` }} className="picture__letter">{LETTERS[point]}</text>
          ) : (
            <circle key={point} cx={at.x} cy={at.y} r="1.3" fill="#8d92b5" />
          );
        })}
      </g>
    </svg>
  );
}

function House({ point }: { point: CompassPoint }) {
  const roof = HOUSE_COLOURS[point];
  return (
    <svg viewBox="0 0 48 48">
      <path d="M8 24h32v19H8z" fill="#fff3dc" stroke={INK} strokeWidth="1.6" />
      <path d="M3 25L24 6l21 19z" fill={roof} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M20 43V31h8v12z" fill={roof} stroke={INK} strokeWidth="1.4" />
      <path d="M11 29h5v5h-5zM32 29h5v5h-5z" fill="#9adcf5" stroke={INK} strokeWidth="1" />
    </svg>
  );
}

/** A turn: so many quarters of a round, filled from the top, with an arrow on its way round. */
function TurnSign({ quarters, clockwise }: { quarters: number; clockwise: boolean }) {
  const end = round((quarters * Math.PI) / 2, 18);
  const head = round((quarters * Math.PI) / 2 + 0.42, 18);
  const [inside, outside] = [round((quarters * Math.PI) / 2, 12), round((quarters * Math.PI) / 2, 23.4)];
  return (
    <svg viewBox="0 0 48 48" style={clockwise ? undefined : { transform: "scaleX(-1)" }}>
      <circle cx="24" cy="24" r="18" fill="#fff8ee" stroke="#c9cdee" strokeWidth="2" />
      <path d={`M24 24V6A18 18 0 ${quarters > 2 ? 1 : 0} 1 ${end.x} ${end.y}z`} fill="#ffd13b" />
      <path d={`M24 6A18 18 0 ${quarters > 2 ? 1 : 0} 1 ${end.x} ${end.y}`} fill="none" stroke={INK} strokeWidth="3.4" />
      <path d={`M${inside.x} ${inside.y}L${head.x} ${head.y}L${outside.x} ${outside.y}z`} fill={INK} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function LittleBlock({ block, x, y }: { block: Block; x: number; y: number }) {
  const { main, shade } = BLOCKS[block.colour];
  const paint = { fill: main, stroke: shade, strokeWidth: 1.4, strokeLinejoin: "round" as const };
  switch (block.shape) {
    case "cube":
      return <path d={`M${x + 1.5} ${y}h13v13h-13z`} {...paint} />;
    case "brick":
      return <path d={`M${x} ${y}h16v13H${x}zM${x} ${y + 6.5}h16`} {...paint} />;
    case "drum":
      return <path d={`M${x + 2} ${y + 2}q6-3.5 12 0v9q-6 3.5-12 0zM${x + 2} ${y + 2}q6 3.5 12 0`} {...paint} />;
    case "arch":
      return <path d={`M${x} ${y}h16v13h-4v-3.5a4 4 0 0 0-8 0v3.5h-4z`} {...paint} />;
    case "roof":
      return <path d={`M${x - 0.5} ${y + 13}L${x + 8} ${y}l8.5 13z`} {...paint} />;
  }
}

function Towers({ plan }: { plan: readonly (readonly Block[])[] }) {
  const tall = Math.max(...plan.map((tower) => tower.length));
  const [wide, high] = [plan.length * 19 + 3, tall * 13 + 6];
  return (
    <svg viewBox={`0 0 ${wide} ${high}`} className="picture__tall">
      <path d={`M0 ${high - 2}h${wide}`} stroke="#8d92b5" strokeWidth="2.5" />
      {plan.flatMap((tower, t) => tower.map((block, i) => <LittleBlock key={`${t}-${i}`} block={block} x={3 + t * 19} y={high - 3.6 - (i + 1) * 13} />))}
    </svg>
  );
}

/** Boxes two high, so that ten of them are counted as easily as three. */
function Truck({ boxes, sand }: { boxes: number; sand: number }) {
  const columns = Math.ceil(boxes / (boxes > 5 ? 2 : 1));
  const size = boxes > 5 ? 11 : 15;
  const wide = columns * size + 26;
  return (
    <svg viewBox={`0 0 ${wide} 44`} className="picture__wide">
      {Array.from({ length: boxes }, (_, i) => {
        // From the ground up and from the cab back: the way the truck is filled.
        const [column, row] = boxes > 5 ? [i % columns, Math.floor(i / columns)] : [i, 0];
        return <rect key={i} x={3 + column * size} y={31 - (row + 1) * size} width={size} height={size} rx="1.5" fill={i < sand ? "#f0c869" : "#fff"} stroke={INK} strokeWidth="1.6" />;
      })}
      <path d={`M2 31h${columns * size + 22}v5H2z`} fill="#56607a" />
      <path d={`M${columns * size + 5} 31V15h9l7 8v8z`} fill="#3a82e0" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d={`M${columns * size + 13.5} 18v5h5z`} fill="#d5efff" />
      <circle cx="11" cy="37" r="5.5" fill={INK} />
      <circle cx={columns * size + 14} cy="37" r="5.5" fill={INK} />
    </svg>
  );
}

function Ditch({ steps, bridged }: { steps: number | null; bridged: boolean }) {
  return (
    <svg viewBox="0 0 64 40" className="picture__wide">
      <path d="M0 14h16v26H0zM48 14h16v26H48z" fill="#b98a5c" />
      <path d="M0 10h16v6H0zM48 10h16v6H48z" fill="#5d6272" />
      <path d="M16 30h32v10H16z" fill="#56b7e6" />
      {bridged ? (
        <path d="M12 7h40v5H12z" fill="#f0d096" stroke="#a97c45" strokeWidth="1.4" />
      ) : steps ? (
        <path d={Array.from({ length: steps }, (_, i) => `M${(16.8 + (i * 32) / steps).toFixed(1)} 11q${(16 / steps).toFixed(1)}-9 ${(32 / steps - 1.2).toFixed(1)} 0`).join("")} fill="none" stroke="#e0483e" strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <path d="M32 3v14M26 12l6 6 6-6" fill="none" stroke="#e0483e" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function Load({ show, count }: { show: "bricks" | "sack" | "blocks"; count: number }) {
  if (show === "sack")
    return (
      <svg viewBox="0 0 48 44">
        <path d="M17 12Q2 22 7 40h34Q46 22 31 12z" fill="#d9b06c" stroke="#8a6232" strokeWidth="2" strokeLinejoin="round" />
        <path d="M15 4l5 7h8l5-7q-9 4-18 0z" fill="#e8c78c" stroke="#8a6232" strokeWidth="2" strokeLinejoin="round" />
        <path d="M16 12h16" stroke="#8a6232" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  const [across, wide, high] = show === "blocks" ? [count > 3 ? Math.ceil(count / 2) : count, 18, 18] : [count > 3 ? Math.ceil(count / 2) : count, 18, 10];
  const rows = Math.ceil(count / across);
  return (
    <svg viewBox={`0 0 ${across * wide + 2} ${rows * high + 2}`} className="picture__wide">
      {Array.from({ length: count }, (_, i) => (
        <rect key={i} x={2 + (i % across) * wide} y={2 + (rows - 1 - Math.floor(i / across)) * high} width={wide - 2} height={high - 2} rx="1.5" fill={show === "blocks" ? "#8a94ad" : "#d8543c"} stroke={INK} strokeWidth="1.3" />
      ))}
    </svg>
  );
}

function Barrel() {
  return (
    <svg viewBox="0 0 76 40" className="picture__wide">
      <circle cx="13" cy="25" r="11" fill="#b9793e" stroke="#7b4a20" strokeWidth="2.4" />
      <circle cx="13" cy="25" r="5" fill="none" stroke="#7b4a20" strokeWidth="1.8" />
      <path d="M29 25h12M36 19l6 6-6 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M47 14h26l-3 17H50z" fill="#ffd83a" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="54" cy="33" r="4.5" fill={INK} />
      <circle cx="66" cy="33" r="4.5" fill={INK} />
    </svg>
  );
}

function Pipes() {
  return (
    <svg viewBox="0 0 84 42" className="picture__wide">
      <path d="M6 14h13q6 0 6 6v5h-7v-4H6z" fill="#8d97a8" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 7h12M14 7v7" stroke="#e0483e" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M21.5 28v7" stroke="#3a9be6" strokeWidth="4" strokeLinecap="round" />
      <path d="M33 24h12M40 18l6 6-6 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M66 28V14M66 14q-9-11-12 6M66 14q9-11 12 6" fill="none" stroke="#3a9be6" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M52 28h28l-4 10H56z" fill="#c6ccd8" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Three skittles close together, the middle one in front. */
function Skittles() {
  return (
    <svg viewBox="0 0 48 48">
      {[12, 36, 24].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i === 2 ? 46 : 41})`}>
          <path d="M-5.5 0q-4-13 1-21-3.5-10 4.5-10t4.5 10q5 8 1 21z" fill="#fffaf2" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-3.6-20h7.2" stroke="#e0483e" strokeWidth="3.4" />
        </g>
      ))}
    </svg>
  );
}

function Seeds({ rows, each, more }: { rows: number; each: number; more: boolean }) {
  const [wide, high] = [each * 8 + 4, (rows + (more ? 1 : 0)) * 9 + 4];
  return (
    <svg viewBox={`0 0 ${wide} ${high}`} className="picture__wide">
      <rect width={wide} height={high} rx="4" fill="#8a5a34" />
      {Array.from({ length: rows * each }, (_, i) => (
        <ellipse key={i} cx={6 + (i % each) * 8} cy={6.5 + Math.floor(i / each) * 9} rx="2.7" ry="3.4" fill="#ffe9b0" />
      ))}
      {/* How many rows there are to be is for the child to find. */}
      {more && [-1, 0, 1].map((dot) => <circle key={dot} cx={wide / 2 + dot * 7} cy={high - 6.5} r="1.5" fill="#e9d2a4" />)}
    </svg>
  );
}

function Cake({ parts, wanted }: { parts: 2 | 4; wanted: number }) {
  return (
    <svg viewBox="0 0 48 48">
      {Array.from({ length: parts }, (_, i) => {
        const [from, to] = [(i * 2 * Math.PI) / parts, ((i + 1) * 2 * Math.PI) / parts];
        const middle = round((from + to) / 2, 2.2);
        const [a, b] = [round(from, 20, middle.x, middle.y), round(to, 20, middle.x, middle.y)];
        return <path key={i} d={`M${middle.x} ${middle.y}L${a.x} ${a.y}A20 20 0 0 1 ${b.x} ${b.y}z`} fill={i < wanted ? "#f78fb8" : "#fff"} stroke={i < wanted ? "#c4527f" : "#c9cdee"} strokeWidth="2" strokeLinejoin="round" />;
      })}
    </svg>
  );
}

/** Three little planes, one over the other, the lowest or the highest of them lit. */
function Pick({ end }: { end: "lowest" | "highest" }) {
  return (
    <svg viewBox="0 0 40 48">
      {[0, 1, 2].map((i) => {
        const lit = end === "highest" ? i === 0 : i === 2;
        return (
          <g key={i} transform={`translate(${[12, 21, 16][i]} ${8 + i * 16})`}>
            {lit && <ellipse rx="12" ry="8" fill="#ffd13b" />}
            <path d="M-9-1h12q6 0 6 2.5t-6 2.5H-5zM-3 0l-3-6h3l6 6zM-9-1l-2-4h2.5l3 4z" fill={lit ? "#d8343c" : "#aab0cc"} />
          </g>
        );
      })}
    </svg>
  );
}

/** The picture on a friend's card. What it shows is in the words beside it, so nobody is told it twice. */
export function CardPictureView({ picture }: { picture: CardPicture }) {
  return (
    <span className="task__picture" data-kind={picture.kind} aria-hidden="true">
      {picture.kind === "compass" && <Compass lit={picture.lit} />}
      {picture.kind === "compass" && picture.house && <House point={picture.house} />}
      {picture.kind === "compass" && picture.turn && <TurnSign {...picture.turn} />}
      {picture.kind === "pad" && <Pad number={picture.number} />}
      {picture.kind === "towers" && <Towers plan={picture.plan} />}
      {picture.kind === "truck" && <Truck boxes={picture.boxes} sand={picture.sand} />}
      {picture.kind === "ditch" && <Ditch steps={picture.steps} bridged={picture.bridged} />}
      {picture.kind === "load" && <Load show={picture.show} count={picture.count} />}
      {picture.kind === "barrel" && <Barrel />}
      {picture.kind === "pipes" && <Pipes />}
      {picture.kind === "skittles" && <Skittles />}
      {picture.kind === "seeds" && <Seeds {...picture} />}
      {picture.kind === "cake" && <Cake parts={picture.parts} wanted={picture.wanted} />}
      {picture.kind === "face" && <Face who={picture.who} className="task__face" />}
      {picture.kind === "pick" && <Pick end={picture.end} />}
    </span>
  );
}

/** A landing pad, seen from above and before it, with its number. */
function Pad({ number }: { number: number }) {
  return (
    <svg viewBox="0 0 60 44" className="picture__wide">
      <ellipse cx="30" cy="24" rx="29" ry="18" fill="#fff" stroke={INK} strokeWidth="1.6" />
      <ellipse cx="30" cy="24" rx="23" ry="13.5" fill="#ffd13b" />
      <text x="30" y="24" fontSize="21">{number}</text>
    </svg>
  );
}
