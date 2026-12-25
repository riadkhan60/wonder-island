"use client";

import { useId, type ReactNode } from "react";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import {
  BADGES,
  BADGE_ORDER,
  allTunesCopied,
  chapterGoals,
  computeXp,
  earnedBadges,
  goals,
  homeSoFar,
  isChapterOpen,
  levelProgress,
  type ChapterGoal,
  type Goal,
  type Progress,
} from "@/game/logic/progression";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore, useWorld } from "@/game/state/progressStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { voice } from "@/game/audio/voice";
import type { JobKind, TreasureKind, World } from "@/game/world/types";
import { GEM_RAINBOW } from "../../canvas/lib/palette";
import {
  BadgeSticker,
  FlowerPictureSticker,
  FriendsSticker,
  GemMark,
  JobSticker,
  LittleSticker,
  MusicSticker,
  PhotographSticker,
  PuzzleSticker,
  StarSticker,
  TreasureSticker,
} from "../art/Stickers";
import { LevelRing, Pips } from "../kit/Bits";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Modal, ModalCard } from "../kit/Modal";

/** The little picture in front of something to do. */
function goalArt(goal: Goal, world: World): ReactNode {
  if (goal.id === "stars") return <StarSticker />;
  if (goal.id === "rescue") return <LittleSticker kind={world.mission.kind} />;
  if (goal.id === "hunt") return world.hunt ? <TreasureSticker kind={world.hunt.kind} /> : null;
  if (goal.id === "job") return <JobSticker kind={world.job.kind} />;
  if (goal.id === "tunes") return <MusicSticker world={world.id} />;
  return <PuzzleSticker id={goal.id} />;
}

interface Dots {
  current: number;
  total: number;
}

/** Something to do, as it stands in the list: with one dot for each time it has to be done, if nothing else is said. */
interface Task extends Dots {
  id: string;
  picture: ReactNode;
  label: string;
  done: boolean;
  dots?: Dots;
}

/** What there is to do in the last chapter: a dot for every island whose friends are at the party, as two hundred would be too many to count. */
function chapterTask(goal: ChapterGoal, { chapter }: Progress): Task {
  if (goal.id === "gather") return { ...goal, picture: <FriendsSticker />, dots: { current: chapter.home.length, total: GUEST_WORLDS.length } };
  return { ...goal, picture: goal.id === "photograph" ? <PhotographSticker /> : <FlowerPictureSticker /> };
}

/** Things to do, and how far they are done. */
function Tasks({ heading, tasks }: { heading: string; tasks: readonly Task[] }) {
  return (
    <>
      <h2 className="sheet__heading">{heading}</h2>
      <ul className="goals">
        {tasks.map(({ id, picture, label, current, total, done, dots = { current, total } }) => (
          <li key={id} className="goal" data-done={done || undefined}>
            {picture}
            <span className="goal__label">{label}</span>
            {done ? (
              <span className="goal__done">
                <Icon name="check" />
                <span className="sr-only">Done</span>
              </span>
            ) : (
              <span className="goal__count">
                {current} / {total}
              </span>
            )}
            <Pips {...dots} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** The words for a list of places: its heading, what is said of a place already done, and what a check mark means. */
interface ClueWords {
  heading: string;
  done: string;
  mark: string;
}

const TREASURE_MAP: Record<TreasureKind, ClueWords> = {
  gem: { heading: "Where the gems hide", done: "You found this one!", mark: "Found" },
};

const JOB_MAP: Record<JobKind, ClueWords> = {
  water: { heading: "Where the flowers are thirsty", done: "These flowers are blooming!", mark: "Watered" },
  light: { heading: "Where the lanterns are dark", done: "This lantern is glowing!", mark: "Lit" },
  build: { heading: "Where to build sandcastles", done: "You built a sandcastle here!", mark: "Built" },
  plant: { heading: "Where to plant the seeds", done: "A pumpkin is growing here!", mark: "Planted" },
  dig: { heading: "Where the fossils are buried", done: "You dug this one up!", mark: "Dug up" },
  fill: { heading: "Where the pools are dry", done: "This pool is full of water!", mark: "Filled" },
  hang: { heading: "Where the birdhouses fell", done: "This birdhouse is up again!", mark: "Hung up" },
  launch: { heading: "Where the toy rockets wait", done: "This rocket flew up to the stars!", mark: "Launched" },
  wake: { heading: "Where the clams are sleeping", done: "This clam is awake! See its pearl!", mark: "Woken up" },
  fly: { heading: "Where the kites are lying", done: "This kite is flying high in the breeze!", mark: "Flying" },
  raise: { heading: "Where the race flags are down", done: "This race flag is flying by the track!", mark: "Raised" },
  paint: { heading: "Where the new doors are bare", done: "This door has its bright new paint!", mark: "Painted" },
  polish: { heading: "Where the brass bells are dull", done: "This bell shines and rings again!", mark: "Polished" },
  mend: { heading: "Where the nets need mending", done: "This net is as good as new!", mark: "Mended" },
  prop: { heading: "Where the seedlings are drooping", done: "This seedling is standing tall!", mark: "Propped up" },
  wind: { heading: "Where the clockwork has run down", done: "This robot is up and waving!", mark: "Wound up" },
  open: { heading: "Where the shutters are shut", done: "This window is open, with its picture inside!", mark: "Opened" },
  pump: { heading: "Where the soft animals lie flat", done: "This one is pumped up! Bounce on it!", mark: "Pumped up" },
  spin: { heading: "Where the pinwheels stand still", done: "This pinwheel is spinning in the wind!", mark: "Spinning" },
};

const MUSIC_MAP: ClueWords = { heading: "Where the music box is", done: "You copied all its tunes!", mark: "All tunes copied" };

interface Clue {
  id: string;
  hint: string;
  done: boolean;
  picture: ReactNode;
}

/**
 * A hint for every place to go: each hidden treasure, in the colour it has
 * out there, or each place that needs help. Tapping a hint reads it aloud,
 * for children who cannot read yet.
 */
function Clues({ words, clues }: { words: ClueWords; clues: readonly Clue[] }) {
  return (
    <>
      <h2 className="sheet__heading">{words.heading}</h2>
      <ul className="clues">
        {clues.map((clue) => (
          <li key={clue.id}>
            <button
              type="button"
              className="hint"
              data-found={clue.done || undefined}
              onClick={() => voice.speak(clue.done ? `${words.done} ${clue.hint}` : clue.hint)}
            >
              {clue.picture}
              <span className="hint__words">{clue.hint}</span>
              {clue.done && (
                <span className="goal__done">
                  <Icon name="check" />
                  <span className="sr-only">{words.mark}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Milo's sticker book: his level, the things to do in the world he is in (at
 * the airfield those of the last chapter first, once it has begun), a hint
 * for each of its hidden treasures, for each place that needs his help and
 * for its music box, and every sticker to earn on the whole island.
 */
export function StickerBook() {
  const progress = useProgressStore((state) => state.progress);
  const everythingOpen = useSettingsStore((state) => state.openWorlds);
  const world = useWorld();
  const closePanel = useGameStore((state) => state.closePanel);
  const titleId = useId();

  const level = levelProgress(computeXp(progress));
  const earned = new Set(earnedBadges(progress));
  const page = progress[world.id];

  return (
    <Modal titleId={titleId} wide onClose={closePanel}>
      <ModalCard titleId={titleId} title="Milo's sticker book" icon="book" tone="sun">
        <div className="sheet__body">
          <div className="level-card">
            <LevelRing level={level.level} fraction={level.fraction} className="level-ring--big" />
            <div className="level-card__words">
              <p className="level-card__title">{level.title}</p>
              <p className="level-card__sub">
                Level {level.level}
                {level.needed === null ? ", the very top!" : null}
              </p>
            </div>
            <div
              className="meter"
              role="img"
              aria-label={
                level.needed === null
                  ? "Top level reached"
                  : `${level.current} of ${level.needed} points to the next level`
              }
            >
              <span style={{ inlineSize: `${Math.round(level.fraction * 100)}%` }} />
            </div>
          </div>

          {world.id === "airfield" && (isChapterOpen(progress, everythingOpen) || homeSoFar(progress) > 0 || progress.chapter.field.pictures > 0) && (
            <Tasks heading="The Big Rescue" tasks={chapterGoals(progress).map((goal) => chapterTask(goal, progress))} />
          )}

          <Tasks heading={`Things to do in ${world.name}`} tasks={goals(progress, world.id).map((goal) => ({ ...goal, picture: goalArt(goal, world) }))} />

          {world.hunt && (
            <Clues
              words={TREASURE_MAP[world.hunt.kind]}
              clues={world.hunt.items.map((item, index) => ({
                id: item.id,
                hint: item.hint,
                done: page.treasures.includes(item.id),
                picture: <GemMark color={GEM_RAINBOW[index % GEM_RAINBOW.length]} />,
              }))}
            />
          )}

          <Clues
            words={JOB_MAP[world.job.kind]}
            clues={world.job.spots.map((spot) => ({
              id: spot.id,
              hint: spot.hint,
              done: page.jobs.includes(spot.id),
              picture: <JobSticker kind={world.job.kind} />,
            }))}
          />

          <Clues
            words={MUSIC_MAP}
            clues={[{ id: "music", hint: world.music.hint, done: allTunesCopied(progress, world.id), picture: <MusicSticker world={world.id} /> }]}
          />

          <h2 className="sheet__heading">Stickers</h2>
          <ul className="stickers">
            {BADGE_ORDER.map((id) => (
              <li key={id} data-earned={earned.has(id) || undefined}>
                <BadgeSticker id={id} earned={earned.has(id)} />
                <span>{BADGES[id].title}</span>
                {!earned.has(id) && <span className="sr-only"> (not earned yet)</span>}
              </li>
            ))}
          </ul>
        </div>

        <form method="dialog" className="sheet__actions">
          <Button type="submit" value="done" tone="leaf" size="lg" data-autofocus>
            <Icon name="check" />
            Done
          </Button>
        </form>
      </ModalCard>
    </Modal>
  );
}
