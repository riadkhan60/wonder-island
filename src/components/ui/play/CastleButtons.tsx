"use client";

/**
 * Storybook Castle's games on the screen: what there is to choose from, the
 * card with what is there to be read and the speaker that reads it out, and
 * the reins Domino is ridden with on a touch screen.
 */
import type { CSSProperties, ReactNode } from "react";
import { written } from "@/game/logic/lettering";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { coverOf } from "../../canvas/worlds/castle/palette";
import { Face } from "../art/Faces";
import { Lettering, WordPicture } from "../art/WordPicture";
import { useTouchMode } from "../hooks/useTouchMode";
import { cx } from "../kit/cx";
import { Key } from "../kit/Fields";
import { Icon } from "../kit/Icon";
import type { CardPart, CastleCard, CastlePad, CastlePick } from "./castlePad";
import type { PadButton } from "./gardenPad";
import { leverHandlers } from "./LeverPad";
import { SteerButton, useHold } from "./Steering";

/** Presses something in the game. What comes of it has a sound of its own; a press that nothing comes of is answered with a soft tap. */
export function answered(press: () => void): void {
  let heard = false;
  const off = gameEvents.on("activity-event", () => {
    heard = true;
  });
  press();
  off();
  if (!heard) gameEvents.emit("ui-tap", {});
}

/** The presses of a button that counts as the finger lands on it. */
const landing = (press: () => void) => leverHandlers({ press: "go", ready: true }, () => answered(press));

const GROUPS: Record<CastlePad["kind"], string> = { letters: "Letters", banners: "Banners", pictures: "Pictures", books: "Books", gaps: "Shelf", pony: "Reins" };

/** One letter, banner, picture or book to choose. One that is done with keeps its place, paler and with a tick; `marked` is whether it wears the ring of what is picked out. */
function Pick({ pick, book, ready, marked, choose }: { pick: CastlePick; book: boolean; ready: boolean; marked: boolean; choose: (at: number) => void }) {
  const away = pick.look === "away";
  return (
    <button
      type="button"
      className="btn btn--cloud castle-pad__pick"
      aria-label={pick.label}
      aria-disabled={away || !ready ? true : undefined}
      data-look={pick.look}
      data-hint={pick.look === "glow" ? "" : undefined}
      data-picked={marked && pick.picked ? "" : undefined}
      style={book && pick.letters ? ({ "--spine": coverOf(pick.letters) } as CSSProperties) : undefined}
      {...landing(() => {
        if (ready && !away) choose(pick.at);
      })}
    >
      {pick.picture && <WordPicture name={pick.picture} />}
      {pick.letters && <Lettering text={pick.letters} />}
      {away && (
        <span className="castle-pad__tick">
          <Icon name="check" />
        </span>
      )}
    </button>
  );
}

/** An arrow along the shelf, or the big button that hangs a picture, puts a book in its place, or goes on. */
function PadPress({ button, className, children }: { button: PadButton; className: string; children?: ReactNode }) {
  const pressActivity = useGameStore((state) => state.pressActivity);
  const touch = useTouchMode();
  return (
    <button
      type="button"
      className={cx("btn btn--xl", className)}
      aria-label={children ? button.label : undefined}
      aria-disabled={button.ready ? undefined : true}
      data-hint={button.glow ? "" : undefined}
      {...landing(() => pressActivity(button.press))}
    >
      {children ?? button.label}
      {!touch && <Key wide={button.key.length > 1}>{button.key}</Key>}
    </button>
  );
}

/** The shelf, big enough to be read on any screen, with the book that is to go on it standing where it would go. */
function Shelf({ books, held, at }: { books: readonly string[]; held: string; at: number }) {
  const row = [...books.slice(0, at), held, ...books.slice(at)];
  return (
    <div
      className="castle-pad__shelf"
      role="img"
      aria-label={`On the shelf: ${books.join(", ")}. ${at === 0 ? `In front of ${books[0]}` : `After ${books[at - 1]}`}: ${held}`}
      // How wide all their words are together, for as high as they are written: the letters are as big as there is room for.
      style={{ "--letters": row.reduce((sum, word) => sum + written(word).width, 0).toFixed(2), "--books": row.length } as CSSProperties}
    >
      {row.map((word, i) => (
        <span key={word} className="castle-pad__book" data-held={i === at ? "" : undefined} style={{ "--spine": coverOf(word) } as CSSProperties}>
          <span className="castle-pad__title">
            <Lettering text={word} />
          </span>
        </span>
      ))}
    </div>
  );
}

/** What there is to press in one of the standing games, along the bottom of the screen. */
export function CastleButtons({ pad }: { pad: CastlePad }) {
  const answerActivity = useGameStore((state) => state.answerActivity);
  const tapActivity = useGameStore((state) => state.tapActivity);
  const touch = useTouchMode();
  const { kind, ready, picks, along, go, shelf } = pad;
  if (picks.length === 0 && !along && !go) return null;
  // A picture is tapped to read its sentence first, and hung with the big button or with one more tap.
  const choose = kind === "pictures" ? tapActivity : answerActivity;
  return (
    <div className="castle-pad" data-kind={kind}>
      {picks.length > 0 && (
        <div className="castle-pad__picks" role="group" aria-label={GROUPS[kind]} style={{ "--picks": picks.length } as CSSProperties}>
          {picks.map((pick) => (
            <Pick key={pick.at} pick={pick} book={kind === "books"} ready={ready} marked={!touch || kind === "pictures"} choose={choose} />
          ))}
        </div>
      )}
      {shelf && <Shelf {...shelf} />}
      {along && (
        <PadPress button={along.left} className="btn--sky btn--round castle-pad__along castle-pad__along--left">
          <Icon name="next" />
        </PadPress>
      )}
      {go && <PadPress button={go} className="btn--leaf castle-pad__go" />}
      {along && (
        <PadPress button={along.right} className="btn--sky btn--round castle-pad__along">
          <Icon name="next" />
        </PadPress>
      )}
    </div>
  );
}

/** The button that reads out what is there to be read. E presses it too. */
function Speaker({ glow }: { glow: boolean }) {
  const interact = useGameStore((state) => state.interact);
  const touch = useTouchMode();
  return (
    <button type="button" className="btn btn--sun btn--round castle-card__speaker" aria-label="Read it to me" data-hint={glow ? "" : undefined} {...leverHandlers({ press: "go", ready: true }, () => interact())}>
      <Icon name="sound" />
      {!touch && <Key>E</Key>}
    </button>
  );
}

/** What a word on the card is, for who cannot see it: whole, or as far as it goes, and never what is still to be found. */
function saidOf(word: readonly CardPart[]): string {
  const gaps = word.reduce((sum, part) => sum + (part.letters ? 0 : part.wide), 0);
  if (gaps === 0) return word.map((part) => part.letters).join("");
  const there = word.filter((part) => part.letters).map((part) => part.letters.toUpperCase().split("").join(" "));
  const left = `${gaps} ${there.length > 0 ? "more " : ""}letter${gaps === 1 ? "" : "s"} to find`;
  return there.length > 0 ? `${there.join(", ")}, and ${left}` : left;
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

/**
 * The card of the game that is being played: who asks, what they ask, and
 * what there is to read for it. The arrow that shows the way comes from the
 * overlay.
 */
export function CastleCardView({ card, arrow }: { card: CastleCard; arrow?: ReactNode }) {
  const { who, ask, lines, picture, word, alphabet, speaker } = card;
  return (
    <div className="castle-card" data-speaks={speaker ? "" : undefined} data-alphabet={alphabet === null ? undefined : ""}>
      <Face who={who} className="castle-card__face" />
      <div className="castle-card__what">
        {ask && <p className="castle-card__ask">{ask}</p>}
        {lines.map(({ text, done }) => (
          <p key={text} className="castle-card__line" data-done={done ? "" : undefined}>
            {done && <Icon name="check" />}
            {text}
          </p>
        ))}
        {word.length > 0 && (
          <p className="castle-card__word" role="img" aria-label={saidOf(word)}>
            {picture && <WordPicture name={picture} />}
            {word.map(({ letters, wide, now }, i) =>
              letters ? (
                <span key={i} className="castle-card__part" data-now={now ? "" : undefined}>
                  <Lettering text={letters} />
                </span>
              ) : (
                <span key={i} className="castle-card__gap" data-now={now ? "" : undefined} style={{ "--wide": wide } as CSSProperties} />
              ),
            )}
          </p>
        )}
      </div>
      {arrow}
      {speaker && <Speaker glow={speaker === "glow"} />}
      {picture && word.length === 0 && (
        <span className="castle-card__page">
          <WordPicture name={picture} />
        </span>
      )}
      {alphabet !== null && (
        <p className="castle-card__alphabet" role="img" aria-label={alphabet ? `The alphabet, with ${alphabet.toUpperCase().split("").sort().join(", ")} marked` : "The alphabet"}>
          {ALPHABET.map((letter) => (
            <span key={letter} data-marked={alphabet.includes(letter) ? "" : undefined}>
              {letter}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** The word to jump, for as long as a thumb is on it. It lights up when a press now will leap what is coming. */
function JumpButton({ glow }: { glow: boolean }) {
  const hold = useHold("rise");
  return (
    <button type="button" className="btn btn--sun btn--xl btn--round reins__jump" data-glow={glow ? "" : undefined} {...hold}>
      <Icon name="jump" />
      <span className="reins__word">Jump</span>
    </button>
  );
}

function ReinButton({ word, push, look }: { word: string; push: "up" | "back"; look: "go" | "brake" }) {
  const hold = useHold(push);
  return (
    <button type="button" className={`btn pedal pedal--${look}`} {...hold}>
      <Icon name="next" />
      <span className="pedal__word">{word}</span>
    </button>
  );
}

/** How Domino is ridden with two thumbs: which way to go under one, and a word to go, a word to stop and a word to jump under the other. */
export function PonyPad({ jump }: { jump: boolean }) {
  return (
    <div className="drives reins" data-kind="pony">
      <div className="drives__wheel" role="group" aria-label="Reins">
        <SteerButton way="left" />
        <SteerButton way="right" />
      </div>
      <div className="drives__pedals" role="group" aria-label="Words for Domino">
        <ReinButton word="Whoa" push="back" look="brake" />
        <ReinButton word="Go" push="up" look="go" />
      </div>
      <JumpButton glow={jump} />
    </div>
  );
}
