import type { ReactNode } from "react";
import { hidingHint } from "@/game/logic/dialogs";
import { LITTLE_ONES } from "@/game/logic/nextThing";
import { allTunesCopied, type Progress } from "@/game/logic/progression";
import type { JobKind, TreasureKind, World } from "@/game/world/types";
import { GEM_RAINBOW } from "../../canvas/lib/palette";
import { GemMark, JobSticker, LittleSticker, MusicSticker } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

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

/** One place to go to. */
interface Clue {
  id: string;
  hint: string;
  done: boolean;
  picture: ReactNode;
}

interface CluesProps {
  words: ClueWords;
  clues: readonly Clue[];
  /** Somebody can hear them: a small speaker says so. */
  aloud: boolean;
  onSay: (picture: ReactNode, line: string) => void;
}

/** A hint for every place to go, each a button that says it aloud and big. */
function Clues({ words, clues, aloud, onSay }: CluesProps) {
  return (
    <section>
      <h3 className="stickerbook__heading">{words.heading}</h3>
      <ul className="stickerbook__clues">
        {clues.map(({ id, hint, done, picture }) => (
          <li key={id}>
            <Button bare className="stickerbook__clue" data-found={done || undefined} onClick={() => onSay(picture, done ? `${words.done} ${hint}` : hint)}>
              {picture}
              <span className="stickerbook__hint">{hint}</span>
              {done ? (
                <span className="stickerbook__mark">
                  <Icon name="check" />
                  <span className="sr-only">{words.mark}</span>
                </span>
              ) : (
                aloud && (
                  <span className="stickerbook__mark" data-speaker="">
                    <Icon name="sound" />
                  </span>
                )
              )}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Where to look on an island: a hint for each of the little ones, for each hidden treasure, in the colour
 * it has out there, for each place that needs help, and for the music box.
 */
export function IslandClues({ world, progress, ...rest }: { world: World; progress: Progress } & Pick<CluesProps, "aloud" | "onSay">) {
  const { treasures, jobs, found } = progress[world.id];
  const { kind, littleOnes } = world.mission;
  return (
    <>
      <Clues
        words={{ heading: `Where the ${LITTLE_ONES[kind][1]} hide`, done: "You found this one!", mark: "Found" }}
        clues={littleOnes.map(({ id }) => ({ id, hint: hidingHint(id), done: found.includes(id), picture: <LittleSticker kind={kind} /> }))}
        {...rest}
      />
      {world.hunt && (
        <Clues
          words={TREASURE_MAP[world.hunt.kind]}
          clues={world.hunt.items.map(({ id, hint }, index) => ({
            id,
            hint,
            done: treasures.includes(id),
            picture: <GemMark color={GEM_RAINBOW[index % GEM_RAINBOW.length]} />,
          }))}
          {...rest}
        />
      )}
      <Clues
        words={JOB_MAP[world.job.kind]}
        clues={world.job.spots.map(({ id, hint }) => ({ id, hint, done: jobs.includes(id), picture: <JobSticker kind={world.job.kind} /> }))}
        {...rest}
      />
      <Clues
        words={MUSIC_MAP}
        clues={[{ id: "music", hint: world.music.hint, done: allTunesCopied(progress, world.id), picture: <MusicSticker world={world.id} /> }]}
        {...rest}
      />
    </>
  );
}
