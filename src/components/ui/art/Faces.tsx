import type { ReactNode } from "react";
import type { NpcId } from "@/game/world/types";
import { cx } from "../kit/cx";
import { HARBOUR_FACES } from "./harbourFaces";
import { GARDEN_FACES } from "./gardenArt";
import { CITY_FACES } from "./cityFaces";
import { CASTLE_FACES } from "./castleArt";
import { FUNFAIR_FACES } from "./funfairFaces";
import { AIRFIELD_FACES } from "./airfieldFaces";
import { GUEST_FACES, type GuestId } from "./guestFaces";
import { spikePoints } from "./points";
import { ANGUS, CLYDE, DAPHNE, FREDDIE, GILBERT, MAGGIE, PIPPA } from "./railwayArt";

/** Portraits of Milo, his friends and everybody else who lives on the islands, in the same colours as their 3D models. */
export type FaceId = NpcId | GuestId | "milo";

const EYE = "#3b2a33";

function Eyes({ y, gap, size = 2.3 }: { y: number; gap: number; size?: number }) {
  return (
    <>
      <circle cx={24 - gap} cy={y} r={size} fill={EYE} />
      <circle cx={24 + gap} cy={y} r={size} fill={EYE} />
      <circle cx={24 - gap + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
      <circle cx={24 + gap + size * 0.35} cy={y - size * 0.35} r={size * 0.36} fill="#fff" />
    </>
  );
}

const FACES: Record<FaceId, { backdrop: string; art: ReactNode }> = {
  olive: {
    backdrop: "#e7dcff",
    art: (
      <>
        <path d="M9.5 16 8 5.5 18.5 11Z" fill="#9d86de" stroke="#9d86de" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M38.5 16 40 5.5 29.5 11Z" fill="#9d86de" stroke="#9d86de" strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="24" cy="27" rx="17.5" ry="16.5" fill="#b9a3f2" />
        <circle cx="16.8" cy="24" r="8.8" fill="#f3ecff" />
        <circle cx="31.2" cy="24" r="8.8" fill="#f3ecff" />
        <circle cx="16.8" cy="24" r="4.3" fill={EYE} />
        <circle cx="31.2" cy="24" r="4.3" fill={EYE} />
        <circle cx="18.3" cy="22.5" r="1.5" fill="#fff" />
        <circle cx="32.7" cy="22.5" r="1.5" fill="#fff" />
        <path d="M24 27.5 27.5 31.5 24 36 20.5 31.5Z" fill="#ffb347" stroke="#ffb347" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13 38q3.5 2.5 7 0M28 38q3.5 2.5 7 0" fill="none" stroke="#9d86de" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  dottie: {
    backdrop: "#bfe6ff",
    art: (
      <>
        <circle cx="24" cy="27" r="16" fill="#fff" />
        <path d="M24 10.5 15 6v9.5ZM24 10.5 33 6v9.5Z" fill="#ff8fb3" stroke="#ff8fb3" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="24" cy="10.5" r="3.2" fill="#f0537f" />
        <Eyes y={24} gap={6.5} />
        <circle cx="13.5" cy="29.5" r="2.8" fill="#ff9db6" opacity="0.7" />
        <circle cx="34.5" cy="29.5" r="2.8" fill="#ff9db6" opacity="0.7" />
        <ellipse cx="24" cy="32.5" rx="8.5" ry="5" fill="#ffa63d" />
        <path d="M17 32q7 3.5 14 0" fill="none" stroke="#e8862a" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  bruno: {
    backdrop: "#ffe2c2",
    art: (
      <>
        <circle cx="10.5" cy="13.5" r="6.8" fill="#c98f5f" />
        <circle cx="37.5" cy="13.5" r="6.8" fill="#c98f5f" />
        <circle cx="10.5" cy="13.5" r="3.4" fill="#a87048" />
        <circle cx="37.5" cy="13.5" r="3.4" fill="#a87048" />
        <path d="M9 39q15 8 30 0l-1.5 6.5h-27Z" fill="#6fc6ff" />
        <circle cx="24" cy="26" r="16.5" fill="#c98f5f" />
        <ellipse cx="24" cy="32" rx="9" ry="7" fill="#f3d9b8" />
        <ellipse cx="24" cy="28.8" rx="3.6" ry="2.7" fill="#5b3a2a" />
        <path d="M24 31.5v2.5M20 35.5q4 2.8 8 0" fill="none" stroke="#5b3a2a" strokeWidth="1.7" strokeLinecap="round" />
        <Eyes y={22.5} gap={7} />
      </>
    ),
  },
  penny: {
    backdrop: "#d6e4ff",
    art: (
      <>
        <circle cx="24" cy="29.5" r="15.5" fill="#5468c4" />
        <path d="M24 23.5c2.5-4 10-3.5 10 3.5 0 6.5-5 11-10 11s-10-4.5-10-11c0-7 7.5-7.5 10-3.5Z" fill="#fff" />
        <Eyes y={29} gap={5.2} size={2.1} />
        <path d="M21 32.5h6l-3 4.2Z" fill="#ffa63d" stroke="#ffa63d" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="16.5" cy="34" r="2.3" fill="#ffb3c6" />
        <circle cx="31.5" cy="34" r="2.3" fill="#ffb3c6" />
        <path d="M9.5 21.5a14.5 13 0 0 1 29 0Z" fill="#ff8fb3" />
        <rect x="7.5" y="18.5" width="33" height="6.5" rx="3.25" fill="#fff" />
        <circle cx="24" cy="7.5" r="4.2" fill="#fff" />
      </>
    ),
  },
  finn: {
    backdrop: "#fff0c2",
    art: (
      <>
        <path d="M9 21 7 5.5 20 13Z" fill="#ff9d57" stroke="#ff9d57" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M39 21 41 5.5 28 13Z" fill="#ff9d57" stroke="#ff9d57" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M10.8 17 9.8 9.3 16 13Z" fill="#fff3e2" />
        <path d="M37.2 17 38.2 9.3 32 13Z" fill="#fff3e2" />
        <path d="M9.5 39.5q14.5 7.5 29 0l-1.5 6h-26Z" fill="#7fd9b5" />
        <ellipse cx="24" cy="27" rx="17" ry="14.5" fill="#ff9d57" />
        <path d="M7.5 28.5C10 37 17 41.2 24 41.2S38 37 40.5 28.5C35 27.5 28 30 24 33.5 20 30 13 27.5 7.5 28.5Z" fill="#fff3e2" />
        <ellipse cx="24" cy="32.8" rx="2.9" ry="2.1" fill="#4a2f2a" />
        <path d="M24 35v1.5M21 38q3 2 6 0" fill="none" stroke="#4a2f2a" strokeWidth="1.5" strokeLinecap="round" />
        <Eyes y={24.5} gap={7} />
      </>
    ),
  },
  wally: {
    backdrop: "#c9f0ee",
    art: (
      <>
        <ellipse cx="24" cy="30" rx="16.5" ry="13.5" fill="#c79d8b" />
        <path d="M19.5 36 18.3 45.5 22 37.5Z" fill="#fffdf3" stroke="#e3d6bd" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M28.5 36 29.7 45.5 26 37.5Z" fill="#fffdf3" stroke="#e3d6bd" strokeWidth="0.8" strokeLinejoin="round" />
        <ellipse cx="18.8" cy="34" rx="6.8" ry="5.5" fill="#f7e2d2" />
        <ellipse cx="29.2" cy="34" rx="6.8" ry="5.5" fill="#f7e2d2" />
        <g fill="#ab806f">
          <circle cx="15.5" cy="33.2" r="0.8" />
          <circle cx="18.8" cy="35.8" r="0.8" />
          <circle cx="20.5" cy="32.6" r="0.8" />
          <circle cx="32.5" cy="33.2" r="0.8" />
          <circle cx="29.2" cy="35.8" r="0.8" />
          <circle cx="27.5" cy="32.6" r="0.8" />
        </g>
        <ellipse cx="24" cy="30.2" rx="3.2" ry="2.3" fill="#5b3a2a" />
        <Eyes y={25.8} gap={7.5} size={2.1} />
        <path d="M10 17.5a14 12.5 0 0 1 28 0Z" fill="#ffd45a" />
        <rect x="5.5" y="15.5" width="37" height="5.5" rx="2.75" fill="#ffd45a" />
        <path d="M11.5 15.5h25" fill="none" stroke="#ff8f6b" strokeWidth="2.2" />
      </>
    ),
  },
  tilly: {
    backdrop: "#ffe1ea",
    art: (
      <>
        <ellipse cx="24" cy="41.5" rx="19.5" ry="12.5" fill="#e9a55c" />
        <ellipse cx="8.8" cy="40.5" rx="3.8" ry="4.6" fill="#f6c888" />
        <ellipse cx="39.2" cy="40.5" rx="3.8" ry="4.6" fill="#f6c888" />
        <ellipse cx="24" cy="24.5" rx="15" ry="13.5" fill="#8fdba6" />
        <path d="M11.5 17.5a15 13.5 0 0 1 25 0q-12.5-5-25 0Z" fill="#6cc68c" opacity="0.55" />
        <Eyes y={23} gap={6.5} size={2.5} />
        <circle cx="13.6" cy="28.6" r="2.7" fill="#ffb3c6" opacity="0.85" />
        <circle cx="34.4" cy="28.6" r="2.7" fill="#ffb3c6" opacity="0.85" />
        <circle cx="22.7" cy="27.4" r="0.6" fill="#3f8a5a" />
        <circle cx="25.3" cy="27.4" r="0.6" fill="#3f8a5a" />
        <path d="M19.5 30.8q4.5 3.2 9 0" fill="none" stroke="#3f8a5a" strokeWidth="1.7" strokeLinecap="round" />
        <g fill="#ff8fb3">
          <circle cx="33.5" cy="8.1" r="3.1" />
          <circle cx="36.7" cy="10.5" r="3.1" />
          <circle cx="35.5" cy="14.2" r="3.1" />
          <circle cx="31.5" cy="14.2" r="3.1" />
          <circle cx="30.3" cy="10.5" r="3.1" />
        </g>
        <circle cx="33.5" cy="11.5" r="2.2" fill="#ffd95a" />
      </>
    ),
  },
  coral: {
    backdrop: "#bfeef5",
    art: (
      <>
        <path d="M17 24.5V15M31 24.5V15" fill="none" stroke="#ee6453" strokeWidth="3.6" strokeLinecap="round" />
        {/* Two claws held up beside the eyes; the wedge cut out of each is the colour of the backdrop. */}
        <circle cx="6.3" cy="22" r="5.3" fill="#ff8473" />
        <circle cx="41.7" cy="22" r="5.3" fill="#ff8473" />
        <path d="M6.3 22 3.2 15.5h6.2ZM41.7 22 38.6 15.5h6.2Z" fill="#bfeef5" />
        <ellipse cx="24" cy="33" rx="17.5" ry="11.5" fill="#ff8473" />
        <ellipse cx="24" cy="40.5" rx="9.5" ry="3.6" fill="#ffd9c9" />
        <circle cx="17" cy="11.5" r="6.3" fill="#fff" stroke="#ee6453" strokeWidth="1.4" />
        <circle cx="31" cy="11.5" r="6.3" fill="#fff" stroke="#ee6453" strokeWidth="1.4" />
        <circle cx="17.9" cy="12.3" r="3.1" fill={EYE} />
        <circle cx="31.9" cy="12.3" r="3.1" fill={EYE} />
        <circle cx="19" cy="11.1" r="1.1" fill="#fff" />
        <circle cx="33" cy="11.1" r="1.1" fill="#fff" />
        <circle cx="11.8" cy="33.5" r="2.9" fill="#ffb5a6" />
        <circle cx="36.2" cy="33.5" r="2.9" fill="#ffb5a6" />
        <path d="M17.5 32.5q6.5 6 13 0" fill="none" stroke="#a8382f" strokeWidth="2" strokeLinecap="round" />
        <polygon
          points="36.5,21.3 37.62,23.96 40.49,24.2 38.31,26.09 38.97,28.9 36.5,27.4 34.03,28.9 34.69,26.09 32.51,24.2 35.38,23.96"
          fill="#ffd95a"
          stroke="#ffd95a"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  mango: {
    backdrop: "#d7f2b8",
    art: (
      <>
        <circle cx="7.3" cy="23" r="6.6" fill="#a86b52" />
        <circle cx="40.7" cy="23" r="6.6" fill="#a86b52" />
        <circle cx="7.3" cy="23" r="3.5" fill="#ffe0bd" />
        <circle cx="40.7" cy="23" r="3.5" fill="#ffe0bd" />
        {/* The garland of flowers under his chin. */}
        <circle cx="11.8" cy="40.2" r="3.7" fill="#ff8fb3" />
        <circle cx="36.2" cy="40.2" r="3.7" fill="#ff8fb3" />
        <circle cx="17.9" cy="42.3" r="3.7" fill="#fff" />
        <circle cx="30.1" cy="42.3" r="3.7" fill="#fff" />
        <circle cx="24" cy="43" r="3.7" fill="#ffd95a" />
        <g fill="#ffd95a">
          <circle cx="11.8" cy="40.2" r="1.2" />
          <circle cx="36.2" cy="40.2" r="1.2" />
          <circle cx="17.9" cy="42.3" r="1.2" />
          <circle cx="30.1" cy="42.3" r="1.2" />
        </g>
        <circle cx="24" cy="43" r="1.2" fill="#ff8fb3" />
        <path d="M24 10.5q-4-3.5-2-7.5M24 10.5q0.5-4 4-5.5" fill="none" stroke="#8c543d" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="24" r="15" fill="#a86b52" />
        <circle cx="18.2" cy="21.8" r="6.6" fill="#ffe0bd" />
        <circle cx="29.8" cy="21.8" r="6.6" fill="#ffe0bd" />
        <ellipse cx="24" cy="30.3" rx="10" ry="7.2" fill="#ffe0bd" />
        <Eyes y={21.8} gap={5.7} size={2.3} />
        <circle cx="14.6" cy="29.3" r="2.4" fill="#f7a98f" />
        <circle cx="33.4" cy="29.3" r="2.4" fill="#f7a98f" />
        <circle cx="22.6" cy="27.9" r="0.75" fill="#5b3a2a" />
        <circle cx="25.4" cy="27.9" r="0.75" fill="#5b3a2a" />
        <path d="M19 31.2q5 4.2 10 0" fill="none" stroke="#5b3a2a" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  hattie: {
    backdrop: "#ffdca8",
    art: (
      <>
        {/* Prickles all round, and the coat they grow from. */}
        <polygon points={spikePoints(24, 26, 21.5, 16, 13, 152, 388)} fill="#94623f" stroke="#94623f" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="24" cy="26" r="16.8" fill="#b07a52" />
        <path
          d="M14.6 16.4l1.6-3.4 1.6 3.4M22.4 13.2l1.6-3.6 1.6 3.6M8.9 23.6l1.5-3.3 1.6 3.2M36 23.6l1.6-3.3 1.5 3.2"
          fill="none"
          stroke="#ecc898"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="13.2" cy="19.5" r="3.6" fill="#f3d2a8" />
        <circle cx="34.8" cy="19.5" r="3.6" fill="#f3d2a8" />
        <circle cx="13.2" cy="19.5" r="1.9" fill="#ffc9b8" />
        <circle cx="34.8" cy="19.5" r="1.9" fill="#ffc9b8" />
        <path d="M24 21.5c3.2-4.6 13-4 13 5 0 8.5-6.5 14.5-13 14.5S11 35 11 26.5c0-9 9.8-9.6 13-5Z" fill="#fde6c6" />
        <Eyes y={28} gap={6} />
        <circle cx="15.3" cy="33.2" r="2.6" fill="#ffb3a6" opacity="0.9" />
        <circle cx="32.7" cy="33.2" r="2.6" fill="#ffb3a6" opacity="0.9" />
        <ellipse cx="24" cy="32.6" rx="2.7" ry="2.1" fill="#4a2f2a" />
        <path d="M24 34.7v1.3M21.3 37.3q2.7 1.9 5.4 0" fill="none" stroke="#4a2f2a" strokeWidth="1.5" strokeLinecap="round" />
        {/* The apple she is carrying home on her prickles. */}
        <circle cx="32.5" cy="10.8" r="5.2" fill="#ee4b46" />
        <circle cx="30.7" cy="9.2" r="1.3" fill="#ffb3ad" />
        <path d="M32.7 6q0.3-1.9 1.6-2.8" fill="none" stroke="#7a5a3a" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M34.2 4.3q2.8-2.1 5.2-0.5-2 2.5-5.2 0.5Z" fill="#69b85c" />
      </>
    ),
  },
  sadie: {
    backdrop: "#cfe9ff",
    art: (
      <>
        {/* Her tail stands up behind her, taller than she is, with a pale tip. */}
        <ellipse cx="39.6" cy="25" rx="7.6" ry="17" fill="#ffdcae" transform="rotate(-4 39.6 25)" />
        <ellipse cx="40.1" cy="32" rx="7.6" ry="17" fill="#ee9650" transform="rotate(-4 40.1 32)" />
        <path d="M10.5 20.5 10 8 19.5 13.5Z" fill="#e07f3e" stroke="#e07f3e" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M37.5 20.5 38 8 28.5 13.5Z" fill="#e07f3e" stroke="#e07f3e" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M12.3 17 12 11.2 16.3 13.8Z" fill="#ffc9b8" />
        <path d="M35.7 17 36 11.2 31.7 13.8Z" fill="#ffc9b8" />
        <path d="M10 8.5 8.6 4.2 12.6 7.2Z" fill="#c4642a" stroke="#c4642a" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M38 8.5 39.4 4.2 35.4 7.2Z" fill="#c4642a" stroke="#c4642a" strokeWidth="1.2" strokeLinejoin="round" />
        <ellipse cx="24" cy="28.5" rx="15.5" ry="13.5" fill="#e07f3e" />
        <circle cx="17" cy="33.2" r="5.6" fill="#fff1dc" />
        <circle cx="31" cy="33.2" r="5.6" fill="#fff1dc" />
        <ellipse cx="24" cy="34.2" rx="6" ry="5" fill="#fff1dc" />
        <circle cx="14.8" cy="34.6" r="2.2" fill="#ffb3a6" opacity="0.9" />
        <circle cx="33.2" cy="34.6" r="2.2" fill="#ffb3a6" opacity="0.9" />
        <rect x="22.6" y="34.3" width="2.8" height="3.1" rx="0.6" fill="#fff" stroke="#e3c9a8" strokeWidth="0.5" />
        <ellipse cx="24" cy="30.8" rx="2.3" ry="1.7" fill="#4a2f2a" />
        <path d="M24 32.5v2M21.4 33.6q2.6 1.8 5.2 0" fill="none" stroke="#4a2f2a" strokeWidth="1.4" strokeLinecap="round" />
        <Eyes y={25.3} gap={6.6} size={2.4} />
        {/* An acorn's cap for a hat, worn a little crooked. */}
        <g transform="translate(-1.5 0) rotate(-11 24 14)">
          <path d="M15.2 15.2a8.8 7.6 0 0 1 17.6 0Z" fill="#8a5a3c" />
          <path d="M19.2 11.6q4.8-2.8 9.6 0" fill="none" stroke="#a9764f" strokeWidth="0.9" strokeLinecap="round" />
          <rect x="13.6" y="13.6" width="20.8" height="3.8" rx="1.9" fill="#a9764f" />
          <path d="M24 7.8q-0.2-2.6 1.8-3.8" fill="none" stroke="#a9764f" strokeWidth="2" strokeLinecap="round" />
        </g>
      </>
    ),
  },
  rosie: {
    backdrop: "#ffd9e6",
    art: (
      <>
        {/* Her ringed tail curls up beside her. */}
        <path d="M37.5 46Q45.5 37 41.5 24.5" fill="none" stroke="#cfd5e6" strokeWidth="9" strokeLinecap="round" />
        <path d="M37.5 46Q45.5 37 41.5 24.5" fill="none" stroke="#5c5c7c" strokeWidth="9" strokeDasharray="3.8 4.2" strokeDashoffset="-0.2" />
        <circle cx="10.8" cy="14.2" r="6.2" fill="#a3abc6" />
        <circle cx="37.2" cy="14.2" r="6.2" fill="#a3abc6" />
        <circle cx="10.8" cy="14.2" r="3.3" fill="#f6c1d2" />
        <circle cx="37.2" cy="14.2" r="3.3" fill="#f6c1d2" />
        <path d="M9.5 39.5q14.5 7.5 29 0l-1.5 6h-26Z" fill="#f783ac" />
        <ellipse cx="24" cy="27" rx="16.5" ry="14" fill="#a3abc6" />
        {/* Fluffy white cheeks, a white muzzle and white brows round her dark mask. */}
        <g fill="#fbf7f0">
          <path d="M10 30.5 5.6 35.4 11 36.6Z" stroke="#fbf7f0" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M38 30.5 42.4 35.4 37 36.6Z" stroke="#fbf7f0" strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="15.2" cy="33.3" rx="6.6" ry="5" />
          <ellipse cx="32.8" cy="33.3" rx="6.6" ry="5" />
          <ellipse cx="24" cy="35" rx="7.6" ry="5.6" />
          <ellipse cx="16.3" cy="21.9" rx="6" ry="2.3" transform="rotate(-14 16.3 21.9)" />
          <ellipse cx="31.7" cy="21.9" rx="6" ry="2.3" transform="rotate(14 31.7 21.9)" />
        </g>
        <g fill="#5c5c7c">
          <ellipse cx="16.8" cy="26.6" rx="7" ry="4.6" transform="rotate(-16 16.8 26.6)" />
          <ellipse cx="31.2" cy="26.6" rx="7" ry="4.6" transform="rotate(16 31.2 26.6)" />
          <ellipse cx="24" cy="26.2" rx="3.4" ry="2.6" />
        </g>
        <Eyes y={26.6} gap={7.2} />
        <circle cx="12.6" cy="34.6" r="2.2" fill="#ffb3c6" />
        <circle cx="35.4" cy="34.6" r="2.2" fill="#ffb3c6" />
        <ellipse cx="24" cy="31.9" rx="2.8" ry="2.1" fill="#3b2a33" />
        <path d="M24 34v1.4M21.1 36.6q2.9 2 5.8 0" fill="none" stroke="#3b2a33" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="24" cy="44.2" r="2.4" fill="#e0668f" />
      </>
    ),
  },
  tessa: {
    backdrop: "#ffe1d9",
    art: (
      <>
        {/* Her frill stands up behind her head like a big round collar. */}
        <ellipse cx="24" cy="20.5" rx="20" ry="16.5" fill="#ffb38f" />
        <g fill="#fff0b8">
          <circle cx="7" cy="18" r="1.9" />
          <circle cx="11.5" cy="10.5" r="1.9" />
          <circle cx="19" cy="6.2" r="1.9" />
          <circle cx="29" cy="6.2" r="1.9" />
          <circle cx="36.5" cy="10.5" r="1.9" />
          <circle cx="41" cy="18" r="1.9" />
        </g>
        <ellipse cx="24" cy="30.5" rx="14.5" ry="13" fill="#ff9a8b" />
        <g fill="#fffaf0" stroke="#fffaf0" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M15.2 22.4 12.8 11.5 20 19.8Z" />
          <path d="M32.8 22.4 35.2 11.5 28 19.8Z" />
          <path d="M22 34.4 24 28.6 26 34.4Z" />
        </g>
        <ellipse cx="24" cy="39.2" rx="6.2" ry="4.4" fill="#ffd27a" />
        <path d="M21 40.4q3 1.9 6 0" fill="none" stroke="#dfa245" strokeWidth="1.4" strokeLinecap="round" />
        <Eyes y={28.6} gap={7.6} />
        <circle cx="12.8" cy="34.4" r="2.6" fill="#ff7f8e" opacity="0.8" />
        <circle cx="35.2" cy="34.4" r="2.6" fill="#ff7f8e" opacity="0.8" />
        {/* A turquoise bow on one horn. */}
        <path d="M36.6 15.4 31.8 12.2v6.4ZM36.6 15.4l4.8-3.2v6.4Z" fill="#7fd9e8" stroke="#7fd9e8" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="36.6" cy="15.4" r="1.9" fill="#5cc3d6" />
      </>
    ),
  },
  stella: {
    backdrop: "#e9e0ff",
    art: (
      <>
        {/* Three of the plates that run down her back show over her head. */}
        <g fill="#ffd95a" stroke="#ffb347" strokeWidth="1.3" strokeLinejoin="round">
          <path d="M24 1.8 29.6 9.4 24 17.6 18.4 9.4Z" transform="rotate(-38 24 29)" />
          <path d="M24 1.8 29.6 9.4 24 17.6 18.4 9.4Z" transform="rotate(38 24 29)" />
          <path d="M24 1.8 29.6 9.4 24 17.6 18.4 9.4Z" />
        </g>
        <ellipse cx="24" cy="29.5" rx="16" ry="14.2" fill="#b79cf5" />
        <ellipse cx="24" cy="35.6" rx="9.4" ry="6.2" fill="#efe6ff" />
        <Eyes y={26.6} gap={7.2} />
        <circle cx="12.4" cy="32.6" r="2.7" fill="#ff9db6" opacity="0.8" />
        <circle cx="35.6" cy="32.6" r="2.7" fill="#ff9db6" opacity="0.8" />
        <circle cx="21.8" cy="33" r="0.9" fill="#9a7de0" />
        <circle cx="26.2" cy="33" r="0.9" fill="#9a7de0" />
        <path d="M19.6 36.6q4.4 2.9 8.8 0" fill="none" stroke="#9a7de0" strokeWidth="1.6" strokeLinecap="round" />
        {/* A pink flower behind her ear. */}
        <g fill="#ff8fb3">
          <circle cx="38.4" cy="15.2" r="2.5" />
          <circle cx="41.4" cy="19.2" r="2.5" />
          <circle cx="38.6" cy="23" r="2.5" />
          <circle cx="34.4" cy="21.4" r="2.5" />
          <circle cx="34.2" cy="16.8" r="2.5" />
        </g>
        <circle cx="37.6" cy="19.2" r="2.1" fill="#fff3b0" />
      </>
    ),
  },
  rory: {
    backdrop: "#dcf5d6",
    art: (
      <>
        <path d="M9.5 40q14.5 7.5 29 0l-1.5 6.5h-26Z" fill="#ff8f6b" />
        <ellipse cx="24" cy="25.5" rx="16.5" ry="15" fill="#7fd67a" />
        <g fill="#4fa85c">
          <ellipse cx="16.6" cy="13" rx="3" ry="1.8" transform="rotate(-24 16.6 13)" />
          <ellipse cx="24" cy="11" rx="3.1" ry="1.8" />
          <ellipse cx="31.4" cy="13" rx="3" ry="1.8" transform="rotate(24 31.4 13)" />
        </g>
        <ellipse cx="24" cy="33.2" rx="12.4" ry="7.4" fill="#fff6c9" />
        {/* A wide smile with a row of little round teeth. */}
        <g fill="#fff" stroke="#d8e9b0" strokeWidth="0.5">
          <circle cx="15.8" cy="33.8" r="1.7" />
          <circle cx="19.8" cy="35.3" r="1.7" />
          <circle cx="24" cy="35.8" r="1.7" />
          <circle cx="28.2" cy="35.3" r="1.7" />
          <circle cx="32.2" cy="33.8" r="1.7" />
        </g>
        <path d="M12 31.2q12 7 24 0" fill="none" stroke="#3f8f4d" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="20.6" cy="28.2" r="0.95" fill="#5dbb62" />
        <circle cx="27.4" cy="28.2" r="0.95" fill="#5dbb62" />
        <Eyes y={21.6} gap={7} size={2.4} />
        {/* Kind brows, raised in the middle. */}
        <path d="M13.2 17.4l6.2-1.9M34.8 17.4l-6.2-1.9" fill="none" stroke="#4fa85c" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="11.4" cy="28.4" r="2.5" fill="#ff9d8f" opacity="0.8" />
        <circle cx="36.6" cy="28.4" r="2.5" fill="#ff9d8f" opacity="0.8" />
        <circle cx="24" cy="44.6" r="2.5" fill="#ec6f4c" />
      </>
    ),
  },
  benny: {
    backdrop: "#d9f0ff",
    art: (
      <>
        {/* His long neck comes up from far below. */}
        <path d="M24 52V25" fill="none" stroke="#7cc4f5" strokeWidth="13.5" strokeLinecap="round" />
        <g fill="#a9dcff">
          <circle cx="21" cy="35.5" r="2.1" />
          <circle cx="27.6" cy="40.5" r="1.7" />
          <circle cx="22" cy="44.8" r="1.5" />
        </g>
        {/* A leaf he is still chewing. */}
        <path d="M30 26.2q6.2-5.6 12-1q-5.2 5.4-12 1Z" fill="#69c765" stroke="#4fae55" strokeWidth="1" strokeLinejoin="round" />
        <path d="M31.5 26q4.5-1.6 8.6-0.6" fill="none" stroke="#4fae55" strokeWidth="0.9" strokeLinecap="round" />
        <ellipse cx="24" cy="19" rx="13.5" ry="11.5" fill="#7cc4f5" />
        <g fill="#a9dcff">
          <circle cx="17.5" cy="10.8" r="1.6" />
          <circle cx="29.5" cy="9.8" r="1.3" />
        </g>
        <Eyes y={17} gap={5.8} size={2.2} />
        <circle cx="14.4" cy="22.4" r="2.5" fill="#ff9db6" opacity="0.8" />
        <circle cx="33.6" cy="22.4" r="2.5" fill="#ff9db6" opacity="0.8" />
        <circle cx="22" cy="22.6" r="0.85" fill="#57a9e6" />
        <circle cx="26" cy="22.6" r="0.85" fill="#57a9e6" />
        <path d="M20 25.6q4 2.6 8 0" fill="none" stroke="#3f8fd0" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  annie: {
    backdrop: "#ffe8c7",
    art: (
      <>
        <g fill="#fffaf0" stroke="#fffaf0" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M9.5 21 3.8 17.8 7.6 26Z" />
          <path d="M38.5 21 44.2 17.8 40.4 26Z" />
        </g>
        <ellipse cx="24" cy="29.5" rx="16.5" ry="13.2" fill="#ffb565" />
        {/* A helmet of knobbly armour. */}
        <path d="M8.2 23.6a15.8 13.6 0 0 1 31.6 0Z" fill="#5cc8be" />
        <path d="M8.2 23.6h31.6" fill="none" stroke="#3faea4" strokeWidth="1.6" strokeLinecap="round" />
        <g fill="#c9f2ec">
          <circle cx="14.6" cy="18" r="1.8" />
          <circle cx="24" cy="13.6" r="1.8" />
          <circle cx="33.4" cy="18" r="1.8" />
          <circle cx="19" cy="15" r="1.4" />
          <circle cx="29" cy="15" r="1.4" />
          <circle cx="24" cy="19.4" r="1.5" />
        </g>
        <ellipse cx="24" cy="35.2" rx="9.8" ry="6" fill="#fff0cf" />
        <Eyes y={28.6} gap={7.6} />
        <circle cx="11.8" cy="33.4" r="2.6" fill="#ff8f8f" opacity="0.8" />
        <circle cx="36.2" cy="33.4" r="2.6" fill="#ff8f8f" opacity="0.8" />
        <circle cx="21.8" cy="33" r="0.9" fill="#f0963f" />
        <circle cx="26.2" cy="33" r="0.9" fill="#f0963f" />
        <path d="M19.8 36.4q4.2 2.8 8.4 0" fill="none" stroke="#e08a35" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  ellie: {
    backdrop: "#fff0c4",
    art: (
      <>
        {/* Big round ears, pink inside. */}
        <ellipse cx="8.6" cy="25.5" rx="8" ry="10.2" fill="#a9b5dc" />
        <ellipse cx="39.4" cy="25.5" rx="8" ry="10.2" fill="#a9b5dc" />
        <ellipse cx="9.4" cy="26" rx="5" ry="7" fill="#ffc4d2" />
        <ellipse cx="38.6" cy="26" rx="5" ry="7" fill="#ffc4d2" />
        <ellipse cx="24" cy="26" rx="13.5" ry="13" fill="#a9b5dc" />
        {/* Her trunk, curled up at the end. */}
        <path d="M24 30.5v8.6q0 4.2 3.8 4.2" fill="none" stroke="#a9b5dc" strokeWidth="6" strokeLinecap="round" />
        <path d="M22.2 34.2h3.6M22.2 37.6h3.6" fill="none" stroke="#8c99c6" strokeWidth="1" strokeLinecap="round" />
        <Eyes y={25} gap={5.6} />
        <circle cx="14.8" cy="30.6" r="2.4" fill="#ff9db6" opacity="0.8" />
        <circle cx="33.2" cy="30.6" r="2.4" fill="#ff9db6" opacity="0.8" />
        {/* Her sun hat, with a teal band and a pink flower. */}
        <path d="M15.4 14.6a8.6 8.6 0 0 1 17.2 0Z" fill="#ffe39a" />
        <ellipse cx="24" cy="15" rx="15" ry="3" fill="#ffe39a" stroke="#efc566" strokeWidth="1" />
        <path d="M15.6 12.8h16.8" fill="none" stroke="#4fc3b4" strokeWidth="2.4" />
        <g fill="#ff8fb3">
          <circle cx="29.6" cy="9.6" r="1.6" />
          <circle cx="31.7" cy="11.4" r="1.6" />
          <circle cx="30.8" cy="13.8" r="1.6" />
          <circle cx="28.2" cy="13.6" r="1.6" />
          <circle cx="27.6" cy="11.1" r="1.6" />
        </g>
        <circle cx="29.6" cy="11.9" r="1.2" fill="#ffe066" />
      </>
    ),
  },
  gigi: {
    backdrop: "#e3f4cf",
    art: (
      <>
        {/* Her long neck, with patches, comes up from below. */}
        <path d="M24 52V30" fill="none" stroke="#ffd56e" strokeWidth="12.5" strokeLinecap="round" />
        <g fill="#e0874a">
          <ellipse cx="20.6" cy="40.5" rx="2.4" ry="1.9" />
          <ellipse cx="27.6" cy="44.5" rx="2.2" ry="1.8" />
          <ellipse cx="27" cy="36.4" rx="1.6" ry="1.3" />
        </g>
        {/* Two little horns with dark knobs, and her ears out to the sides. */}
        <path d="M19 12.5 18 5.6M29 12.5 30 5.6" fill="none" stroke="#f3b94c" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="17.9" cy="4.8" r="2.4" fill="#9b5f3c" />
        <circle cx="30.1" cy="4.8" r="2.4" fill="#9b5f3c" />
        <ellipse cx="9.6" cy="16.4" rx="6" ry="2.7" fill="#ffd56e" transform="rotate(-18 9.6 16.4)" />
        <ellipse cx="38.4" cy="16.4" rx="6" ry="2.7" fill="#ffd56e" transform="rotate(18 38.4 16.4)" />
        <ellipse cx="24" cy="20.5" rx="12" ry="10.5" fill="#ffd56e" />
        <ellipse cx="24" cy="29.5" rx="9.2" ry="7" fill="#fff1d2" />
        <circle cx="21" cy="28.2" r="0.9" fill="#9b5f3c" />
        <circle cx="27" cy="28.2" r="0.9" fill="#9b5f3c" />
        <path d="M20.6 31.6q3.4 2.6 6.8 0" fill="none" stroke="#9b5f3c" strokeWidth="1.5" strokeLinecap="round" />
        <Eyes y={19.6} gap={5.4} />
        <circle cx="14.4" cy="24.6" r="2.3" fill="#ff9d8f" opacity="0.8" />
        <circle cx="33.6" cy="24.6" r="2.3" fill="#ff9d8f" opacity="0.8" />
        {/* A purple flower by her ear. */}
        <g fill="#c79bff">
          <circle cx="11.6" cy="9.8" r="1.9" />
          <circle cx="14" cy="11.4" r="1.9" />
          <circle cx="13.2" cy="14.2" r="1.9" />
          <circle cx="10.2" cy="14.2" r="1.9" />
          <circle cx="9.3" cy="11.4" r="1.9" />
        </g>
        <circle cx="11.7" cy="12.3" r="1.4" fill="#fff3b0" />
      </>
    ),
  },
  hugo: {
    backdrop: "#d3efff",
    art: (
      <>
        {/* Little round ears, pink inside. */}
        <circle cx="13.6" cy="11.6" r="3.8" fill="#a68dcf" />
        <circle cx="34.4" cy="11.6" r="3.8" fill="#a68dcf" />
        <circle cx="13.6" cy="11.6" r="1.9" fill="#ffb3c6" />
        <circle cx="34.4" cy="11.6" r="1.9" fill="#ffb3c6" />
        <ellipse cx="24" cy="21" rx="14" ry="11.5" fill="#a68dcf" />
        {/* His wide, round muzzle. */}
        <ellipse cx="24" cy="32.4" rx="17" ry="10.6" fill="#dcc2ec" />
        <ellipse cx="18.4" cy="29" rx="1.7" ry="1.2" fill="#5d457a" />
        <ellipse cx="29.6" cy="29" rx="1.7" ry="1.2" fill="#5d457a" />
        <path d="M17.4 35.2q6.6 4.6 13.2 0" fill="none" stroke="#5d457a" strokeWidth="1.8" strokeLinecap="round" />
        <Eyes y={18.4} gap={6} />
        <circle cx="10.4" cy="25.6" r="2.4" fill="#ff9db6" opacity="0.8" />
        <circle cx="37.6" cy="25.6" r="2.4" fill="#ff9db6" opacity="0.8" />
        {/* A lily pad on his head, with a white lily on it. */}
        <ellipse cx="24" cy="9.8" rx="6.8" ry="2.4" fill="#79c98a" />
        <g fill="#fff">
          <ellipse cx="22.2" cy="7.6" rx="1.4" ry="2.3" transform="rotate(-35 22.2 7.6)" />
          <ellipse cx="25.8" cy="7.6" rx="1.4" ry="2.3" transform="rotate(35 25.8 7.6)" />
          <ellipse cx="24" cy="6.8" rx="1.4" ry="2.4" />
        </g>
        <circle cx="24" cy="8.4" r="1.1" fill="#ffd95a" />
      </>
    ),
  },
  zara: {
    backdrop: "#ffe0ea",
    art: (
      <>
        {/* Pointed ears, pink inside, and a stripy tuft of mane between them. */}
        <path d="M15.6 14.4 11 3.6 20.6 10Z" fill="#fdfbf6" stroke="#fdfbf6" strokeWidth="2" strokeLinejoin="round" />
        <path d="M32.4 14.4 37 3.6 27.4 10Z" fill="#fdfbf6" stroke="#fdfbf6" strokeWidth="2" strokeLinejoin="round" />
        <path d="M15.4 11.6 13 5.8 18.2 9.4Z" fill="#ffc4d2" />
        <path d="M32.6 11.6 35 5.8 29.8 9.4Z" fill="#ffc4d2" />
        <path d="M21 10.6q3-6.4 6 0Z" fill="#40466a" />
        <ellipse cx="24" cy="23" rx="11.5" ry="12.5" fill="#fdfbf6" />
        {/* Stripes down her cheeks. */}
        <g fill="none" stroke="#40466a" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12.8 20.4q2.4 1 3.4 3.4M12.9 26.6q2 0.6 3 2.6" />
          <path d="M35.2 20.4q-2.4 1-3.4 3.4M35.1 26.6q-2 0.6-3 2.6" />
          <path d="M21 13.4q3 1.6 6 0" />
        </g>
        <ellipse cx="24" cy="34" rx="9" ry="7.4" fill="#565c80" />
        <ellipse cx="20.6" cy="33.2" rx="1.4" ry="1.1" fill="#2f3450" />
        <ellipse cx="27.4" cy="33.2" rx="1.4" ry="1.1" fill="#2f3450" />
        <path d="M20.8 37.4q3.2 2 6.4 0" fill="none" stroke="#fdfbf6" strokeWidth="1.4" strokeLinecap="round" />
        <Eyes y={22} gap={5.6} />
        <circle cx="16" cy="27.2" r="2.2" fill="#ffaec2" opacity="0.85" />
        <circle cx="32" cy="27.2" r="2.2" fill="#ffaec2" opacity="0.85" />
        {/* A pink bow in her mane. */}
        <path d="M24 8.6 17.8 5.2v6.8ZM24 8.6l6.2-3.4v6.8Z" fill="#ff8fb3" stroke="#ff8fb3" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="24" cy="8.6" r="2.2" fill="#ff6f9f" />
      </>
    ),
  },
  mika: {
    backdrop: "#fff2c6",
    art: (
      <>
        <circle cx="11.6" cy="18" r="3.4" fill="#7a5236" />
        <circle cx="36.4" cy="18" r="3.4" fill="#7a5236" />
        <ellipse cx="24" cy="21.5" rx="12.4" ry="13" fill="#e4b37b" />
        <ellipse cx="24" cy="27.4" rx="8.2" ry="7.6" fill="#fff0d6" />
        {/* The dark patches round her eyes. */}
        <ellipse cx="18" cy="20.2" rx="4.8" ry="4.1" fill="#7a5236" transform="rotate(-18 18 20.2)" />
        <ellipse cx="30" cy="20.2" rx="4.8" ry="4.1" fill="#7a5236" transform="rotate(18 30 20.2)" />
        <circle cx="18" cy="20.2" r="2.5" fill="#fff" />
        <circle cx="30" cy="20.2" r="2.5" fill="#fff" />
        <Eyes y={20.2} gap={6} size={1.9} />
        <ellipse cx="24" cy="27.6" rx="2" ry="1.5" fill="#4a2f2a" />
        <path d="M24 29v1.4M21.6 31.4q2.4 1.8 4.8 0" fill="none" stroke="#a87650" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="14.6" cy="27.4" r="2.2" fill="#ffad9a" opacity="0.85" />
        <circle cx="33.4" cy="27.4" r="2.2" fill="#ffad9a" opacity="0.85" />
        {/* Her binoculars, on a strap round her neck. */}
        <path d="M14 33q1 8 5.6 8.6M34 33q-1 8-5.6 8.6" fill="none" stroke="#ff8f6b" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="21.6" y="40.4" width="4.8" height="2.6" rx="1" fill="#3f4e6c" />
        <circle cx="19.4" cy="42" r="3.6" fill="#55688c" />
        <circle cx="28.6" cy="42" r="3.6" fill="#55688c" />
        <circle cx="19.4" cy="42" r="1.9" fill="#9fe3ff" />
        <circle cx="28.6" cy="42" r="1.9" fill="#9fe3ff" />
      </>
    ),
  },
  lulu: {
    backdrop: "#ffe9c9",
    art: (
      <>
        {/* Little round ears high on her head, pink inside. */}
        <ellipse cx="12.4" cy="15.6" rx="3.8" ry="3.1" fill="#a87545" />
        <ellipse cx="35.6" cy="15.6" rx="3.8" ry="3.1" fill="#a87545" />
        <ellipse cx="12.6" cy="15.8" rx="2" ry="1.5" fill="#e8a98a" />
        <ellipse cx="35.4" cy="15.8" rx="2" ry="1.5" fill="#e8a98a" />
        {/* A big blunt head, with a wide darker snout and a calm little smile. */}
        <rect x="9.4" y="14.2" width="29.2" height="27" rx="12.4" fill="#c9935f" />
        <rect x="12.6" y="26.6" width="22.8" height="15.6" rx="7.8" fill="#a8794f" />
        <ellipse cx="24" cy="30.8" rx="5.4" ry="2.3" fill="#5b3a2a" />
        <path d="M20.6 36.4q3.4 2.2 6.8 0" fill="none" stroke="#5b3a2a" strokeWidth="1.5" strokeLinecap="round" />
        <Eyes y={22.2} gap={7} size={2} />
        <circle cx="12.8" cy="27.4" r="2.3" fill="#ff9d8f" opacity="0.8" />
        <circle cx="35.2" cy="27.4" r="2.3" fill="#ff9d8f" opacity="0.8" />
        {/* The little orange balanced on her head, with a leaf on its stalk. */}
        <circle cx="24" cy="10" r="5.4" fill="#ffa53a" />
        <circle cx="22.2" cy="8.4" r="1.4" fill="#ffc876" />
        <path d="M24 4.8V3.2" fill="none" stroke="#6f4b33" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M24.4 3.6q3.6-2.4 5.8 0.6q-3.6 1.6-5.8-0.6Z" fill="#57b85a" />
      </>
    ),
  },
  cleo: {
    backdrop: "#ffe0ec",
    art: (
      <>
        {/* The helmet of a crest rising behind her head, with sunny spots. */}
        <path d="M11 25Q11.6 6.4 24 4.4Q36.4 6.4 37 25Z" fill="#4fc9a0" />
        <circle cx="18.6" cy="12.4" r="1.7" fill="#ffe066" />
        <circle cx="26.6" cy="9.6" r="1.4" fill="#ffe066" />
        <circle cx="31" cy="15.4" r="1.6" fill="#ffe066" />
        <ellipse cx="24" cy="28.4" rx="15.6" ry="13" fill="#6fdcb2" />
        <ellipse cx="24" cy="36" rx="10" ry="5.2" fill="#eafbd2" />
        {/* Her eyes look out from little turrets. */}
        <circle cx="13.4" cy="25.4" r="6.2" fill="#6fdcb2" stroke="#3fb894" strokeWidth="1.4" />
        <circle cx="34.6" cy="25.4" r="6.2" fill="#6fdcb2" stroke="#3fb894" strokeWidth="1.4" />
        <circle cx="13.4" cy="25.4" r="3.6" fill="#fff" />
        <circle cx="34.6" cy="25.4" r="3.6" fill="#fff" />
        <Eyes y={25.4} gap={10.6} size={2.1} />
        {/* A wide smile. */}
        <path d="M16 32.6q8 6.2 16 0" fill="none" stroke="#2b6e5c" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="12.2" cy="34" r="2.2" fill="#ff9db6" opacity="0.8" />
        <circle cx="35.8" cy="34" r="2.2" fill="#ff9db6" opacity="0.8" />
        {/* A pink flower tucked against her crest. */}
        <g fill="#ff8fb3">
          <circle cx="34" cy="6.4" r="1.8" />
          <circle cx="36.4" cy="8" r="1.8" />
          <circle cx="35.6" cy="10.8" r="1.8" />
          <circle cx="32.6" cy="10.8" r="1.8" />
          <circle cx="31.7" cy="8" r="1.8" />
        </g>
        <circle cx="34.1" cy="8.8" r="1.3" fill="#ffe066" />
      </>
    ),
  },
  toby: {
    backdrop: "#d6f1ff",
    art: (
      <>
        <ellipse cx="24" cy="27.6" rx="14.6" ry="14.4" fill="#3f4775" />
        {/* His sunny bib. */}
        <path d="M13 35q11 9 22 0q-2.4 8.4-11 8.6q-8.6-0.2-11-8.6Z" fill="#fff1b8" />
        {/* Sky-blue rings round his eyes. */}
        <circle cx="18" cy="24.4" r="4.3" fill="#8fdcf5" />
        <circle cx="30" cy="24.4" r="4.3" fill="#8fdcf5" />
        <Eyes y={24.4} gap={6} size={2.2} />
        <circle cx="12" cy="30.6" r="2.2" fill="#ff9db6" opacity="0.85" />
        {/* His great rainbow beak: green at the base, orange, and a red tip. */}
        <path d="M21.4 28.4Q31.4 25 42.2 33.2Q43 37.2 39 37.8Q30.6 36.4 22.4 34.6Z" fill="#ffa53a" />
        <path d="M36 30.4Q40 31.6 42.2 33.2Q43 37.2 39 37.8Q37.2 37.6 36 37.2Z" fill="#ff6b6b" />
        <path d="M21.4 28.4Q24 27.2 26.6 26.8V35.6Q24.4 35.1 22.4 34.6Z" fill="#9edc5e" />
        <path d="M23.2 31.6Q31 31.8 40.6 35.4" fill="none" stroke="#e0832a" strokeWidth="1" strokeLinecap="round" />
        {/* His yellow rain hat. */}
        <path d="M12.6 15.4a11.4 9.4 0 0 1 22.8 0Z" fill="#ffd43b" />
        <ellipse cx="24" cy="15.6" rx="15.4" ry="3.1" fill="#f5b921" />
      </>
    ),
  },
  fern: {
    backdrop: "#ffe7d6",
    art: (
      <>
        {/* Big round eyes up on top of her head, white all round. */}
        <circle cx="14.6" cy="15.6" r="7.4" fill="#8fd65e" />
        <circle cx="33.4" cy="15.6" r="7.4" fill="#8fd65e" />
        <ellipse cx="24" cy="29.4" rx="18.4" ry="13.6" fill="#8fd65e" />
        <circle cx="14.6" cy="15.4" r="4.8" fill="#fff" />
        <circle cx="33.4" cy="15.4" r="4.8" fill="#fff" />
        <Eyes y={15.6} gap={9.4} size={2.6} />
        <ellipse cx="24" cy="36.6" rx="12" ry="6" fill="#fff4c4" />
        <g fill="#5aa845">
          <circle cx="31.6" cy="26.4" r="1.6" />
          <circle cx="14.8" cy="25" r="1.3" />
          <circle cx="35.6" cy="22.6" r="1" />
        </g>
        <circle cx="22" cy="26" r="0.8" fill="#3d6b35" />
        <circle cx="26" cy="26" r="0.8" fill="#3d6b35" />
        {/* The widest smile on the island. */}
        <path d="M10.8 30.4q13.2 9.8 26.4 0" fill="none" stroke="#3d6b35" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="10.6" cy="34.4" r="2.4" fill="#ff9d9d" opacity="0.8" />
        <circle cx="37.4" cy="34.4" r="2.4" fill="#ff9d9d" opacity="0.8" />
        {/* A flower by one eye. */}
        <g fill="#ff8fb3">
          <circle cx="41.2" cy="7.6" r="1.8" />
          <circle cx="43.6" cy="9.2" r="1.8" />
          <circle cx="42.8" cy="12" r="1.8" />
          <circle cx="39.8" cy="12" r="1.8" />
          <circle cx="38.9" cy="9.2" r="1.8" />
        </g>
        <circle cx="41.3" cy="10" r="1.3" fill="#ffe066" />
      </>
    ),
  },
  sasha: {
    backdrop: "#fff0d6",
    art: (
      <>
        {/* Soft, shaggy fur all round her pale face. */}
        <polygon points={spikePoints(24, 27, 17.2, 14.6, 18, 0, 360)} fill="#b8977a" stroke="#b8977a" strokeWidth="1.4" strokeLinejoin="round" />
        <ellipse cx="24" cy="28" rx="12.2" ry="10.8" fill="#f4e6cf" />
        {/* The dark stripes her sleepy eyes sit in. */}
        <path d="M12.2 27.4q2.6-6 9.6-3q-1.2 4.4-9.6 3Z" fill="#6b4f3d" />
        <path d="M35.8 27.4q-2.6-6-9.6-3q1.2 4.4 9.6 3Z" fill="#6b4f3d" />
        <path d="M16.2 25.6q1.8 1.2 3.6 0M28.2 25.6q1.8 1.2 3.6 0" fill="none" stroke="#f4e6cf" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="24" cy="30" rx="2.7" ry="1.9" fill="#3f2c25" />
        <path d="M20.8 33.4q3.2 2.2 6.4 0" fill="none" stroke="#3f2c25" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="15.2" cy="32" r="2.2" fill="#ffad9a" opacity="0.85" />
        <circle cx="32.8" cy="32" r="2.2" fill="#ffad9a" opacity="0.85" />
        {/* Her nightcap, flopping over, with a white trim, a pom-pom and a star. */}
        <path d="M10.6 16.4Q13.6 4.4 26.4 4Q36 4.6 42 12.4Q38.2 11.4 35.6 14.4Z" fill="#9cb0f2" />
        <path d="M10.2 17q13.8-6.6 27.4-2.8" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="42.4" cy="13.2" r="2.7" fill="#ffffff" />
        <polygon points={spikePoints(23.4, 9.6, 3, 1.3, 5, -126, 234)} fill="#ffd43b" />
      </>
    ),
  },
  mimi: {
    backdrop: "#d4f1e4",
    art: (
      <>
        {/* Two round ears as big as her cheeks, pink inside. */}
        <circle cx="10.4" cy="14" r="9" fill="#b8afd8" />
        <circle cx="37.6" cy="14" r="9" fill="#b8afd8" />
        <circle cx="10.4" cy="14" r="5.6" fill="#ffb8cf" />
        <circle cx="37.6" cy="14" r="5.6" fill="#ffb8cf" />
        <ellipse cx="24" cy="28.6" rx="15.4" ry="13.8" fill="#cfc8e6" />
        <ellipse cx="24" cy="34" rx="7.2" ry="5.2" fill="#f8f3ff" />
        <Eyes y={26.4} gap={6.6} />
        <ellipse cx="24" cy="31.6" rx="2.2" ry="1.6" fill="#ff86ab" />
        <path d="M24 33.2v1.2M21.2 35.6q2.8 2 5.6 0" fill="none" stroke="#6a5f8f" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="12.8" cy="31.4" r="2.5" fill="#ff9db6" opacity="0.8" />
        <circle cx="35.2" cy="31.4" r="2.5" fill="#ff9db6" opacity="0.8" />
        {/* Her yellow bow, between her ears. */}
        <path d="M24 13.4 17 9.6v7.6ZM24 13.4 31 9.6v7.6Z" fill="#ffd43b" stroke="#ffd43b" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="24" cy="13.4" r="2.6" fill="#f0a81c" />
      </>
    ),
  },
  luna: {
    backdrop: "#fff0c9",
    art: (
      <>
        {/* Pointed ears, pink inside. */}
        <path d="M9 22 10.6 5.6 21.6 13.4Z" fill="#6268b5" stroke="#6268b5" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M39 22 37.4 5.6 26.4 13.4Z" fill="#6268b5" stroke="#6268b5" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M12.4 16.6 13 9.8 17.8 13.2Z" fill="#ffb3c8" />
        <path d="M35.6 16.6 35 9.8 30.2 13.2Z" fill="#ffb3c8" />
        {/* Her pink collar. */}
        <path d="M11 37.6q13 8.6 26 0l-1 7.4H12Z" fill="#ff7fa8" />
        <ellipse cx="24" cy="27.6" rx="16" ry="14.4" fill="#6268b5" />
        {/* The little moon on her forehead. */}
        <circle cx="24" cy="18.4" r="3.4" fill="#ffe27a" />
        <circle cx="25.8" cy="17.4" r="3" fill="#6268b5" />
        <ellipse cx="24" cy="33.6" rx="7.6" ry="5.2" fill="#f6f3ff" />
        <Eyes y={26.6} gap={6.8} />
        <path d="M22 30.6h4l-2 2.4Z" fill="#ff86ab" stroke="#ff86ab" strokeWidth="1" strokeLinejoin="round" />
        <path d="M24 33.4v1M20.8 35.4q1.6 1.7 3.2-.4q1.6 2.1 3.2.4" fill="none" stroke="#2e3166" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="12.4" cy="31" r="2.4" fill="#ff9db6" opacity="0.85" />
        <circle cx="35.6" cy="31" r="2.4" fill="#ff9db6" opacity="0.85" />
        {/* The gold star on her collar. */}
        <polygon points={spikePoints(24, 44, 3, 1.3, 5, -126, 234)} fill="#ffd43b" />
      </>
    ),
  },
  cosmo: {
    backdrop: "#ffdfe8",
    art: (
      <>
        {/* His blue collar. */}
        <path d="M11.4 36q12.6 9 25.2 0l-1 8.6H12.4Z" fill="#4dabf7" />
        {/* Long ears that flop down. */}
        <ellipse cx="8.6" cy="25.4" rx="5.2" ry="11" fill="#9a6238" transform="rotate(9 8.6 25.4)" />
        <ellipse cx="39.4" cy="25.4" rx="5.2" ry="11" fill="#9a6238" transform="rotate(-9 39.4 25.4)" />
        <ellipse cx="24" cy="25.6" rx="14.8" ry="14.6" fill="#f4d9a0" />
        {/* The brown patch round one eye. */}
        <ellipse cx="30.8" cy="22.6" rx="5.4" ry="6" fill="#b67c48" transform="rotate(-12 30.8 22.6)" />
        <ellipse cx="24" cy="32.4" rx="8.2" ry="6.2" fill="#fff7e6" />
        <Eyes y={23} gap={6.6} />
        <ellipse cx="24" cy="29.4" rx="3.1" ry="2.3" fill="#3b2a26" />
        <circle cx="23" cy="28.6" r="0.8" fill="#fff" opacity="0.6" />
        <path d="M24 31.8v1.8M20.4 34.2q1.8 2 3.6-.6q1.8 2.6 3.6.6" fill="none" stroke="#3b2a26" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M22.3 35.2q1.7 4.2 3.4 0Z" fill="#ff8fa3" stroke="#ff8fa3" strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="13" cy="29.4" r="2.4" fill="#ffab9a" opacity="0.85" />
        <circle cx="35" cy="29.4" r="2.4" fill="#ffab9a" opacity="0.85" />
        {/* The gold tag on his collar. */}
        <polygon points={spikePoints(24, 43.4, 3.2, 1.4, 5, -126, 234)} fill="#ffd43b" />
      </>
    ),
  },
  nova: {
    backdrop: "#cfe6ff",
    art: (
      <>
        {/* Her blue collar. */}
        <path d="M12 36.4q12 8.6 24 0l-.8 8H12.8Z" fill="#5aa9ff" />
        {/* Little horns, and ears that stick out sideways. */}
        <path d="M15.4 14.6q-2.6-4.6-.6-8.6q3.4 2.2 4.4 6.6Z" fill="#f3dfae" />
        <path d="M32.6 14.6q2.6-4.6.6-8.6q-3.4 2.2-4.4 6.6Z" fill="#f3dfae" />
        <ellipse cx="7" cy="19.6" rx="5.8" ry="3.5" fill="#fffaf2" transform="rotate(-16 7 19.6)" />
        <ellipse cx="41" cy="19.6" rx="5.8" ry="3.5" fill="#fffaf2" transform="rotate(16 41 19.6)" />
        <ellipse cx="7.2" cy="19.8" rx="3.4" ry="1.8" fill="#ffb7c5" transform="rotate(-16 7.2 19.8)" />
        <ellipse cx="40.8" cy="19.8" rx="3.4" ry="1.8" fill="#ffb7c5" transform="rotate(16 40.8 19.8)" />
        <ellipse cx="24" cy="25.5" rx="14.6" ry="14" fill="#fffaf2" />
        {/* A dark patch on top of her head, following its edge. */}
        <path d="M25 11.54A14.6 14 0 0 1 36.2 17.8Q32.6 20.4 29 18.2Q25.4 15.8 25 11.54Z" fill="#5b4a6e" />
        <Eyes y={23.4} gap={6.6} />
        {/* Her big pink muzzle. */}
        <ellipse cx="24" cy="33.4" rx="10.6" ry="7" fill="#ffc2cf" />
        <ellipse cx="20.2" cy="32.2" rx="1.3" ry="1.8" fill="#d67f97" />
        <ellipse cx="27.8" cy="32.2" rx="1.3" ry="1.8" fill="#d67f97" />
        <path d="M20.6 36.6q3.4 2.2 6.8 0" fill="none" stroke="#b5677f" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="11.6" cy="27.4" r="2.3" fill="#ff9db6" opacity="0.8" />
        <circle cx="36.4" cy="27.4" r="2.3" fill="#ff9db6" opacity="0.8" />
        {/* The bell on her collar. */}
        <path d="M21 45.4q.4-4.6 3-4.6t3 4.6Z" fill="#ffd43b" />
        <circle cx="24" cy="45.8" r="1" fill="#e0a52c" />
      </>
    ),
  },
  dusty: {
    backdrop: "#e6ddff",
    art: (
      <>
        {/* Ears that stick out sideways. */}
        <ellipse cx="7.8" cy="25" rx="5.8" ry="3.1" fill="#a47a58" transform="rotate(-14 7.8 25)" />
        <ellipse cx="40.2" cy="25" rx="5.8" ry="3.1" fill="#a47a58" transform="rotate(14 40.2 25)" />
        <ellipse cx="8" cy="25.2" rx="3.4" ry="1.5" fill="#f2b6a6" transform="rotate(-14 8 25.2)" />
        <ellipse cx="40" cy="25.2" rx="3.4" ry="1.5" fill="#f2b6a6" transform="rotate(14 40 25.2)" />
        <ellipse cx="24" cy="28.8" rx="13" ry="13.2" fill="#b88f6c" />
        <ellipse cx="24" cy="34.6" rx="7.4" ry="5.4" fill="#d6b292" />
        <Eyes y={27.2} gap={6} />
        <ellipse cx="24" cy="32.4" rx="2.4" ry="1.7" fill="#5a3d2e" />
        <path d="M24 34.2v1.2M21.2 36.4q2.8 2 5.6 0" fill="none" stroke="#5a3d2e" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="13.8" cy="31.8" r="2.3" fill="#ff9d8f" opacity="0.85" />
        <circle cx="34.2" cy="31.8" r="2.3" fill="#ff9d8f" opacity="0.85" />
        {/* A fluffy cloud of wool on top of his head. */}
        <g fill="#fff8ec" stroke="#ece1d0" strokeWidth="1">
          <circle cx="14.6" cy="16.2" r="5.8" />
          <circle cx="33.4" cy="16.2" r="5.8" />
          <circle cx="24" cy="12" r="7" />
          <circle cx="19.4" cy="19.4" r="4.4" />
          <circle cx="28.6" cy="19.4" r="4.4" />
        </g>
        <circle cx="24" cy="15.6" r="4.6" fill="#fff8ec" />
        {/* His red bow tie. */}
        <path d="M24 43.6 18.2 40.6v6ZM24 43.6 29.8 40.6v6Z" fill="#ff6b6b" stroke="#ff6b6b" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="24" cy="43.6" r="1.9" fill="#e04848" />
      </>
    ),
  },
  simon: {
    backdrop: "#cdeeff",
    art: (
      <>
        {/* The fin on his back, a little fan with ribs. */}
        <path d="M9.6 31.4Q3.4 30 4.2 23.4Q9.8 23.8 12.2 28.4Z" fill="#ffe27a" />
        <path d="M10.6 29.8 5.6 25M10.2 30.6 4.8 28" fill="none" stroke="#ffc94a" strokeWidth="1" strokeLinecap="round" />
        {/* His neck and front, curving down, with pale rings on his belly. */}
        <path d="M11.8 30Q10.8 40.6 14.4 47h15.2Q26.6 40 29.2 33Z" fill="#ff9f2e" />
        <path d="M24.6 35.4q-3.2 4.8-1.6 11.6h6.6q-2.8-6 -.2-12.2Z" fill="#fff0bf" />
        <path d="M23.2 39.2h5.4M22.6 43.2h5.6" fill="none" stroke="#f2b95c" strokeWidth="1.2" strokeLinecap="round" />
        {/* His crown: three points, the middle one the tallest. */}
        <path d="M13.6 14.4 14.4 7.8 17.8 11.6 20.4 4.6 23 11.4 26.6 7.4 27 14.4Z" fill="#ff6f4d" stroke="#ff6f4d" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="20.4" cy="25" r="11.6" fill="#ff9f2e" />
        {/* His long snout, like a little trumpet, with his mouth at its end. */}
        <path d="M28.4 23.4Q35.4 24.6 41.2 23.4Q44.4 27.4 41.2 31.2Q35.6 29.6 28.4 31Z" fill="#ffb04a" />
        <ellipse cx="42.4" cy="27.3" rx="1.5" ry="2.6" fill="#a04a14" />
        <path d="M30.4 27.2q4.8.8 9.6 0" fill="none" stroke="#f58a22" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
        <Eyes y={23.6} gap={5.4} size={2.4} />
        <circle cx="13.6" cy="30.2" r="2.4" fill="#ff7f6a" opacity="0.85" />
      </>
    ),
  },
  otis: {
    backdrop: "#c8f1e8",
    art: (
      <>
        {/* His swim ring round his middle, in eight stripes: white at the front, the back and the sides, orange between. */}
        <ellipse cx="24" cy="38.4" rx="17.6" ry="6" fill="none" stroke="#ff8a3d" strokeWidth="6.4" />
        <ellipse cx="24" cy="38.4" rx="17.6" ry="6" fill="none" stroke="#fffaf0" strokeWidth="6.4" pathLength="360" strokeDasharray="22.5 45 45 45 45 45 45 45 22.5" />
        <ellipse cx="24" cy="42.4" rx="11.4" ry="8" fill="#a8744a" />
        <path d="M41.6 38.4A17.6 6 0 0 1 6.4 38.4" fill="none" stroke="#ff8a3d" strokeWidth="6.4" />
        <path d="M41.6 38.4A17.6 6 0 0 1 6.4 38.4" fill="none" stroke="#fffaf0" strokeWidth="6.4" pathLength="180" strokeDasharray="22.5 45 45 45 22.5" />
        {/* Small round ears. */}
        <circle cx="10.6" cy="15.4" r="4.4" fill="#6e4629" />
        <circle cx="37.4" cy="15.4" r="4.4" fill="#6e4629" />
        <circle cx="10.6" cy="15.4" r="2.3" fill="#a8744a" />
        <circle cx="37.4" cy="15.4" r="2.3" fill="#a8744a" />
        <ellipse cx="24" cy="24.6" rx="15.6" ry="13.8" fill="#a8744a" />
        {/* His pale face, round his eyes and down to his chin. */}
        <path d="M11.4 28.6Q11.4 20.6 17.6 19.4Q24 18.4 30.4 19.4Q36.6 20.6 36.6 28.6Q36.4 38 24 38.2Q11.6 38 11.4 28.6Z" fill="#f6e6cb" />
        <Eyes y={24.4} gap={6.4} />
        {/* A big dark nose, and whiskers. */}
        <ellipse cx="24" cy="29" rx="3.8" ry="2.7" fill="#3b2a26" />
        <circle cx="22.8" cy="28.2" r="0.9" fill="#fff" opacity="0.6" />
        <path d="M24 31.6v1.4M20.6 34q1.7 1.8 3.4-.4q1.7 2.2 3.4.4" fill="none" stroke="#4a332c" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M16.6 30.6 6.4 28.8M16.6 32.4 6.8 33.8M31.4 30.6 41.6 28.8M31.4 32.4 41.2 33.8" fill="none" stroke="#7f5333" strokeWidth="0.8" strokeLinecap="round" />
        <circle cx="14.4" cy="30.4" r="2.2" fill="#ff9f8f" opacity="0.85" />
        <circle cx="33.6" cy="30.4" r="2.2" fill="#ff9f8f" opacity="0.85" />
      </>
    ),
  },
  opal: {
    backdrop: "#d8f3ff",
    art: (
      <>
        {/* Her arms curling out under her head, with pale suckers. */}
        <path d="M10.4 30Q3.6 36.6 6.6 43.4Q9.4 44.6 9.8 41.4Q9.4 36.4 15.6 33.6Z" fill="#e77fc7" />
        <path d="M37.6 30Q44.4 36.6 41.4 43.4Q38.6 44.6 38.2 41.4Q38.6 36.4 32.4 33.6Z" fill="#e77fc7" />
        <path d="M16.6 34Q14 41.8 17.8 46.6Q20.6 47 20.2 44.2Q18.8 39.8 21.6 35.2Z" fill="#c96bb4" />
        <path d="M31.4 34Q34 41.8 30.2 46.6Q27.4 47 27.8 44.2Q29.2 39.8 26.4 35.2Z" fill="#c96bb4" />
        <g fill="#ffe3f4">
          <circle cx="7.6" cy="39.6" r="0.9" />
          <circle cx="9.4" cy="36.4" r="0.9" />
          <circle cx="40.4" cy="39.6" r="0.9" />
          <circle cx="38.6" cy="36.4" r="0.9" />
          <circle cx="18.2" cy="42.6" r="0.8" />
          <circle cx="29.8" cy="42.6" r="0.8" />
        </g>
        {/* Her big round head, with pale spots on top. */}
        <ellipse cx="24" cy="22.4" rx="15.4" ry="15" fill="#e77fc7" />
        <path d="M9.4 26.8Q11.4 36.4 24 36.8Q36.6 36.4 38.6 26.8Q34 33 24 33.2Q14 33 9.4 26.8Z" fill="#b85aa8" />
        <ellipse cx="17.6" cy="12.6" rx="2.4" ry="1.7" fill="#f7b3e3" />
        <ellipse cx="25.4" cy="10" rx="1.8" ry="1.3" fill="#f7b3e3" />
        <ellipse cx="14" cy="17.4" rx="1.4" ry="1.1" fill="#f7b3e3" />
        <Eyes y={23.4} gap={6.4} size={2.6} />
        <path d="M21 28.6q3 2.4 6 0" fill="none" stroke="#7a2f6a" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="13.2" cy="27.4" r="2.4" fill="#ff8fb0" opacity="0.85" />
        <circle cx="34.8" cy="27.4" r="2.4" fill="#ff8fb0" opacity="0.85" />
        {/* Her starfish clip, on one side of her head. */}
        <polygon points={spikePoints(35.4, 11.4, 5.2, 2.4, 5, -90, 270)} fill="#ffb347" stroke="#ffb347" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="35.4" cy="11.4" r="1.4" fill="#fff0b8" />
      </>
    ),
  },
  della: {
    backdrop: "#ffe3ea",
    art: (
      <>
        {/* The fin on her back, behind her head. */}
        <path d="M11.6 15.4Q9.4 6.4 15.6 2.6Q15.4 9 19.4 13.2Z" fill="#3a76c2" stroke="#3a76c2" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Her red ribbon, and the whistle that hangs from it. */}
        <path d="M9.6 37.6q12.4 8.4 24.8 0l-1 7.4H10.6Z" fill="#ff5a5f" />
        <ellipse cx="21" cy="25" rx="14.4" ry="14" fill="#5fa8e6" />
        {/* Her pale front, from her chin down. */}
        <path d="M8.4 29.6Q11.6 38.8 22.6 39Q30.6 38.6 34 32.6Q27.6 34.8 20 34.4Q12.8 33.6 8.4 29.6Z" fill="#f2f9ff" />
        {/* Her beak, to the side: blue on top and pale underneath, and her smile where the two meet. */}
        <path d="M30.2 23.8Q37.6 23.2 42.6 25.8Q44.6 28.2 42.6 29.8Q36.4 30.4 30.2 29.4Z" fill="#74b6ee" />
        <path d="M30.2 29.2Q36.4 30.2 42.8 29.4Q42.6 31.8 38.6 32.8Q34 33.6 30.2 32.8Z" fill="#f2f9ff" />
        <path d="M43 29.4Q36.4 30.8 29.2 29.2" fill="none" stroke="#24518c" strokeWidth="1.4" strokeLinecap="round" />
        <Eyes y={21.6} gap={5.4} />
        <circle cx="13.6" cy="28" r="2.3" fill="#ff9fb0" opacity="0.85" />
        <path d="M19.4 41.8h4l.8 4.6h-5.6Z" fill="#ffd43b" stroke="#e0a52c" strokeWidth="0.8" strokeLinejoin="round" />
      </>
    ),
  },
  polly: {
    backdrop: "#cfe9ff",
    art: (
      <>
        {/* Her little fins, one at each side. */}
        <path d="M8.6 26.6Q2.2 22.6 3.4 30.6Q6.4 31.6 8.8 29.6Z" fill="#ff9d5c" />
        <path d="M39.4 26.6Q45.8 22.6 44.6 30.6Q41.6 31.6 39.2 29.6Z" fill="#ff9d5c" />
        {/* Soft spikes all round her, but none on her face. */}
        <polygon points={spikePoints(24, 26.6, 18.6, 15.2, 14, 205, 335)} fill="#f7a928" stroke="#f7a928" strokeWidth="1.2" strokeLinejoin="round" />
        <polygon points={spikePoints(24, 26.6, 18.6, 15.2, 6, 25, 155)} fill="#f7a928" stroke="#f7a928" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="24" cy="26.6" r="15.6" fill="#ffe04a" />
        <path d="M11 32.6Q14.4 41.6 24 42.2Q33.6 41.6 37 32.6Q31.4 37.4 24 37.6Q16.6 37.4 11 32.6Z" fill="#fff8dc" />
        {/* White round each eye, so her eyes look big and bright. */}
        <circle cx="17.4" cy="24.4" r="5" fill="#ffffff" />
        <circle cx="30.6" cy="24.4" r="5" fill="#ffffff" />
        <Eyes y={24.8} gap={6.6} size={2.8} />
        <ellipse cx="24" cy="32.4" rx="2" ry="2.4" fill="#b0562a" />
        <ellipse cx="24" cy="33.2" rx="1" ry="1.1" fill="#ff8f8f" />
        <circle cx="12.8" cy="30.6" r="2.2" fill="#ff8f8f" opacity="0.85" />
        <circle cx="35.2" cy="30.6" r="2.2" fill="#ff8f8f" opacity="0.85" />
        {/* Her pink bow, on top. */}
        <path d="M24 9.4 16.6 5.2v8.4ZM24 9.4 31.4 5.2v8.4Z" fill="#ff6fa8" stroke="#ff6fa8" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="24" cy="9.4" r="2.6" fill="#e0488a" />
      </>
    ),
  },
  ruby: {
    backdrop: "#ffe2cf",
    art: (
      <>
        {/* Big pointed ears, rust inside a white rim. */}
        <path d="M8.2 20.4 9.4 6.2 20.2 12.8Z" fill="#fff3e6" stroke="#fff3e6" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M39.8 20.4 38.6 6.2 27.8 12.8Z" fill="#fff3e6" stroke="#fff3e6" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M10.6 17.8 11.2 9.6 17.4 13.4Z" fill="#b44a1f" stroke="#b44a1f" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M37.4 17.8 36.8 9.6 30.6 13.4Z" fill="#b44a1f" stroke="#b44a1f" strokeWidth="1.6" strokeLinejoin="round" />
        {/* Her green kerchief, knotted at the front. */}
        <path d="M10.4 38.8q13.6 8 27.2 0l-1.2 6.8H11.6Z" fill="#5fc46a" />
        <path d="M24 41.8 20.6 47h6.8Z" fill="#43a34f" stroke="#43a34f" strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="24" cy="26.4" rx="16.6" ry="15" fill="#d9622b" />
        {/* The white marks of a red panda: a spot over each eye, and her white cheeks and muzzle. */}
        <ellipse cx="16.2" cy="19.2" rx="3.2" ry="2" fill="#fff3e6" transform="rotate(-18 16.2 19.2)" />
        <ellipse cx="31.8" cy="19.2" rx="3.2" ry="2" fill="#fff3e6" transform="rotate(18 31.8 19.2)" />
        <path d="M8.6 27.6Q9 38 18 40.6Q24 41.8 30 40.6Q39 38 39.4 27.6Q35.2 31.8 30.6 31.2Q27 30.8 24 33Q21 30.8 17.4 31.2Q12.8 31.8 8.6 27.6Z" fill="#fff3e6" />
        {/* The rusty stripes that run down from her eyes. */}
        <path d="M16.8 26.4Q15.8 30.6 17.6 35M31.2 26.4Q32.2 30.6 30.4 35" fill="none" stroke="#b44a1f" strokeWidth="2.6" strokeLinecap="round" />
        <Eyes y={24.4} gap={6.8} />
        <path d="M21.4 31.8h5.2Q26.2 34.6 24 34.8Q21.8 34.6 21.4 31.8Z" fill="#3b2522" />
        <path d="M24 34.8v1.2M21.2 37.2q1.4 1.4 2.8-.2q1.4 1.6 2.8.2" fill="none" stroke="#4a2a22" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="12.8" cy="33.2" r="2.2" fill="#ff9f8f" opacity="0.85" />
        <circle cx="35.2" cy="33.2" r="2.2" fill="#ff9f8f" opacity="0.85" />
      </>
    ),
  },
  yuki: {
    backdrop: "#e3e0ff",
    art: (
      <>
        {/* Small round ears, pink inside. */}
        <circle cx="11.4" cy="14.4" r="5" fill="#d8c7a4" />
        <circle cx="36.6" cy="14.4" r="5" fill="#d8c7a4" />
        <circle cx="11.4" cy="14.4" r="2.6" fill="#ffc8c0" />
        <circle cx="36.6" cy="14.4" r="2.6" fill="#ffc8c0" />
        {/* Her blue scarf, one end hanging down. */}
        <path d="M10.4 38.4q13.6 8 27.2 0l-1.2 7H11.6Z" fill="#3fa9f5" />
        <path d="M30.6 41.2 33.8 47.6h4.4l-2.2-8.2Z" fill="#2a86d1" />
        <ellipse cx="24" cy="26" rx="16.2" ry="14.8" fill="#efe3c8" />
        {/* Her dark spots, round the sides of her head. */}
        <g fill="#56607a">
          <circle cx="9.6" cy="23.4" r="1.4" />
          <circle cx="38.4" cy="23.4" r="1.4" />
          <circle cx="10.8" cy="29" r="1.1" />
          <circle cx="37.2" cy="29" r="1.1" />
          <circle cx="13.6" cy="18.6" r="1" />
          <circle cx="34.4" cy="18.6" r="1" />
        </g>
        {/* Her yellow goggles, pushed up on her forehead. */}
        <path d="M8.2 17.8Q24 11 39.8 17.8" fill="none" stroke="#3b4466" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="18.8" cy="15.4" rx="4.6" ry="3.4" fill="#ffd43b" stroke="#3b4466" strokeWidth="1.4" />
        <ellipse cx="29.2" cy="15.4" rx="4.6" ry="3.4" fill="#ffd43b" stroke="#3b4466" strokeWidth="1.4" />
        <ellipse cx="17.4" cy="14.4" rx="1.5" ry="0.9" fill="#fff6c8" />
        <ellipse cx="27.8" cy="14.4" rx="1.5" ry="0.9" fill="#fff6c8" />
        {/* Her pale muzzle, pink nose and whiskers. */}
        <ellipse cx="24" cy="32.4" rx="7.6" ry="5.8" fill="#fffaf0" />
        <Eyes y={25.4} gap={6.6} />
        <path d="M21.6 29.6h4.8L24 32.2Z" fill="#f28fa0" stroke="#f28fa0" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M24 32.2v1.6M21 35q1.5 1.6 3-.2q1.5 1.8 3 .2" fill="none" stroke="#56607a" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M17 32.4 8.4 31M17 34.2 9 36M31 32.4 39.6 31M31 34.2 39 36" fill="none" stroke="#b9a88a" strokeWidth="0.8" strokeLinecap="round" />
        <circle cx="13.4" cy="30.4" r="2.1" fill="#ffa8a8" opacity="0.8" />
        <circle cx="34.6" cy="30.4" r="2.1" fill="#ffa8a8" opacity="0.8" />
      </>
    ),
  },
  skye: {
    backdrop: "#cde9ff",
    art: (
      <>
        {/* Her brown shoulders, with her orange scarf. */}
        <path d="M5.6 47.6Q7 34.4 23 34Q39 34.4 40.4 47.6Z" fill="#8a5a3c" />
        <path d="M5.6 47.6Q6.4 40 11 37.4Q12.6 43 10.4 47.6Z" fill="#6b432b" />
        <path d="M10.6 37.4q12.4 7 24.8 0l-.8 5.8H11.6Z" fill="#ff8a3d" />
        {/* Feathers sticking up at the back of her white head. */}
        <path d="M9.6 17.6 4.4 12.4 10.6 13.2 8.8 7.4 14.6 11.4Z" fill="#e9e1d4" stroke="#e9e1d4" strokeWidth="1.2" strokeLinejoin="round" />
        <ellipse cx="21.6" cy="23.6" rx="13.8" ry="13.2" fill="#fffaf2" />
        <path d="M8.6 27.6Q11.4 35.8 21 36.6Q27.4 36.6 30.6 33.6Q19.6 34 8.6 27.6Z" fill="#e9e1d4" />
        {/* Her big hooked yellow beak, out to the side. */}
        <path d="M28.6 20.8Q37.6 19.4 42 24.4Q43.8 28.2 40.8 31.6Q40.4 28.2 37 27.6Q32.6 28.6 28.6 28.8Z" fill="#ffc83d" />
        <path d="M40.8 31.6Q40.4 28.2 37 27.6Q40 26.8 42.2 28.8Z" fill="#f0a020" />
        <path d="M30 26.6Q34 27 37 27.6" fill="none" stroke="#e09018" strokeWidth="1" strokeLinecap="round" />
        <g transform="translate(-3 0)">
          <Eyes y={21.4} gap={5.2} />
        </g>
        <path d="M13.2 16.8q3-1.6 6 .2M23.4 17q3-1.8 6 0" fill="none" stroke="#d8cbb6" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="13.4" cy="27.4" r="2.2" fill="#ffb0a0" opacity="0.85" />
      </>
    ),
  },
  gus: {
    backdrop: "#e2f4d4",
    art: (
      <>
        {/* His horns, curving up and back. */}
        <path d="M17.6 13.2Q13.6 4.2 6.4 6.2Q11.6 7.8 13.6 14.4Z" fill="#b89a74" stroke="#9b7d5a" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M30.4 13.2Q34.4 4.2 41.6 6.2Q36.4 7.8 34.4 14.4Z" fill="#b89a74" stroke="#9b7d5a" strokeWidth="1.2" strokeLinejoin="round" />
        {/* Ears out to the sides, pink inside. */}
        <ellipse cx="8" cy="21.6" rx="6.4" ry="3" fill="#fbf5ec" transform="rotate(18 8 21.6)" />
        <ellipse cx="40" cy="21.6" rx="6.4" ry="3" fill="#fbf5ec" transform="rotate(-18 40 21.6)" />
        <ellipse cx="8.6" cy="21.8" rx="4" ry="1.5" fill="#ffc2b8" transform="rotate(18 8.6 21.8)" />
        <ellipse cx="39.4" cy="21.8" rx="4" ry="1.5" fill="#ffc2b8" transform="rotate(-18 39.4 21.8)" />
        {/* His red rope, round his neck. */}
        <path d="M11.4 38.6q12.6 7.4 25.2 0" fill="none" stroke="#ff5d5d" strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="32.4" cy="42.6" r="2.6" fill="#d94848" />
        {/* His long white head, with a brown patch round one eye. */}
        <path d="M12 22.4Q12 11.8 24 11.6Q36 11.8 36 22.4Q36 33.4 30.4 38.6Q24 42.4 17.6 38.6Q12 33.4 12 22.4Z" fill="#fbf5ec" />
        <path d="M26.4 15Q34.6 14.4 35.6 22Q33.4 26.8 28 25.2Q25 21 26.4 15Z" fill="#c9a27a" />
        {/* His beard. */}
        <path d="M20.8 39.4Q22 46.6 24 47.2Q26 46.6 27.2 39.4Z" fill="#efe6d8" stroke="#e3d8c6" strokeWidth="0.8" strokeLinejoin="round" />
        <ellipse cx="24" cy="32.6" rx="6.6" ry="5" fill="#f2c9b8" />
        <ellipse cx="21.8" cy="31.4" rx="1" ry="1.4" fill="#6b4a3d" />
        <ellipse cx="26.2" cy="31.4" rx="1" ry="1.4" fill="#6b4a3d" />
        <path d="M21.2 35q2.8 2.2 5.6 0" fill="none" stroke="#6b4a3d" strokeWidth="1.3" strokeLinecap="round" />
        <Eyes y={22.4} gap={6} />
        <circle cx="14.6" cy="28.4" r="2.2" fill="#ff9f9f" opacity="0.85" />
        <circle cx="33.4" cy="28.4" r="2.2" fill="#ff9f9f" opacity="0.85" />
      </>
    ),
  },
  lola: {
    backdrop: "#ffe4ee",
    art: (
      <>
        {/* Her long ears, standing up. */}
        <path d="M16 16.4Q11.4 8.4 14 2.6Q19 6.4 19.8 14.4Z" fill="#d1ab7c" />
        <path d="M32 16.4Q36.6 8.4 34 2.6Q29 6.4 28.2 14.4Z" fill="#d1ab7c" />
        <path d="M16.4 13.8Q14.4 9 15 5.8Q17.6 8.8 18.2 13.4Z" fill="#ffc2b8" />
        <path d="M31.6 13.8Q33.6 9 33 5.8Q30.4 8.8 29.8 13.4Z" fill="#ffc2b8" />
        {/* Her pink blanket, striped yellow and green, with a tassel. */}
        <path d="M8.4 41Q24 34.6 39.6 41V48H8.4Z" fill="#ff6f91" />
        <path d="M8.4 43.6Q24 37.6 39.6 43.6" fill="none" stroke="#ffd43b" strokeWidth="1.8" />
        <path d="M8.4 46.4Q24 40.4 39.6 46.4" fill="none" stroke="#4dc4b5" strokeWidth="1.8" />
        {/* Her long face, with a woolly topknot. */}
        <path d="M14.6 23Q14.4 13.6 24 13.4Q33.6 13.6 33.4 23L33 33.6Q32.4 41.6 24 41.6Q15.6 41.6 15 33.6Z" fill="#f6e6cf" />
        <g fill="#e8c79e">
          <circle cx="18.8" cy="13.4" r="3.6" />
          <circle cx="24" cy="11.4" r="4.2" />
          <circle cx="29.2" cy="13.4" r="3.6" />
          <circle cx="21.2" cy="15.8" r="3" />
          <circle cx="26.8" cy="15.8" r="3" />
        </g>
        <ellipse cx="24" cy="34.6" rx="7.4" ry="5.6" fill="#fff3e2" />
        <path d="M22.2 31.8q1.8 1.2 3.6 0M24 32.6v2.4M21.2 36.6q1.4 1.4 2.8 0q1.4 1.4 2.8 0" fill="none" stroke="#5b4033" strokeWidth="1.3" strokeLinecap="round" />
        <Eyes y={24.6} gap={5.4} />
        {/* Long lashes. */}
        <path d="M16.4 22.4 15 21.2M31.6 22.4 33 21.2" fill="none" stroke={EYE} strokeWidth="1" strokeLinecap="round" />
        <circle cx="17.2" cy="30.4" r="2" fill="#ff9db0" opacity="0.85" />
        <circle cx="30.8" cy="30.4" r="2" fill="#ff9db0" opacity="0.85" />
        <circle cx="24" cy="44.4" r="1.8" fill="#ff8f3d" />
      </>
    ),
  },
  juno: {
    backdrop: "#e8dfff",
    art: (
      <>
        {/* Great big ears, pale sand with pink inside. */}
        <path d="M7.6 24.6 3.8 3.6 20.4 13.4Z" fill="#f3d6a4" stroke="#f3d6a4" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M40.4 24.6 44.2 3.6 27.6 13.4Z" fill="#f3d6a4" stroke="#f3d6a4" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M9.8 20.6 7.4 8.6 17.4 14.4Z" fill="#ffb9b0" stroke="#ffb9b0" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M38.2 20.6 40.6 8.6 30.6 14.4Z" fill="#ffb9b0" stroke="#ffb9b0" strokeWidth="1.4" strokeLinejoin="round" />
        <ellipse cx="24" cy="27" rx="15.4" ry="13.6" fill="#f3d6a4" />
        {/* Her pale cheeks and muzzle. */}
        <path d="M9.6 28Q10.4 38 18.6 40Q24 41.2 29.4 40Q37.6 38 38.4 28Q34.4 31.6 30.2 31Q26.8 30.6 24 32.6Q21.2 30.6 17.8 31Q13.6 31.6 9.6 28Z" fill="#fff7ea" />
        <Eyes y={25.4} gap={6.4} size={2.5} />
        <path d="M21.8 31.4h4.4Q25.8 33.8 24 34Q22.2 33.8 21.8 31.4Z" fill="#3b2a24" />
        <path d="M24 34v1.2M21.4 36.2q1.3 1.3 2.6-.2q1.3 1.5 2.6.2" fill="none" stroke="#4a3329" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="13.4" cy="32.6" r="2.1" fill="#ffa3a3" opacity="0.85" />
        <circle cx="34.6" cy="32.6" r="2.1" fill="#ffa3a3" opacity="0.85" />
        {/* Her kerchief, chequered like the flag at the finish, tied under her chin. */}
        <path d="M12.4 40.4q11.6 5.4 23.2 0" fill="none" stroke="#33343f" strokeWidth="3" strokeLinecap="round" />
        <path d="M16.6 42H31.4L24 48.6Z" fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M18.8 42h2.6v2.6h-2.6ZM24 42h2.6v2.6H24ZM21.4 44.6H24v2.6h-2.6Z" fill="#33343f" />
      </>
    ),
  },
  zola: {
    backdrop: "#d3f0ee",
    art: (
      <>
        {/* Small round ears. */}
        <circle cx="11.8" cy="14.8" r="4.6" fill="#dea23a" />
        <circle cx="36.2" cy="14.8" r="4.6" fill="#dea23a" />
        <circle cx="11.8" cy="14.8" r="2.4" fill="#ffc8b8" />
        <circle cx="36.2" cy="14.8" r="2.4" fill="#ffc8b8" />
        <ellipse cx="24" cy="26.6" rx="16" ry="14.6" fill="#f6c453" />
        {/* Her round dark spots, round the sides of her head. */}
        <g fill="#3d302a">
          <circle cx="10.4" cy="24.6" r="1.3" />
          <circle cx="37.6" cy="24.6" r="1.3" />
          <circle cx="11.6" cy="30" r="1" />
          <circle cx="36.4" cy="30" r="1" />
          <circle cx="14.6" cy="21" r="1" />
          <circle cx="33.4" cy="21" r="1" />
          <circle cx="16.4" cy="36.6" r="1" />
          <circle cx="31.6" cy="36.6" r="1" />
        </g>
        {/* Her red sweatband, for racing. */}
        <path d="M10.6 18.6Q24 10.4 37.4 18.6" fill="none" stroke="#ff4f5e" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M14.8 16Q24 11.8 33.2 16" fill="none" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
        <ellipse cx="24" cy="33.2" rx="7.6" ry="5.6" fill="#fff8e7" />
        <Eyes y={25} gap={6.4} />
        {/* The dark tear line that runs down from each eye. */}
        <path d="M19.2 27.2Q18.6 31 19.6 34.4M28.8 27.2Q29.4 31 28.4 34.4" fill="none" stroke="#2e2420" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M21.4 30.6h5.2Q26.4 33 24 33.2Q21.6 33 21.4 30.6Z" fill="#5a3d33" />
        <path d="M24 33.2v1.4M21.2 35.6q1.4 1.4 2.8-.2q1.4 1.6 2.8.2" fill="none" stroke="#5a3d33" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="14.2" cy="31.6" r="2" fill="#ffa8a0" opacity="0.85" />
        <circle cx="33.8" cy="31.6" r="2" fill="#ffa8a0" opacity="0.85" />
      </>
    ),
  },
  ozzie: {
    backdrop: "#d6ebff",
    art: (
      <>
        {/* His body of dark feathers, a ruff of white plumes, and his long bare neck. */}
        <path d="M5.4 48Q6.8 39.6 15.4 38Q24 36.8 32.6 38Q41.2 39.6 42.6 48Z" fill="#3d3646" />
        <path d="M20.2 40.6Q19.8 33.6 20.8 27.4H27.2Q28.2 33.6 27.8 40.6Z" fill="#f6c0b2" />
        <g fill="#fffaf2">
          <circle cx="15.4" cy="40.2" r="2.8" />
          <circle cx="20" cy="41.6" r="2.8" />
          <circle cx="24" cy="42.2" r="2.8" />
          <circle cx="28" cy="41.6" r="2.8" />
          <circle cx="32.6" cy="40.2" r="2.8" />
        </g>
        {/* A dark tuft on top of his round head. */}
        <path d="M20.4 10.8Q19.8 6 22.4 6.8Q23.6 3.6 25.8 6.4Q28.6 5.6 27.6 10.6Z" fill="#5a5266" />
        <ellipse cx="24" cy="19" rx="11.4" ry="10.2" fill="#f6c0b2" />
        <Eyes y={17} gap={5} size={3} />
        {/* Long lashes. */}
        <path d="M16.2 14.6 14.6 13.2M17.8 13.6 17.2 11.8M31.8 14.6 33.4 13.2M30.2 13.6 30.8 11.8" fill="none" stroke="#2a2430" strokeWidth="1" strokeLinecap="round" />
        {/* His broad flat beak. */}
        <path d="M15.2 22.8Q24 19.8 32.8 22.8Q32.2 28 24 28.8Q15.8 28 15.2 22.8Z" fill="#f7b267" />
        <path d="M16 23.8Q24 26.2 32 23.8" fill="none" stroke="#d98f45" strokeWidth="1" strokeLinecap="round" />
        <circle cx="21.6" cy="22.4" r="0.7" fill="#b9773f" />
        <circle cx="26.4" cy="22.4" r="0.7" fill="#b9773f" />
        <circle cx="14" cy="21" r="1.8" fill="#ff9fae" opacity="0.85" />
        <circle cx="34" cy="21" r="1.8" fill="#ff9fae" opacity="0.85" />
      </>
    ),
  },
  roxy: {
    backdrop: "#fff0c2",
    art: (
      <>
        {/* Her tall ears, pink inside. */}
        <path d="M14.6 19Q9.6 10.4 11.8 2.6Q18 7 19.8 15Z" fill="#d98e52" />
        <path d="M33.4 19Q38.4 10.4 36.2 2.6Q30 7 28.2 15Z" fill="#d98e52" />
        <path d="M14.8 15.8Q12.6 10.6 13 6.2Q16.6 9.2 17.8 14.2Z" fill="#ffc2b0" />
        <path d="M33.2 15.8Q35.4 10.6 35 6.2Q31.4 9.2 30.2 14.2Z" fill="#ffc2b0" />
        <path d="M12 47Q14.6 39.6 24 39.4Q33.4 39.6 36 47Z" fill="#f6dcc0" />
        <ellipse cx="24" cy="27.6" rx="14.4" ry="13.8" fill="#d98e52" />
        {/* Her green sun visor: the band round her head, and the brim. */}
        <path d="M10.4 21.4Q24 14.6 37.6 21.4" fill="none" stroke="#2ea36a" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M12.4 20.8Q24 15.8 35.6 20.8Q34 25.6 24 25.2Q14 25.6 12.4 20.8Z" fill="#3fc380" />
        <path d="M15.6 21.4Q24 18.6 32.4 21.4" fill="none" stroke="#7fe0ad" strokeWidth="1" strokeLinecap="round" />
        <ellipse cx="24" cy="34.4" rx="7.4" ry="5.8" fill="#f6dcc0" />
        <Eyes y={28.2} gap={6.2} />
        <path d="M21 31.4h6Q26.8 34 24 34.2Q21.2 34 21 31.4Z" fill="#4a3026" />
        <path d="M24 34.2v1.4M21.4 36.6q1.3 1.3 2.6-.2q1.3 1.5 2.6.2" fill="none" stroke="#4a3026" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="13.8" cy="33" r="2" fill="#ffa29a" opacity="0.85" />
        <circle cx="34.2" cy="33" r="2" fill="#ffa29a" opacity="0.85" />
      </>
    ),
  },
  humphrey: {
    backdrop: "#dcf3dd",
    art: (
      <>
        {/* The strap of his red mailbag, with a letter peeping out of the bag. */}
        <path d="M8.6 47.6 38.4 36.6" fill="none" stroke="#8f5a2e" strokeWidth="3" strokeLinecap="round" />
        <rect x="30.4" y="38.6" width="13.4" height="9.4" rx="2" fill="#e03131" />
        <path d="M30.4 40.6q6.7 4.4 13.4 0V38.6H30.4Z" fill="#b72626" />
        <rect x="33" y="35.4" width="7.4" height="4.8" rx="0.6" fill="#fff" transform="rotate(-8 36.7 37.8)" />
        {/* Small ears out to the sides. */}
        <ellipse cx="13.4" cy="20.2" rx="2.9" ry="2.3" fill="#dcaa6e" transform="rotate(-20 13.4 20.2)" />
        <ellipse cx="34.6" cy="20.2" rx="2.9" ry="2.3" fill="#dcaa6e" transform="rotate(20 34.6 20.2)" />
        <ellipse cx="13.2" cy="20.4" rx="1.6" ry="1.2" fill="#f2b8a0" transform="rotate(-20 13.2 20.4)" />
        <ellipse cx="34.8" cy="20.4" rx="1.6" ry="1.2" fill="#f2b8a0" transform="rotate(20 34.8 20.4)" />
        {/* His long face, with a big soft muzzle. */}
        <path d="M14.6 22Q14.6 13 24 12.8Q33.4 13 33.4 22L33.2 30Q33 34 31.4 36.4Q28.6 40.6 24 40.6Q19.4 40.6 16.6 36.4Q15 34 14.8 30Z" fill="#dcaa6e" />
        <ellipse cx="24" cy="34.4" rx="8.4" ry="6.2" fill="#f0d2a4" />
        <path d="M20.4 32.2q1.2.8 2.2 0M25.4 32.2q1.2.8 2.2 0" fill="none" stroke="#6b4a3d" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M24 35.4v1.6M19.8 37.2Q24 39.8 28.2 37.2" fill="none" stroke="#6b4a3d" strokeWidth="1.2" strokeLinecap="round" />
        <Eyes y={24.6} gap={5.4} />
        {/* Heavy lashes. */}
        <path d="M16.4 22.6 15 21.4M17.8 21.8 17.2 20.2M31.6 22.6 33 21.4M30.2 21.8 30.8 20.2" fill="none" stroke="#5a3d33" strokeWidth="1" strokeLinecap="round" />
        {/* His postman's cap: the blue crown, its dark band and peak, and the gold badge. */}
        <path d="M13.2 17.6Q13.6 8.2 24 7.8Q34.4 8.2 34.8 17.6Z" fill="#3b5bdb" />
        <path d="M13.2 15.6h21.6v2.6H13.2Z" fill="#22348f" />
        <path d="M14.8 18Q24 22.4 33.2 18Q31 20.6 24 20.8Q17 20.6 14.8 18Z" fill="#22348f" stroke="#22348f" strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="24" cy="12.2" r="2.1" fill="#ffd43b" />
        <circle cx="16.6" cy="29.8" r="1.8" fill="#ffa29a" opacity="0.85" />
        <circle cx="31.4" cy="29.8" r="1.8" fill="#ffa29a" opacity="0.85" />
      </>
    ),
  },
  daisy: {
    backdrop: "#ffe1eb",
    art: (
      <>
        {/* Her long ears, up out from under her hat. */}
        <path d="M15.8 17.4Q8.4 9.6 8.8 2.6Q15.8 5.8 19.4 13.8Z" fill="#a9a4b3" />
        <path d="M32.2 17.4Q39.6 9.6 39.2 2.6Q32.2 5.8 28.6 13.8Z" fill="#a9a4b3" />
        <path d="M15.4 14.8Q11 9.8 10.8 5.6Q15 8.2 17.6 13.4Z" fill="#f2c2c6" />
        <path d="M32.6 14.8Q37 9.8 37.2 5.6Q33 8.2 30.4 13.4Z" fill="#f2c2c6" />
        {/* Her long grey face. */}
        <path d="M15.4 22Q15.2 15.6 24 15.4Q32.8 15.6 32.6 22L32.4 32Q32 41.4 24 41.4Q16 41.4 15.6 32Z" fill="#a9a4b3" />
        {/* The dark tuft of her mane, down between her eyes. */}
        <path d="M20.6 19.4Q21.8 24 24 21Q26.2 24 27.4 19.4Z" fill="#4a4452" />
        <ellipse cx="24" cy="35" rx="7.6" ry="5.8" fill="#f4f0ea" />
        <ellipse cx="21.6" cy="34" rx="0.9" ry="1.2" fill="#5c5560" />
        <ellipse cx="26.4" cy="34" rx="0.9" ry="1.2" fill="#5c5560" />
        <path d="M21.4 37.6q2.6 1.8 5.2 0" fill="none" stroke="#5c5560" strokeWidth="1.2" strokeLinecap="round" />
        <Eyes y={26.2} gap={5.2} />
        <path d="M17.4 24.4 16 23.2M30.6 24.4 32 23.2" fill="none" stroke="#3a3540" strokeWidth="1" strokeLinecap="round" />
        {/* Her straw sun hat, with a pink ribbon and a daisy. */}
        <ellipse cx="24" cy="17.4" rx="15.6" ry="3.6" fill="#f5d57a" />
        <path d="M16.4 17Q16.6 9 24 8.8Q31.4 9 31.6 17Z" fill="#f5d57a" />
        <path d="M16.6 13.6h14.8v3H16.6Z" fill="#ff8fb1" />
        <g fill="#fff">
          <circle cx="30.4" cy="11.2" r="1.3" />
          <circle cx="32.2" cy="12.6" r="1.3" />
          <circle cx="31.6" cy="14.8" r="1.3" />
          <circle cx="29.2" cy="14.8" r="1.3" />
          <circle cx="28.6" cy="12.6" r="1.3" />
        </g>
        <circle cx="30.4" cy="13.2" r="1.2" fill="#ffc83d" />
        <circle cx="17.8" cy="30.8" r="1.8" fill="#ffa6b0" opacity="0.85" />
        <circle cx="30.2" cy="30.8" r="1.8" fill="#ffa6b0" opacity="0.85" />
      </>
    ),
  },
  arlo: {
    backdrop: "#eef3cc",
    art: (
      <>
        {/* The front of the banded shell on his back. */}
        <path d="M5.6 42Q5.2 20.6 24 17Q42.8 20.6 42.4 42Z" fill="#b8937a" />
        <path d="M7.4 32Q24 24 40.6 32M6.2 38.4Q24 30.6 41.8 38.4" fill="none" stroke="#8f6f5c" strokeWidth="1.6" strokeLinecap="round" />
        {/* Pointed ears, pink inside. */}
        <path d="M13.4 21 10.2 10.8 19 15.6Z" fill="#efc2ad" stroke="#efc2ad" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M34.6 21 37.8 10.8 29 15.6Z" fill="#efc2ad" stroke="#efc2ad" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14.4 18.4 12.6 13.4 16.8 15.8Z" fill="#f7a8a8" />
        <path d="M33.6 18.4 35.4 13.4 31.2 15.8Z" fill="#f7a8a8" />
        <ellipse cx="24" cy="26.4" rx="11.6" ry="10.4" fill="#efc2ad" />
        {/* The little shield on top of his head. */}
        <path d="M15.6 21.6Q16 14.4 24 14Q32 14.4 32.4 21.6Q28 19.6 24 19.6Q20 19.6 15.6 21.6Z" fill="#b8937a" />
        <path d="M17.4 18.4Q24 15.8 30.6 18.4" fill="none" stroke="#8f6f5c" strokeWidth="1.1" strokeLinecap="round" />
        {/* His long snout, with his nose at its tip. */}
        <path d="M20.2 29Q24 27.8 27.8 29L26.2 38.6Q24 40 21.8 38.6Z" fill="#d9a48c" />
        <ellipse cx="24" cy="38.8" rx="2.6" ry="1.7" fill="#5a3d33" />
        <path d="M22.2 41.4q1.8 1.2 3.6 0" fill="none" stroke="#5a3d33" strokeWidth="1.1" strokeLinecap="round" />
        <Eyes y={25.2} gap={5.6} size={2.1} />
        <circle cx="15.8" cy="30" r="1.8" fill="#ffa0a0" opacity="0.85" />
        <circle cx="32.2" cy="30" r="1.8" fill="#ffa0a0" opacity="0.85" />
        {/* His pink bow tie, for the skittle lane. */}
        <path d="M24 45 16.6 41.4v7.2ZM24 45 31.4 41.4v7.2Z" fill="#e64980" stroke="#e64980" strokeWidth="1" strokeLinejoin="round" />
        <rect x="22" y="43" width="4" height="4" rx="1.2" fill="#c2255c" />
      </>
    ),
  },
  bea: {
    backdrop: "#d8f0c8",
    art: (
      <>
        {/* Small round ears, low at the sides under her hat. */}
        <circle cx="9.6" cy="21.6" r="4.4" fill="#7d4c2e" />
        <circle cx="38.4" cy="21.6" r="4.4" fill="#7d4c2e" />
        <circle cx="9.8" cy="21.8" r="2.3" fill="#c8936c" />
        <circle cx="38.2" cy="21.8" r="2.3" fill="#c8936c" />
        {/* Her round brown face, with a pale muzzle. */}
        <ellipse cx="24" cy="28.4" rx="15.4" ry="14.6" fill="#9a6340" />
        <ellipse cx="24" cy="34" rx="9.4" ry="7" fill="#d9b48f" />
        {/* Her two big front teeth, under a broad dark nose. */}
        <path d="M20.8 34.4h6.4v5.2Q27.2 41 25.8 41H22.2Q20.8 41 20.8 39.6Z" fill="#fff4dc" stroke="#c9a877" strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M24 34.6V41" fill="none" stroke="#c9a877" strokeWidth="0.7" />
        <path d="M19.4 33.6Q24 36.4 28.6 33.6" fill="none" stroke="#7d4c2e" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="24" cy="30.6" rx="3.5" ry="2.5" fill="#3b2622" />
        <ellipse cx="23" cy="29.8" rx="1.1" ry="0.6" fill="#fff" opacity="0.5" />
        <Eyes y={25.4} gap={6.6} />
        <circle cx="12.6" cy="31.6" r="2.3" fill="#ffa8a0" opacity="0.85" />
        <circle cx="35.4" cy="31.6" r="2.3" fill="#ffa8a0" opacity="0.85" />
        {/* Her yellow hard hat: the dome with its ridge, and the brim all round. */}
        <path d="M11.2 19.4Q11 5.8 24 5.4Q37 5.8 36.8 19.4Z" fill="#f2b705" />
        <path d="M21.6 5.6Q24 4.6 26.4 5.6V18.6H21.6Z" fill="#d99c00" />
        <path d="M14.6 16.4Q15 10.4 18.8 8" fill="none" stroke="#ffe27a" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M7.6 19.6Q24 14.8 40.4 19.6Q41.2 22.6 39.2 22.6Q24 18.6 8.8 22.6Q6.8 22.6 7.6 19.6Z" fill="#d99c00" />
      </>
    ),
  },
  digby: {
    backdrop: "#e6dcff",
    art: (
      <>
        {/* His grey shoulders, with his dark front between them. */}
        <path d="M8.4 48Q9.6 39.6 24 39.2Q38.4 39.6 39.6 48Z" fill="#9a9aa3" />
        <path d="M17.2 48Q18 41.6 24 41.4Q30 41.6 30.8 48Z" fill="#4e4b56" />
        {/* His white face: wide at the cheeks, and long down to his nose. */}
        <path d="M9.6 24Q9.6 10.4 24 10Q38.4 10.4 38.4 24Q38.4 31 33 35.6Q29 39.4 24 39.6Q19 39.4 15 35.6Q9.6 31 9.6 24Z" fill="#f7f5f0" />
        {/* The two dark stripes, from his nose up through each eye and over his head. */}
        <path d="M21.6 34.2Q16.4 30 13.6 24.4Q12.2 17.6 15.6 11.8Q18.6 10.4 20.6 10.2Q19.6 18 20.8 24.6Q21.8 30 23 33.6Z" fill="#55525c" />
        <path d="M26.4 34.2Q31.6 30 34.4 24.4Q35.8 17.6 32.4 11.8Q29.4 10.4 27.4 10.2Q28.4 18 27.2 24.6Q26.2 30 25 33.6Z" fill="#55525c" />
        <circle cx="17.4" cy="24.2" r="3.3" fill="#f7f5f0" />
        <circle cx="30.6" cy="24.2" r="3.3" fill="#f7f5f0" />
        <Eyes y={24.2} gap={6.6} size={2.2} />
        <ellipse cx="24" cy="34.6" rx="3.4" ry="2.5" fill="#1f1c20" />
        <ellipse cx="23" cy="33.8" rx="1.1" ry="0.6" fill="#fff" opacity="0.45" />
        <path d="M24 37v1.2M20.8 39Q24 41 27.2 39" fill="none" stroke="#55525c" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="13" cy="31" r="2.2" fill="#ffa8a0" opacity="0.8" />
        <circle cx="35" cy="31" r="2.2" fill="#ffa8a0" opacity="0.8" />
        {/* His orange ear defenders: the band over his head and a cup on each ear. */}
        <path d="M8.8 20.6Q9.4 5.4 24 5Q38.6 5.4 39.2 20.6" fill="none" stroke="#3b3f46" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="3.6" y="16.4" width="8.4" height="12.8" rx="4" fill="#f07c1e" />
        <rect x="36" y="16.4" width="8.4" height="12.8" rx="4" fill="#f07c1e" />
        <path d="M6.2 19.6v6.4M41.8 19.6v6.4" fill="none" stroke="#ffb066" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  nell: {
    backdrop: "#bfe3ff",
    art: (
      <>
        {/* Her white shoulders, with the dark tips of her wings. */}
        <path d="M7.6 48Q8.6 36.6 24 36.2Q39.4 36.6 40.4 48Z" fill="#e4e6ea" />
        <path d="M7.6 48Q7.8 42.6 10.6 39.6L13.4 48ZM40.4 48Q40.2 42.6 37.4 39.6L34.6 48Z" fill="#3c4048" />
        {/* Her round white head. */}
        <circle cx="24" cy="21.6" r="13" fill="#f8f9fb" />
        {/* Her pouch, and the long beak folded down her chest over it. */}
        <path d="M16.6 26.4Q24 23.6 31.4 26.4Q32.4 38.6 24 45.6Q15.6 38.6 16.6 26.4Z" fill="#ff9a3c" />
        <path d="M19.2 24.6Q24 22.4 28.8 24.6L26.4 43.2Q24 45.6 21.6 43.2Z" fill="#ffb347" />
        <path d="M21.9 41h4.2l-.3 2.2Q24 45.6 22.2 43.2Z" fill="#e8762f" />
        <path d="M24 25.6V40.4" fill="none" stroke="#e8762f" strokeWidth="0.9" strokeLinecap="round" />
        <Eyes y={20.6} gap={6.4} />
        <circle cx="14.4" cy="25.8" r="2.2" fill="#ffb0a8" opacity="0.85" />
        <circle cx="33.6" cy="25.8" r="2.2" fill="#ffb0a8" opacity="0.85" />
        {/* Her crane driver's cap: the blue crown, its dark band and peak, and a gold button. */}
        <path d="M11.4 13.2Q11.6 3.8 24 3.4Q36.4 3.8 36.6 13.2Z" fill="#3d73c4" />
        <path d="M11.4 11.4h25.2v2.6H11.4Z" fill="#2c5591" />
        <path d="M12.6 13.8Q24 18.8 35.4 13.8Q33 17 24 17.2Q15 17 12.6 13.8Z" fill="#2c5591" stroke="#2c5591" strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="24" cy="7.4" r="1.9" fill="#ffd43b" />
      </>
    ),
  },
  hazel: {
    backdrop: "#fff0bf",
    art: (
      <>
        {/* The pencil tucked behind her crest: yellow, with a pink rubber at one end and its point at the other. */}
        <g transform="rotate(-28 36 11)">
          <rect x="28" y="9.2" width="11.6" height="3.6" fill="#ffd43b" />
          <path d="M39.6 9.2 44.4 11 39.6 12.8Z" fill="#f2c48d" />
          <path d="M42.8 10.4 44.4 11 42.8 11.6Z" fill="#4a4550" />
          <rect x="26.2" y="9.2" width="1.8" height="3.6" fill="#c0c4cc" />
          <rect x="23.8" y="9.2" width="2.4" height="3.6" rx="0.8" fill="#ff8fab" />
        </g>
        {/* Her dark shoulders with their white spots, and her white chest. */}
        <path d="M8.6 48Q9.6 38.6 24 38.2Q38.4 38.6 39.4 48Z" fill="#3a3f4a" />
        <path d="M17.4 48Q18.2 40.4 24 40.2Q29.8 40.4 30.6 48Z" fill="#fbfbf8" />
        <circle cx="12.4" cy="43.6" r="1.1" fill="#f2f2ee" />
        <circle cx="15.2" cy="46.4" r="1.1" fill="#f2f2ee" />
        <circle cx="35.6" cy="43.6" r="1.1" fill="#f2f2ee" />
        <circle cx="32.8" cy="46.4" r="1.1" fill="#f2f2ee" />
        {/* Her red crest, swept up and back. */}
        <path d="M15.4 14.6Q13.6 6.4 18.6 2.6Q19 6.4 21 8Q21.6 2.6 26.4 1.4Q26 5.6 27.8 7.6Q30 4.2 33.6 4.6Q33.4 10 31.6 14.6Z" fill="#e63946" stroke="#e63946" strokeWidth="1" strokeLinejoin="round" />
        {/* Her dark head, and her white face in the middle of it. */}
        <ellipse cx="24" cy="24.6" rx="14.2" ry="13.6" fill="#3a3f4a" />
        <path d="M13.6 26.4Q13.6 16.6 24 16.4Q34.4 16.6 34.4 26.4Q34.4 36 24 36.4Q13.6 36 13.6 26.4Z" fill="#fbfbf8" />
        {/* Her long pointed beak. */}
        <path d="M20.6 27.6Q24 26.2 27.4 27.6L24 40.6Z" fill="#5b6270" stroke="#5b6270" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M24 28.6V37.6" fill="none" stroke="#8a919e" strokeWidth="0.9" strokeLinecap="round" />
        <Eyes y={23.6} gap={5.8} />
        <circle cx="16.6" cy="29.6" r="2.1" fill="#ffb0a8" opacity="0.85" />
        <circle cx="31.4" cy="29.6" r="2.1" fill="#ffb0a8" opacity="0.85" />
      </>
    ),
  },
  mabel: {
    backdrop: "#cdeff5",
    art: (
      <>
        {/* Her high-vis vest over her shoulders, with a silver band down each side. */}
        <path d="M7.8 48Q9 39 24 38.6Q39 39 40.2 48Z" fill="#d7f23b" />
        <path d="M13.2 41.6l1.6 6.4h3.4l-1.6-7.4ZM34.8 41.6l-1.6 6.4h-3.4l1.6-7.4Z" fill="#dfe3e8" />
        <path d="M19.2 39.4 24 46.4 28.8 39.4Z" fill="#f7b0c0" />
        {/* Her round pink face. */}
        <ellipse cx="24" cy="25.6" rx="16.4" ry="15" fill="#f7b0c0" />
        {/* Ears that flop forward: each hangs from the top of her head down beside her eye, with a pale crease where it folds. */}
        <path d="M20.8 9.8Q14 5 9.2 9.2Q5.4 14.6 7.6 22.2Q12.6 20.4 15 15.8Q17.2 11.8 20.8 9.8Z" fill="#e8919f" />
        <path d="M27.2 9.8Q34 5 38.8 9.2Q42.6 14.6 40.4 22.2Q35.4 20.4 33 15.8Q30.8 11.8 27.2 9.8Z" fill="#e8919f" />
        <path d="M18.4 9.6Q13.6 7.6 10.6 10.8M29.6 9.6Q34.4 7.6 37.4 10.8" fill="none" stroke="#f39cb0" strokeWidth="1.3" strokeLinecap="round" />
        {/* Her flat round snout. */}
        <ellipse cx="24" cy="31" rx="7.2" ry="5.4" fill="#f48aa0" />
        <ellipse cx="21.3" cy="31" rx="1.3" ry="1.9" fill="#b85a70" />
        <ellipse cx="26.7" cy="31" rx="1.3" ry="1.9" fill="#b85a70" />
        <path d="M20.6 37.8Q24 40 27.4 37.8" fill="none" stroke="#9c4058" strokeWidth="1.2" strokeLinecap="round" />
        <Eyes y={23} gap={6.8} />
        <circle cx="12" cy="30.6" r="2.6" fill="#ff8fa3" opacity="0.75" />
        <circle cx="36" cy="30.6" r="2.6" fill="#ff8fa3" opacity="0.75" />
      </>
    ),
  },
  sprout: {
    backdrop: "#ffe0ea",
    art: (
      <>
        {/* His golden shoulders and pale tummy, with his tool belt across them. */}
        <path d="M8.4 48Q9.6 39.4 24 39Q38.4 39.4 39.6 48Z" fill="#e8a54b" />
        <path d="M17 48Q17.8 41.4 24 41.2Q30.2 41.4 31 48Z" fill="#fff4e2" />
        <path d="M8.8 44.2Q24 46.8 39.2 44.2L39.6 48H8.4Z" fill="#7a4a2b" />
        <rect x="21.8" y="44.6" width="4.4" height="3.4" rx="0.6" fill="#ffd43b" />
        {/* Little round ears. */}
        <circle cx="11.4" cy="11.6" r="4.8" fill="#cf8a33" />
        <circle cx="36.6" cy="11.6" r="4.8" fill="#cf8a33" />
        <circle cx="11.6" cy="12" r="2.6" fill="#f7b8c0" />
        <circle cx="36.4" cy="12" r="2.6" fill="#f7b8c0" />
        {/* His wide golden face, and his pale cheeks puffed right out. */}
        <ellipse cx="24" cy="24.6" rx="17" ry="14.6" fill="#e8a54b" />
        <path d="M24 26.2Q19.6 21.6 13.6 23.4Q6.6 26.4 8.6 32.6Q11 38.6 18 38.4Q22 38.2 24 36.4Q26 38.2 30 38.4Q37 38.6 39.4 32.6Q41.4 26.4 34.4 23.4Q28.4 21.6 24 26.2Z" fill="#fff4e2" />
        <ellipse cx="24" cy="27.6" rx="2" ry="1.5" fill="#f59fb0" />
        <path d="M24 29.2v1.6M21.2 32Q24 34.2 26.8 32" fill="none" stroke="#8a5a3c" strokeWidth="1.1" strokeLinecap="round" />
        <Eyes y={20.6} gap={6.6} />
        <circle cx="12.4" cy="31.6" r="2.4" fill="#ffa8a0" opacity="0.85" />
        <circle cx="35.6" cy="31.6" r="2.4" fill="#ffa8a0" opacity="0.85" />
        {/* His hammer, held up beside him. */}
        <g transform="rotate(18 38 38)">
          <rect x="36.9" y="31.4" width="2.4" height="14.6" rx="1" fill="#d9a868" />
          <rect x="33.4" y="28.2" width="9.4" height="4.6" rx="1.1" fill="#5a5e66" />
          <rect x="33.4" y="28.2" width="2.2" height="4.6" rx="0.8" fill="#7d828b" />
        </g>
      </>
    ),
  },
  wilf: {
    backdrop: "#ffe6cc",
    art: (
      <>
        {/* His big pink digging paws, held up, each with three pale claws. */}
        <ellipse cx="9.6" cy="41.6" rx="5.4" ry="4.4" fill="#f7b2c0" />
        <ellipse cx="38.4" cy="41.6" rx="5.4" ry="4.4" fill="#f7b2c0" />
        <path d="M5.2 39.4 4.6 35.4 7.6 37.8ZM8.6 37.6 9.6 33.6 11.4 37.4ZM12.2 38.2 14.6 35 14.6 39.2Z" fill="#fff3e6" stroke="#d9b494" strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M42.8 39.4 43.4 35.4 40.4 37.8ZM39.4 37.6 38.4 33.6 36.6 37.4ZM35.8 38.2 33.4 35 33.4 39.2Z" fill="#fff3e6" stroke="#d9b494" strokeWidth="0.7" strokeLinejoin="round" />
        {/* His soft grey-violet head, coming down to a long snout. */}
        <path d="M8.8 24Q8.8 9.6 24 9.2Q39.2 9.6 39.2 24Q39.2 30.4 33.6 34.6Q30.4 37 29.6 39.6Q28.2 43.6 24 43.8Q19.8 43.6 18.4 39.6Q17.6 37 14.4 34.6Q8.8 30.4 8.8 24Z" fill="#7a7284" />
        <path d="M17.8 32.4Q24 28.6 30.2 32.4Q30.4 37.6 28.8 40.4Q27.2 43.2 24 43.4Q20.8 43.2 19.2 40.4Q17.6 37.6 17.8 32.4Z" fill="#fff" opacity="0.2" />
        <ellipse cx="24" cy="39.6" rx="3.2" ry="2.7" fill="#f5a3b5" />
        <ellipse cx="23" cy="38.8" rx="1" ry="0.7" fill="#fff" opacity="0.65" />
        <path d="M20.4 35.4Q24 37 27.6 35.4" fill="none" stroke="#655e70" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
        {/* His round gold glasses, with his small eyes behind them. */}
        <circle cx="17" cy="24.4" r="5.4" fill="#fff" opacity="0.32" />
        <circle cx="31" cy="24.4" r="5.4" fill="#fff" opacity="0.32" />
        <circle cx="17" cy="24.4" r="5.4" fill="none" stroke="#e8b23a" strokeWidth="1.7" />
        <circle cx="31" cy="24.4" r="5.4" fill="none" stroke="#e8b23a" strokeWidth="1.7" />
        <path d="M22.4 24Q24 22.6 25.6 24" fill="none" stroke="#e8b23a" strokeWidth="1.7" strokeLinecap="round" />
        <Eyes y={24.6} gap={7} size={1.8} />
        <circle cx="12.4" cy="31.6" r="2" fill="#ffa8a0" opacity="0.8" />
        <circle cx="35.6" cy="31.6" r="2" fill="#ffa8a0" opacity="0.8" />
        {/* His head torch: the strap round his brow, and the lamp shining in the middle. */}
        <path d="M9.8 18.4Q24 11.6 38.2 18.4" fill="none" stroke="#3b3f46" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="24" cy="12.6" r="4.6" fill="#3b3f46" />
        <circle cx="24" cy="12.6" r="3.4" fill="#ffd43b" />
        <circle cx="24" cy="12.6" r="1.9" fill="#fff8d6" />
        <path d="M24 5.6V3.2M17.8 7.6 16.2 5.8M30.2 7.6 31.8 5.8" fill="none" stroke="#ffd43b" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  daphne: { backdrop: "#dff2d0", art: DAPHNE },
  freddie: { backdrop: "#ffe3d6", art: FREDDIE },
  maggie: { backdrop: "#d6ebff", art: MAGGIE },
  clyde: { backdrop: "#ddefc4", art: CLYDE },
  pippa: { backdrop: "#e4d6ff", art: PIPPA },
  gilbert: { backdrop: "#d3f0ee", art: GILBERT },
  angus: { backdrop: "#fff0c2", art: ANGUS },
  ...HARBOUR_FACES,
  ...GARDEN_FACES,
  ...CITY_FACES,
  ...CASTLE_FACES,
  ...FUNFAIR_FACES,
  ...AIRFIELD_FACES,
  ...GUEST_FACES,
  milo: {
    backdrop: "#c8f0d0",
    art: (
      <>
        <ellipse cx="16" cy="12.5" rx="5" ry="11.5" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="1.2" transform="rotate(-10 16 12.5)" />
        <ellipse cx="32" cy="12.5" rx="5" ry="11.5" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="1.2" transform="rotate(10 32 12.5)" />
        <ellipse cx="16" cy="13" rx="2.3" ry="7.5" fill="#ffb3c6" transform="rotate(-10 16 13)" />
        <ellipse cx="32" cy="13" rx="2.3" ry="7.5" fill="#ffb3c6" transform="rotate(10 32 13)" />
        <path d="M10.5 39q13.5 7 27 0l-1 6.5h-25Z" fill="#ff7a66" />
        <circle cx="24" cy="29.5" r="14.5" fill="#fff7ec" stroke="#f4e4d2" strokeWidth="1.2" />
        <Eyes y={27} gap={6} />
        <circle cx="14.5" cy="32.5" r="2.8" fill="#ff9db6" opacity="0.75" />
        <circle cx="33.5" cy="32.5" r="2.8" fill="#ff9db6" opacity="0.75" />
        <ellipse cx="24" cy="31.5" rx="2" ry="1.5" fill="#ff8fab" />
        <path d="M24 33v1.5M21 36q3 2 6 0" fill="none" stroke="#c98a8a" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
};

interface FaceProps {
  who: FaceId;
  className?: string;
}

/** A round portrait sticker. Decorative: the name is always written next to it. */
export function Face({ who, className }: FaceProps) {
  const { backdrop, art } = FACES[who];
  return (
    <span className={cx("face", className)} style={{ backgroundColor: backdrop }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width="48" height="48" focusable="false">
        {art}
      </svg>
    </span>
  );
}
