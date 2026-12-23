import type { ReactElement } from "react";
import type { SparkThing } from "@/game/logic/brightSparks";
import type { SortRule } from "@/game/logic/sortMachine";
import { featureSign, HANDLE_SIGN, NOT_SIGN, ORDER_SIGNS, PLUS_SIGN, waySign } from "@/game/world/city/signs";
import { BRASS, COPPER, COURT_PAINT, ENAMEL, GEAR_PAINT, SORT_PAINT, SPARK_PAINT, STEEL, WOOD } from "../../canvas/worlds/city/palette";
import type { CityPicture } from "../play/cityPad";
import { cogPath, Sign } from "./cityArt";

/**
 * What is drawn on the buttons of Cogwheel City's games: the robots' cards,
 * with the very signs that are over their heads, gears with all their teeth,
 * the things out of Greta's box, the rules on Pascal's cards, and the handle,
 * the switch, the mirror and the lever that are out in the world. Each is
 * drawn on a page 48 high, and the rules with two parts on a wider one.
 */

const INK = SORT_PAINT.ink;

/** The number of teeth a gear is drawn as big as, beside the biggest: a little gentler than it is, so that the number still fits on the smallest. */
const gearSize = (teeth: number, most: number) => 22.4 * Math.cbrt(teeth / most);

function Gear({ teeth, most }: { teeth: number; most: number }) {
  const size = gearSize(teeth, most);
  const { face, side } = GEAR_PAINT[teeth as keyof typeof GEAR_PAINT];
  return (
    <g transform="translate(24 24)">
      <path d={cogPath(teeth, size, size * (teeth > 16 ? 0.88 : teeth > 9 ? 0.83 : 0.77), Math.PI / teeth)} fill={face} stroke={side} strokeWidth="1.4" strokeLinejoin="round" />
      <text y="5.4" fontSize="15.5" fontWeight="700" textAnchor="middle" fill={INK}>
        {teeth}
      </text>
    </g>
  );
}

/** The things out of the box, each lying as it lies across the gap on the board. */
const THINGS: Readonly<Record<SparkThing, () => ReactElement>> = {
  spoon: () => (
    <>
      <path d="M6 24H28" stroke={STEEL.dark} strokeWidth="5" strokeLinecap="round" />
      <path d="M6 24H28" stroke={STEEL.light} strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="34.5" cy="24" rx="10.5" ry="8" fill={STEEL.light} stroke={STEEL.dark} strokeWidth="1.8" />
      <ellipse cx="35" cy="24.3" rx="7.4" ry="5.2" fill={STEEL.mid} />
      <path d="M30 21.6q2.6-2.4 6-2.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  key: () => (
    <>
      <path d="M19 24H43M35 24v7.5M41.5 24v9.5" stroke={BRASS.dark} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12.5" cy="24" r="7.6" fill="none" stroke={BRASS.dark} strokeWidth="7.4" />
      <path d="M19 24H43M35 24v7.5M41.5 24v9.5" stroke={BRASS.light} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12.5" cy="24" r="7.6" fill="none" stroke={BRASS.light} strokeWidth="4.4" />
    </>
  ),
  coin: () => (
    <>
      <circle cx="24" cy="24" r="18" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth="1.8" />
      <circle cx="24" cy="24" r="14" fill={BRASS.light} />
      <path d="M24 13.6 27 20.5 34.5 21.2 28.8 26.1 30.5 33.4 24 29.5 17.5 33.4 19.2 26.1 13.5 21.2 21 20.5Z" fill={BRASS.dark} />
    </>
  ),
  clip: () => (
    <>
      <path d="M16 30.5H35.5A5.4 5.4 0 0 0 35.5 19.7H12.5A7.4 7.4 0 0 0 12.5 34.5H36.5A9.4 9.4 0 0 0 36.5 15.7H15" fill="none" stroke={STEEL.dark} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M16 30.5H35.5A5.4 5.4 0 0 0 35.5 19.7H12.5A7.4 7.4 0 0 0 12.5 34.5H36.5A9.4 9.4 0 0 0 36.5 15.7H15" fill="none" stroke={STEEL.light} strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  foil: () => (
    <>
      <path d="M8 26 11 15.5 20 9.5 30.5 10.5 39.5 17 41 28.5 34.5 37 23 39.5 12.5 35Z" fill={STEEL.light} stroke={STEEL.dark} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M11 15.5 20 9.5 22 20.5ZM30.5 10.5 39.5 17 30 22.5ZM12.5 35 8 26 19.5 28ZM34.5 37 23 39.5 28 30Z" fill={STEEL.mid} />
      <path d="M20 9.5 30.5 10.5 22 20.5ZM41 28.5 30 22.5 28 30ZM19.5 28 23 39.5 28 30Z" fill="#fff" />
      <path d="M22 20.5 30 22.5 28 30 19.5 28Z" fill={STEEL.dark} opacity="0.4" />
    </>
  ),
  cork: () => (
    <>
      <path d="M8 15.8 40 12.6V35.4L8 32.2Z" fill={WOOD.light} stroke={WOOD.dark} strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M8 15.8q3.6 8.2 0 16.4q-3.4-8.2 0-16.4Z" fill="#f6dcb0" stroke={WOOD.dark} strokeWidth="1.5" />
      <g fill={WOOD.dark}>
        <ellipse cx="17.5" cy="20" rx="1.9" ry="1.2" />
        <ellipse cx="24.5" cy="28.5" rx="1.9" ry="1.3" />
        <ellipse cx="29.5" cy="18.5" rx="1.7" ry="1.2" />
        <ellipse cx="35" cy="25.5" rx="1.8" ry="1.2" />
        <ellipse cx="16.5" cy="28" rx="1.4" ry="1" />
      </g>
    </>
  ),
  ribbon: () => (
    <>
      <path d="M21 25 12.5 40 18.5 38.5 21.5 42 26 27ZM27 25 35.5 40 29.5 38.5 26.5 42 22 27Z" fill="#e8649a" />
      <path d="M23 22Q13 9.5 7 13.5T7.5 28.5Q12.5 31.5 23 24ZM25 22Q35 9.5 41 13.5T40.5 28.5Q35.5 31.5 25 24Z" fill="#ff86b4" stroke="#d94f87" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M19 21.5Q13.5 16.5 10.5 19M29 21.5Q34.5 16.5 37.5 19" fill="none" stroke="#d94f87" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="24" cy="23" r="4.8" fill="#d94f87" />
    </>
  ),
  peg: () => (
    <>
      <path d="M19 19.5H40.5A2 2 0 0 1 40.5 23.5H25V24.5H40.5A2 2 0 0 1 40.5 28.5H19Q14.5 28.5 13 26.5H10V21.5H13Q14.5 19.5 19 19.5Z" fill={WOOD.light} stroke={WOOD.dark} strokeWidth="1.9" strokeLinejoin="round" transform="translate(24 24) scale(1.06 1.5) translate(-25.5 -24)" />
      <circle cx="8.3" cy="24" r="5.6" fill={WOOD.mid} stroke={WOOD.dark} strokeWidth="1.9" />
    </>
  ),
  duck: () => (
    <>
      <path d="M6 23q-1-5 3.5-5.5Q13 23 20 22.5 19 11.5 28.5 11.5 37.5 11.5 37.5 20q0 4.5-3 7Q36 38 20.5 38 7 38 6 23Z" fill="#ffd02e" stroke="#c78f0c" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M36.5 17.5H43.5Q44.5 21.5 40 22.5H36.5Z" fill="#ff7d29" stroke="#c4560f" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M13.5 28.5Q18 26.5 24.5 28 22.5 34 17 33.5 13.5 33 13.5 28.5Z" fill="#f0b414" />
      <circle cx="31.5" cy="17.8" r="1.9" fill="#2a2f45" />
      <circle cx="32.1" cy="17.2" r="0.7" fill="#fff" />
    </>
  ),
  marble: () => (
    <>
      <circle cx="24" cy="24" r="16.5" fill="#58c79a" stroke="#2f8f69" strokeWidth="1.8" />
      <path d="M12.5 28.5Q17.5 15 26 21T36 18" fill="none" stroke="#2a7fbf" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M17.5 34Q23.5 26.5 29.5 29.5T36.5 26.5" fill="none" stroke="#fff0f6" strokeWidth="3.2" strokeLinecap="round" />
      <ellipse cx="17.5" cy="15.8" rx="3.6" ry="2.3" fill="#fff" transform="rotate(-36 17.5 15.8)" />
    </>
  ),
};

/** What the rule goes by, one picture for each part, with the bar across what must not be, and a plus between two. */
function Rule({ rule }: { rule: SortRule }) {
  return rule.map(({ is, not }, i) => {
    const { ink, pale } = featureSign(is);
    return (
      <g key={is} transform={`translate(${24 + i * 56} 24)`}>
        {i > 0 && (
          <g transform="translate(-28 0)">
            <Sign of={PLUS_SIGN} size={13} fill={INK} />
          </g>
        )}
        {pale.length > 0 && <Sign of={pale} size={38} fill={SORT_PAINT.pale} />}
        <Sign of={ink} size={not ? 32 : 38} fill={INK} />
        {not && <Sign of={NOT_SIGN} size={48} fill={SORT_PAINT.no} />}
      </g>
    );
  });
}

/** A thick arrow with round corners, to the right. */
const ARROW = "M8 24H36M25 12 37 24 25 36";

function Drawing({ of: picture }: { of: CityPicture }) {
  switch (picture.of) {
    case "order":
      return (
        <g transform="translate(24 24)">
          <Sign of={ORDER_SIGNS[picture.card]} size={44} fill={INK} />
        </g>
      );
    case "gear":
      return <Gear teeth={picture.teeth} most={picture.most} />;
    case "way":
      return (
        <g transform="translate(24 24)">
          <Sign of={waySign(picture.way)} size={44} fill={INK} />
        </g>
      );
    case "thing":
      return THINGS[picture.thing]();
    case "rule":
      return <Rule rule={picture.rule} />;
    case "arrow":
      return <path d={ARROW} fill="none" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" transform={picture.to === "left" ? "matrix(-1 0 0 1 48 0)" : undefined} />;
    // Three things of every sort, for whatever the rule leaves over.
    case "others":
      return (
        <g fill={INK}>
          <circle cx="12.5" cy="33" r="8.5" />
          <rect x="26.5" y="24.5" width="17" height="17" rx="1.5" />
          <path d="M24 4.5 34 21.5H14Z" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case "go":
      return <path d="M15 9.5 38 24 15 38.5Z" fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />;
    case "handle":
      return (
        <g transform="translate(24 24)">
          <Sign of={HANDLE_SIGN} size={44} fill={INK} />
        </g>
      );
    case "switch":
      return (
        <>
          <rect x="7" y="29" width="34" height="14" rx="5" fill={SPARK_PAINT.plate} />
          <path d="M22 34 33 12" stroke={BRASS.dark} strokeWidth="6.5" strokeLinecap="round" />
          <path d="M22 34 33 12" stroke={BRASS.light} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="34" cy="10.5" r="6.8" fill={SPARK_PAINT.child} stroke={SPARK_PAINT.childDark} strokeWidth="1.8" />
          <circle cx="22" cy="35" r="4.2" fill={BRASS.mid} />
        </>
      );
    // One of the court's round tables as it is seen from above, with the mirror that stands on it.
    case "mirror":
      return (
        <>
          <circle cx="19.5" cy="25" r="16" fill={COURT_PAINT.table} stroke={COPPER.deep} strokeWidth="1.8" />
          <g transform="translate(19.5 25) rotate(-32)">
            <rect x="-14" y="-1.5" width="28" height="7" rx="2" fill={BRASS.dark} />
            <rect x="-14" y="-5.5" width="28" height="7" rx="2" fill={COURT_PAINT.silver} stroke={BRASS.light} strokeWidth="1.5" />
            <path d="M-8 0.5l3.5-4M-3 0.5l3.5-4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          </g>
          <path d="M38 16 45.5 24 38 32" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "lever":
      return (
        <>
          <path d="M9 43a11 11 0 0 1 22 0Z" fill={COPPER.mid} stroke={COPPER.dark} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M20 36 20 14" stroke={BRASS.dark} strokeWidth="6.5" strokeLinecap="round" />
          <path d="M20 36 20 14" stroke={BRASS.light} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="20" cy="11.5" r="7.2" fill={ENAMEL.red} stroke="#a83324" strokeWidth="1.8" />
          <path d="M39 10V30M32 23.5 39 31 46 23.5" fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
  }
}

/** One of them, for beside or over the word on its button. */
export function ButtonPicture({ of: picture }: { of: CityPicture }) {
  const wide = picture.of === "rule" ? 48 + (picture.rule.length - 1) * 56 : 48;
  return (
    <svg className="city-btn__picture" viewBox={`0 0 ${wide} 48`} aria-hidden="true" focusable="false" data-parts={picture.of === "rule" ? picture.rule.length : undefined}>
      <Drawing of={picture} />
    </svg>
  );
}

/** What has been found out about a thing: a spark that goes on through, or one that is stopped by a bar. */
export function LetsSign({ lets }: { lets: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8Z" fill={lets ? "#fff" : "#cfd6ea"} stroke={lets ? "#fff" : "#cfd6ea"} strokeWidth="1.5" strokeLinejoin="round" />
      {!lets && <path d="M4.5 19.5 19.5 4.5" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" />}
      {!lets && <path d="M4.5 19.5 19.5 4.5" stroke={SORT_PAINT.no} strokeWidth="2.6" strokeLinecap="round" />}
    </svg>
  );
}
