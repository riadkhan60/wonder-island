import type { ReactNode } from "react";
import { Icon } from "../kit/Icon";
import { doPicture, type DoPicture } from "./doPicture";

const cut = "var(--icon-cut, #fff)";
const line = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const soft = { fill: "currentColor", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PICTURES: Record<Exclude<DoPicture, "on">, ReactNode> = {
  // With its breath of steam.
  whistle: (
    <>
      <circle cx="12" cy="19.5" r="7.5" fill="currentColor" />
      <path d="M12 12h16.5v5.5H18Z" {...soft} />
      <circle cx="12" cy="19.5" r="2.7" fill={cut} />
      <path d="M12 8.2V3.6M6.6 9.6 3.8 6M17.4 9.6 20.2 6" {...line} strokeWidth={2.6} />
    </>
  ),
  train: (
    <>
      <path d="M4.5 6.5h9.5v6.5h6.5V8h4.5v5h2v9H4.5Z" {...soft} />
      <rect x="7.4" y="9" width="4.2" height="4.4" rx="1" fill={cut} />
      <circle cx="10" cy="23.6" r="4" fill="currentColor" stroke={cut} strokeWidth={1.6} />
      <circle cx="21.6" cy="23.6" r="4" fill="currentColor" stroke={cut} strokeWidth={1.6} />
    </>
  ),
  bell: (
    <>
      <path d="M16 5.5c-5 0-7.4 3.8-7.4 8.4 0 4.7-1.6 6.6-3.6 8.6h22c-2-2-3.6-3.9-3.6-8.6 0-4.6-2.4-8.4-7.4-8.4Z" {...soft} />
      <circle cx="16" cy="26.5" r="2.7" fill="currentColor" />
      <circle cx="16" cy="4.6" r="2" fill="currentColor" />
    </>
  ),
  // A little bag with a coin on it.
  purse: (
    <>
      <path d="M11 4.5h10l-2.2 5.5h-5.6Z" {...soft} />
      <path d="M13 11.5h6c5 3 8 6.8 8 10.8 0 3.6-2.6 5.2-6 5.2H11c-3.4 0-6-1.6-6-5.2 0-4 3-7.8 8-10.8Z" {...soft} />
      <circle cx="16" cy="19.8" r="4.3" fill={cut} />
    </>
  ),
  // As many on the one side as on the other.
  fair: (
    <g fill="currentColor">
      {[3.5, 18.5].map((x) => (
        <g key={x}>
          <rect x={x} y="19.5" width="10" height="7" rx="1.8" />
          <rect x={x} y="11" width="10" height="7" rx="1.8" />
        </g>
      ))}
      <path d="M16 6v21" {...line} strokeWidth={1.8} strokeDasharray="0.1 3.6" />
    </g>
  ),
  // Two that are just as long, one over the other.
  level: (
    <>
      <rect x="3.5" y="8" width="25" height="6" rx="2" fill="currentColor" />
      <rect x="3.5" y="18" width="25" height="6" rx="2" fill="currentColor" />
      <path d="M9.7 18v6M16 18v6M22.3 18v6" {...line} stroke={cut} strokeWidth={1.5} />
    </>
  ),
  sprout: (
    <>
      <path d="M16 27V15" {...line} strokeWidth={3.2} />
      <path d="M16 16.5C8.5 17 5 12.5 5 6.5c7 0 11 3.5 11 10ZM16 14c0-5.5 4-8.5 11-8.5 0 6-4 9.5-11 8.5Z" {...soft} />
      <path d="M7 27.5h18" {...line} strokeWidth={3} />
    </>
  ),
  sun: (
    <>
      <circle cx="16" cy="16" r="6.2" fill="currentColor" />
      <path d="M16 3v3M16 26v3M3 16h3M26 16h3M6.8 6.8l2.1 2.1M23.1 23.1l2.1 2.1M25.2 6.8l-2.1 2.1M8.9 23.1l-2.1 2.1" {...line} strokeWidth={3} />
    </>
  ),
  // A cake slice, round at the end: nothing sharp.
  knife: (
    <>
      <path d="M12.5 15.5 21 5.5c3.5-3 7.5 0 5.5 4L18 19.5Z" {...soft} />
      <path d="M12 20 6.5 26" {...line} strokeWidth={4.6} />
    </>
  ),
  // A slice of cake with cream in it and a cherry on it, on a flat plate.
  plate: (
    <>
      <path d="M5 13.4 19.5 9.6 27 13.4Z" {...soft} />
      <circle cx="18" cy="5" r="3.3" fill="currentColor" />
      <path d="M5 15.4h22v8.2H5Z" {...soft} />
      <path d="M4.2 19.5h23.6" {...line} stroke={cut} strokeWidth={1.7} strokeLinecap="butt" />
      <path d="M2.8 27.6h26.4" {...line} strokeWidth={3} />
    </>
  ),
  drum: (
    <>
      <path d="M5 15v7.5c0 2.5 5 4.5 11 4.5s11-2 11-4.5V15Z" {...soft} />
      <ellipse cx="16" cy="14.5" rx="11" ry="4.3" fill={cut} stroke="currentColor" strokeWidth={2.4} />
      <path d="M17 13 26 4.5M14 13.5 6 5.5" {...line} strokeWidth={2.6} />
    </>
  ),
  // A picture that hangs on its line.
  peg: (
    <>
      <path d="M3 7.5h26" {...line} strokeWidth={2.6} />
      <rect x="8" y="10.5" width="16" height="16" rx="2.5" fill="currentColor" />
      <path d="m11 23.5 4-5 2.5 2.5 1.5-1.5 2.5 4Z" fill={cut} />
      <path d="M12 4.5v8M20 4.5v8" {...line} strokeWidth={3.2} />
    </>
  ),
  // A book let down into its gap.
  book: (
    <>
      <path d="M6 14v13M26 14v13" {...line} strokeWidth={5} />
      <path d="M16 4v18M10.8 17.2 16 22.5l5.2-5.3" {...line} strokeWidth={4} />
    </>
  ),
};

/** The picture of what a big button does, before the word on it. */
export function DoGlyph({ word }: { word: string }) {
  const picture = doPicture(word);
  if (!picture) return null;
  if (picture === "on") return <Icon name="next" />;
  return (
    <svg className="icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {PICTURES[picture]}
    </svg>
  );
}
