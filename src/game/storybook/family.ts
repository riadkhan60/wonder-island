/** Who belongs to whom: their faces on a page lead to their own pages. */
import { EXTRAS } from "@/game/chapter/cast";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";

export interface Kin {
  label: string;
  who: readonly string[];
}

/** Those who belong together, the grown-up first. */
const TOGETHER: readonly Kin[] = [
  ...WORLD_IDS.map(getWorld).map(({ mission }) => ({ label: "Family", who: [mission.host, ...mission.littleOnes.map(({ id }) => id)] })),
  { label: "Cousins", who: ["freddie", "tansy", "teasel"] },
  { label: "Family", who: ["darcy", "shimmer"] },
  { label: "Flock", who: ["lola", ...EXTRAS.map(({ id }) => id)] },
  { label: "Team", who: ["yuki", "barley", "bramble", "clover"] },
  { label: "Team", who: ["zola", "skip", "pepper", "monty"] },
  { label: "Team", who: ["darcy", "glint", "twizzle", "sunbeam"] },
];

const RIDERS = ["milo", ...getWorld("castle").npcs.map(({ id }) => id)];
const ponyOf = (rider: string) => (rider === "milo" ? "pony-domino" : `pony-${rider}`);

export function familyOf(who: string): readonly Kin[] {
  return [
    ...TOGETHER.filter((kin) => kin.who.includes(who)).map(({ label, who: all }) => ({ label, who: all.filter((one) => one !== who) })),
    ...(RIDERS.includes(who) ? [{ label: "Pony", who: [ponyOf(who)] }] : []),
    ...RIDERS.filter((rider) => ponyOf(rider) === who).map((rider) => ({ label: "Rider", who: [rider] })),
  ];
}
