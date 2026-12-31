"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { dampAngle } from "@/game/core/math";
import { activityWords, againWords, placeWord, stillTrue, type WordsTone } from "@/game/logic/actionWords";
import type { ActivityEvent, ActivityGame, RoundCount } from "@/game/logic/activities";
import { byTheWay } from "@/game/logic/castleWords";
import { MINIGAMES } from "@/game/logic/minigames";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { useSettingsStore } from "@/game/state/settingsStore";
import { HOLD } from "../../canvas/worlds/peaks/palette";
import { Face } from "../art/Faces";
import { PuzzleSticker } from "../art/Stickers";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { useTouchMode } from "../hooks/useTouchMode";
import { KeyCard } from "../kit/Bits";
import { Button, type ButtonTone } from "../kit/Button";
import { Key } from "../kit/Fields";
import { Icon, type IconName } from "../kit/Icon";
import { Sentences } from "../kit/Sentences";
import {
  activityView,
  keyHints,
  lapLine,
  onTheCard,
  padNow,
  shotHeading,
  standsBeside,
  wordsAtTheSide,
  sumLine,
  talkByButtons,
  wayGuide,
  wayTurn,
  type ActivityView,
  type AnswerButton,
  type Arrow,
  type CallCard,
  type HoldButton,
  type LambToken,
  type RaceCard,
  type RoundAction,
  type StripLetter,
  type TaskCard,
} from "./actionPad";
import { LowPad, PhotoAlbumView, PhotoCardView, PlanePad, PostCardView } from "./AirfieldPads";
import { CityButtons, HoverPad } from "./CityPads";
import type { CardPicture } from "./cardPicture";
import { CardPictureView } from "./CardPictures";
import { captions } from "./captions";
import { CastleButtons, CastleCardView, PonyPad } from "./CastleButtons";
import { FairButtons } from "./FairButtons";
import { GardenButtons } from "./GardenButtons";
import { QuayButtons, SeaChart } from "./HarbourPads";
import { Lever, LeverPad, PlankButtons } from "./LeverPad";
import { SayAgain } from "./SayAgain";
import { DrivePad, SteerButton, WingsPad } from "./Steering";
import { PressButtons, TrainPad } from "./TrainPad";

/**
 * What the overlay shows, read from the game as it runs. The game changes
 * every frame, but what is on screen only now and then: the words for it are
 * compared, and the overlay is drawn again only when they change.
 */
function useActivityView(): ActivityView | null {
  const voiceOn = useSettingsStore((state) => state.voice);
  const canSpeak = useCanSpeak();
  // A device with no voice to speak with is the same as the voice turned off: the arrows stay.
  const speaks = voiceOn && canSpeak;
  const words = useGameStore((state) => (state.activity ? JSON.stringify(activityView(state.activity, speaks)) : ""));
  return useMemo(() => (words ? (JSON.parse(words) as ActivityView) : null), [words]);
}

/** Lines longer than this are set a little smaller on a phone (see hud.css). */
const LONG_LINE = 40;

interface Said {
  serial: number;
  line: string;
  tone: WordsTone;
  /** What it was said of, and how the game stood then; nothing for the question at a round's end. */
  of?: { event: ActivityEvent; then: ActivityGame };
}

/**
 * The last thing said about the game: a start, a whoosh, a lamb counted in, a
 * kind "not that one". Calls are left out; the call card shows those. A new
 * round starts with nothing said, and what a child was told to do goes once it
 * is no longer true.
 */
function useSaid(): Said | null {
  const [said, setSaid] = useState<Said | null>(null);
  useEffect(() => {
    let serial = 0;
    const screen = captions(byTheWay);
    const stopWords = gameEvents.on("activity-event", (event) => {
      const game = useGameStore.getState().activity?.game;
      if (!game) return;
      const words = activityWords(event, game);
      if (!words || words.tone === "call" || !screen.takes(event, words.line)) return;
      serial += 1;
      setSaid({ serial, line: words.line, tone: words.tone, of: { event, then: game } });
    });
    // A round to be played again: a cheer for the ride, and the question the buttons under it answer.
    const stopAgain = gameEvents.on("activity-again", ({ id }) => {
      serial += 1;
      setSaid({ serial, ...againWords(id) });
    });
    const stopRound = gameEvents.on("minigame-started", () => setSaid(null));
    return () => {
      stopWords();
      stopAgain();
      stopRound();
    };
  }, []);
  const holds = useGameStore((state) => !said?.of || stillTrue(said.of.event, state.activity?.game ?? null, said.line, said.of.then));
  return holds ? said : null;
}

/** Quick words fade after a while; counts, kind corrections and the big hooray stay until something new is said. */
const FADING: ReadonlySet<WordsTone> = new Set(["go", "good"]);

/** Left and right in the bottom corners for the sled, up over down at the side for Skye. */
function SteerPad({ kind, card }: { kind: "steer-x" | "steer-y"; card: CallCard | null }) {
  const ways: readonly Arrow[] = kind === "steer-x" ? ["left", "right"] : ["up", "down"];
  return (
    <div className={`steers steers--${kind === "steer-x" ? "x" : "y"}`}>
      {ways.map((way) => (
        <SteerButton key={way} way={way} glow={card !== null && card.glow && card.arrow === way} />
      ))}
    </div>
  );
}

/**
 * The climb's three letter buttons, left to right as the holds are on the
 * rock, in the colours of the row Gus asks about. While Milo climbs, the one
 * picked stays pressed and the others wait.
 */
function HoldButtons({ holds, row }: { holds: HoldButton[]; row: number }) {
  const pickHold = useGameStore((state) => state.pickHold);
  const colours = {
    "--hold": HOLD.rows[row % HOLD.rows.length],
    "--hold-face": HOLD.faces[row % HOLD.faces.length],
  } as CSSProperties;
  return (
    <div className="holds" style={colours}>
      {holds.map((hold) => (
        <Button
          // A new row's buttons are new buttons: no press or glow carries over from the row below.
          key={`${row}-${hold.column}`}
          size="xl"
          className="holds__letter"
          disabled={!hold.ready}
          data-hint={hold.hint ? "" : undefined}
          data-pressed={hold.picked ? "" : undefined}
          onClick={() => pickHold(hold.column)}
        >
          {hold.letter}
        </Button>
      ))}
    </div>
  );
}

/** The letters up the rock in ABC order: the next one lit, the climbed ones ticked off. */
function AbcStrip({ strip }: { strip: StripLetter[] }) {
  return (
    <ol className="abc" aria-label="The letters up the rock">
      {strip.map((letter, i) => (
        <li key={i} data-state={letter.state} aria-current={letter.state === "next" ? "step" : undefined}>
          {letter.letter}
        </li>
      ))}
    </ol>
  );
}

/** Wool, as overlapping puffs: drawn once a little bigger in the outline colour, then in cream on top. */
const PUFFS: readonly (readonly [number, number, number])[] = [
  [18, 14, 6.5],
  [25.5, 12.5, 6.5],
  [31.5, 17, 6],
  [25, 20, 6.5],
  [17.5, 20.5, 6],
];

/** A little lamb seen from the side, with its bell in the colour of its pen (the colour comes from CSS). */
function LambGlyph() {
  return (
    <svg viewBox="0 0 40 32" aria-hidden="true" focusable="false">
      <path d="M16 24v5.5M29 23v5.5" stroke="#5a4a40" strokeWidth={3} strokeLinecap="round" />
      <g fill="#d6c7ae">
        {PUFFS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r + 1.4} />
        ))}
      </g>
      <g fill="#fffaf0">
        {PUFFS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <ellipse cx={8.5} cy={15} rx={5.6} ry={6.6} fill="#a08876" />
      <ellipse cx={6.4} cy={9.4} rx={3.4} ry={1.8} transform="rotate(-28 6.4 9.4)" fill="#a08876" />
      <circle cx={11.5} cy={9} r={3.4} fill="#fffaf0" />
      <circle cx={7.2} cy={14.2} r={1.3} fill="#2b2a5e" />
      <circle cx={11.6} cy={22.6} r={3.2} fill="currentColor" stroke="rgb(43 42 94 / 0.45)" strokeWidth={1.2} />
    </svg>
  );
}

/** Lola's lambs, one for each, bell by bell: the ones home in full colour, the rest still out on the meadow. */
function LambCount({ lambs }: { lambs: LambToken[] }) {
  const home = lambs.filter((lamb) => lamb.home).length;
  return (
    <div className="lambs" role="img" aria-label={`${home} of ${lambs.length} lambs home`}>
      {lambs.map((lamb, i) => (
        // Keyed by whether it is home, so a lamb coming in pops into place.
        <span key={`${i}-${lamb.home}`} className="lambs__one" data-bell={lamb.bell} data-home={lamb.home ? "" : undefined}>
          <LambGlyph />
        </span>
      ))}
    </div>
  );
}

/**
 * What to do in a driving game, while it is to be done: the friend's face,
 * what they asked in words, the sum to work out written big, and the arrow
 * that shows the way: on Humphrey's card, once a house has been hard to
 * find, on Digby's while the way to the sand pile or the truck is lit, and
 * on Hazel's while the way to a ditch is shown.
 */
function TaskCardView({ task, picture }: { task: TaskCard; picture?: CardPicture }) {
  return (
    <div className="task">
      <SayAgain />
      <Face who={task.who} className="task__face" />
      {picture && <CardPictureView picture={picture} />}
      <p className="task__what">
        {task.words && <span className="task__words">{task.words}</span>}
        {task.sum && <span className="task__sum">{sumLine(task.sum)}</span>}
      </p>
      {task.way && <WayArrow />}
    </div>
  );
}

/** How quickly the arrow on a card swings round to a new way: a gentle turn, never a jump. */
const WAY_SWING = 6;

/**
 * The arrow on a card, pointing along the way to go as the camera sees it,
 * to the parcel's house, to the digger's sand pile or truck, or to the next
 * ditch: up for straight on, round to the side to turn to, down for behind. The way turns
 * as the kart goes, so the arrow is turned every frame straight on the page,
 * from the game and the camera, rather than drawn again.
 */
function WayArrow() {
  const badge = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    let way: number | null = null;
    let last = performance.now();
    const turn = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const game = useGameStore.getState().activity?.game;
      const guide = game ? wayGuide(game) : null;
      if (guide && runtime.shot && badge.current) {
        way = way === null ? guide.yaw : dampAngle(way, guide.yaw, WAY_SWING, dt);
        badge.current.style.setProperty("--turn", `${wayTurn(way, shotHeading(runtime.shot)).toFixed(4)}rad`);
      }
      frame = requestAnimationFrame(turn);
    };
    turn(last);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span ref={badge} className="task__way" aria-hidden="true">
      <Icon name="next" />
    </span>
  );
}

/**
 * Arlo's answers on three big buttons, in the order he gives them: one set
 * aside in grey once tried, the right one lit when a child needs the help,
 * and the right one kept pressed, in green, while he rests after it.
 */
function AnswerButtons({ answers }: { answers: AnswerButton[] }) {
  const answerActivity = useGameStore((state) => state.answerActivity);
  return (
    <div className="answers" role="group" aria-label="Answers">
      {answers.map((answer) => (
        <Button
          key={answer.number}
          size="xl"
          className="answers__pick"
          disabled={!answer.ready}
          data-look={answer.look}
          data-hint={answer.look === "glow" ? "" : undefined}
          data-pressed={answer.picked ? "" : undefined}
          onClick={() => answerActivity(answer.number)}
        >
          {answer.number}
        </Button>
      ))}
    </div>
  );
}

/** The race as it stands: the lap Milo is on, and his place, as on a podium. Never how long he has taken. */
function RaceStrip({ race }: { race: RaceCard }) {
  const place = placeWord(race.place);
  return (
    <p className="race">
      <span className="race__lap">
        <Icon name="flag" />
        {lapLine(race)}
      </span>
      <span className="race__place" data-place={race.place}>
        {place}
        <span className="race__of"> of {race.karts}</span>
      </span>
    </p>
  );
}

/** How much of the round is done: a tick for each sum, pad, parcel, bay or question, out of the number that finishes it. */
function TallyStrip({ tally }: { tally: RoundCount }) {
  return (
    <div className="tally" role="img" aria-label={`${tally.done} of ${tally.need} done`}>
      {Array.from({ length: tally.need }, (_, i) => {
        const done = i < tally.done;
        // Keyed by whether it is done, so a tick coming in pops into place.
        return (
          <span key={`${i}-${done}`} className="tally__one" data-done={done ? "" : undefined}>
            {done && <Icon name="check" />}
          </span>
        );
      })}
    </div>
  );
}

/** A friend's call while it is wanted: their face, the words, and the way to go when an arrow helps. */
function CallCardView({ card }: { card: CallCard }) {
  return (
    <div className="call">
      <SayAgain />
      <Face who={card.who} className="call__face" />
      <span className="call__word">{card.word}</span>
      {card.arrow && (
        <span className="call__arrow" data-way={card.arrow} aria-hidden="true">
          <Icon name="next" />
        </span>
      )}
    </div>
  );
}

/** How each choice after a round looks. */
const CHOICE_LOOK: Record<RoundAction, { tone: ButtonTone; icon: IconName | null }> = {
  next: { tone: "leaf", icon: "next" },
  again: { tone: "sun", icon: "restart" },
  stop: { tone: "cloud", icon: null },
  back: { tone: "leaf", icon: "next" },
};

/**
 * Words and buttons over one of Breezy Peaks' or Turbo Canyon's games while
 * it is played out in the world: which game it is and how far along, the
 * friend's call with an arrow when it helps, or what they asked for and how
 * much of it is done, the race's laps and places, the buttons to steer, drive,
 * pick a letter or answer with, and what to do once a round is over. Nothing
 * here counts down, and every round can be played again.
 */
export function ActivityOverlay() {
  const view = useActivityView();
  const said = useSaid();
  const touch = useTouchMode();
  const nextActivity = useGameStore((state) => state.nextActivity);
  const leaveActivity = useGameStore((state) => state.leaveActivity);

  if (!view) return null;
  const info = MINIGAMES[view.id];
  // Nothing to steer once a round is over, while Skye flies Milo home, or while Arlo waits for an answer.
  const pad = padNow(view);
  const steering = pad === "steer-x" || pad === "steer-y" || pad === "drive" || pad === "aim" || pad === "dig" || pad === "train" || pad === "wings" || pad === "hover" || pad === "pony" || pad === "plane" || pad === "low" ? pad : null;
  // A machine of Builder's Town, worked from a fixed view: with its levers or, at the pipes, by tapping the pipes themselves.
  const machine = pad === "crane" || pad === "scale" || pad === "ramp" || pad === "pipes" ? pad : null;
  const scoop = view.levers?.find((lever) => lever.press === "scoop");
  const roundDone = view.status === "round-complete" || view.status === "finished";
  const hints = view.pad?.hints ?? view.quay?.hints ?? view.city?.hints ?? view.castle?.hints ?? view.fair?.hints ?? keyHints(view.id);
  const rounds = Array.from({ length: view.rounds }, (_, i) => i + 1);
  const low = talkByButtons(view.id);
  const talk = (
    <div className="activity__talk">
      <div className="activity__call" aria-live="polite">
        {view.card && <CallCardView card={view.card} />}
        {view.task && <TaskCardView task={view.task} picture={view.picture} />}
        {view.low?.post && <PostCardView card={view.low.post} />}
        {view.low?.photo && <PhotoCardView card={view.low.photo} />}
        {view.castle?.card && <CastleCardView card={view.castle.card} arrow={view.castle.card.way && <WayArrow />} />}
      </div>
      <p className="said" aria-live="polite">
        {said && (
          // The key replays the pop for every new line, even when the words repeat.
          <span
            key={said.serial}
            data-tone={said.tone}
            data-fade={FADING.has(said.tone) ? "" : undefined}
            data-same={said.of && onTheCard(said.of.event) ? "" : undefined}
            data-long={said.line.length > LONG_LINE ? "" : undefined}
          >
            <Sentences line={said.line} />
          </span>
        )}
      </p>
    </div>
  );

  return (
    <div
      className="activity"
      data-game={view.id}
      // The digger's pad, the hover racer's, the plane's and Domino's reins take the room a kart's takes.
      data-steering={steering === "dig" || steering === "hover" || steering === "pony" || steering === "plane" ? "drive" : (steering ?? undefined)}
      data-machine={machine ?? undefined}
      // At a bench of Cogwheel City, and at Kart Skittles, the friend's card and words stand beside the game, after a round too.
      data-bench={wordsAtTheSide(view) ? "" : undefined}
      // In these all the words are in a column at the left of the game, where the screen is wide enough for one.
      data-beside={standsBeside(view.id) ? "" : undefined}
    >
      <header className="plate">
        <div className="plate__title">
          <PuzzleSticker id={view.id} />
          <h2>{info.title}</h2>
          <ol className="plate__rounds" aria-label={`Round ${view.round} of ${view.rounds}`}>
            {rounds.map((round) => (
              <li
                key={round}
                data-state={round < view.round || (round === view.round && roundDone) ? "done" : round === view.round ? "now" : "todo"}
              >
                {round}
              </li>
            ))}
          </ol>
        </div>
        <p className="plate__how">{info.instruction}</p>
        {view.strip && <AbcStrip strip={view.strip} />}
        {view.lambs && <LambCount lambs={view.lambs} />}
        {view.race && <RaceStrip race={view.race} />}
        {view.tally && <TallyStrip tally={view.tally} />}
        {view.low?.album && <PhotoAlbumView album={view.low.album} />}
      </header>

      {!low && talk}

      <div className="activity__foot">
        {low && talk}
        {view.choices.length > 0 ? (
          <div className="choices">
            {view.choices.map((choice, i) => {
              const look = CHOICE_LOOK[choice.action];
              return (
                <Button
                  key={choice.action}
                  tone={look.tone}
                  size="lg"
                  className="choices__pick"
                  onClick={choice.action === "stop" ? leaveActivity : nextActivity}
                >
                  {choice.label}
                  {look.icon && <Icon name={look.icon} />}
                  {/* E and Enter make the first choice. */}
                  {!touch && i === 0 && <Key>E</Key>}
                </Button>
              );
            })}
          </div>
        ) : view.answers ? (
          <AnswerButtons answers={view.answers} />
        ) : view.planks ? (
          <PlankButtons planks={view.planks} />
        ) : pad === "holds" && view.holds ? (
          <HoldButtons holds={view.holds} row={view.holdRow} />
        ) : pad === "press" && view.presses ? (
          <PressButtons pad={view.presses} />
        ) : view.quay ? (
          <QuayButtons pad={view.quay} />
        ) : pad === "garden" && view.pad ? (
          <GardenButtons pad={view.pad} />
        ) : pad === "city" && view.city ? (
          <CityButtons pad={view.city} />
        ) : pad === "castle" && view.castle ? (
          <CastleButtons pad={view.castle.pad} />
        ) : pad === "fair" && view.fair ? (
          <FairButtons pad={view.fair} />
        ) : null}
        {!touch && pad && hints.length > 0 && <KeyCard className={pad === "garden" || pad === "wings" || pad === "castle" ? "hints--action hints--garden" : "hints--action"} hints={hints} />}
      </div>

      {view.chart && <SeaChart chart={view.chart} />}
      {(steering === "steer-x" || steering === "steer-y") && <SteerPad kind={steering} card={view.card} />}
      {(steering === "drive" || steering === "aim") && <DrivePad kind={steering} glow={view.pedal} />}
      {steering === "dig" && <DrivePad kind="dig">{scoop && <Lever lever={scoop} look="scoop" className="drives__scoop" />}</DrivePad>}
      {machine && machine !== "pipes" && view.levers && <LeverPad kind={machine} levers={view.levers} />}
      {steering === "train" && <TrainPad glow={view.lever} />}
      {steering === "wings" && touch && <WingsPad />}
      {steering === "hover" && <HoverPad glow={view.hover} kept={view.kept} />}
      {steering === "pony" && <PonyPad lit={view.castle?.rein} />}
      {steering === "plane" && <PlanePad aloft glow={view.plane} />}
      {steering === "low" && <LowPad button={view.low?.button ?? null} />}
    </div>
  );
}
