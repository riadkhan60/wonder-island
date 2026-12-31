/**
 * Turns the rewards from one action into at most one celebration card, so a
 * child is never buried under a stack of pop-ups.
 */
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { BADGES, type BadgeId, type RewardEvent } from "./progression";

export interface Celebration {
  kind: "badge" | "level-up" | "world-open" | "world-complete" | "chapter-open";
  title: string;
  subtitle: string;
  icon: string;
  /** Every badge earned by the same action, shown as stickers on the card. */
  badges: BadgeId[];
  level?: { level: number; title: string };
  /** The world that was finished or has just opened. */
  world?: WorldId;
}

const WORLD_ICONS: Record<WorldId, string> = {
  forest: "🌈",
  snow: "⛄",
  beach: "🐚",
  meadow: "🍁",
  valley: "🦕",
  savanna: "🦒",
  jungle: "🌴",
  moon: "🚀",
  reef: "🐠",
  peaks: "🏔️",
  canyon: "🏜️",
  town: "🏗️",
  railway: "🚂",
  harbour: "⛵",
  garden: "🌷",
  city: "⚙️",
  castle: "🏰",
  funfair: "🎡",
  airfield: "✈️",
};

export function celebrationFromRewards(rewards: readonly RewardEvent[]): Celebration | null {
  const badges: BadgeId[] = [];
  let level: Celebration["level"];
  let finished: WorldId | undefined;
  let opened: WorldId | undefined;
  let chapter = false;
  for (const reward of rewards) {
    if (reward.type === "badge") badges.push(reward.badge);
    else if (reward.type === "level-up") level = { level: reward.level, title: reward.title };
    else if (reward.type === "world-complete") finished = reward.world;
    else if (reward.type === "world-open") opened = reward.world;
    else if (reward.type === "chapter-open") chapter = true;
  }

  if (finished) {
    return {
      kind: "world-complete",
      title: `${getWorld(finished).name} Champion!`,
      subtitle: "You finished everything. You are amazing!",
      icon: WORLD_ICONS[finished],
      badges,
      level,
      world: finished,
    };
  }
  if (opened) {
    return {
      kind: "world-open",
      title: `${getWorld(opened).name} is open!`,
      subtitle: "The balloon is ready. Hop in to fly there!",
      icon: "🎈",
      badges,
      level,
      world: opened,
    };
  }
  if (chapter) {
    return {
      kind: "chapter-open",
      title: "The Big Rescue is open!",
      subtitle: "Suki needs you once more. Go and talk to her!",
      icon: "☁️",
      badges,
      level,
    };
  }
  if (level) {
    return {
      kind: "level-up",
      title: `Level ${level.level}!`,
      subtitle: `You are now ${/^[AEIOU]/.test(level.title) ? "an" : "a"} ${level.title}!`,
      icon: "🎉",
      badges,
      level,
    };
  }
  if (badges.length > 0) {
    const first = BADGES[badges[0]];
    return { kind: "badge", title: first.title, subtitle: first.description, icon: first.icon, badges };
  }
  return null;
}

/** The stickers a card brings besides what it is called after. */
export function furtherStickers({ kind, badges, world }: Pick<Celebration, "kind" | "badges" | "world">): BadgeId[] {
  return kind === "badge" ? badges.slice(1) : badges.filter((id) => kind !== "world-complete" || id !== `${world}-champion`);
}

/** The card without the news that `world` is open: what else it brings, or null if that was all. */
export function withoutOpening<Card extends Celebration>(card: Card, world: WorldId): Card | null {
  if (card.kind !== "world-open" || card.world !== world) return card;
  const rest = celebrationFromRewards([
    ...card.badges.map((badge): RewardEvent => ({ type: "badge", badge })),
    ...(card.level ? [{ type: "level-up", ...card.level } as const] : []),
  ]);
  return rest && { ...card, world: undefined, ...rest };
}
