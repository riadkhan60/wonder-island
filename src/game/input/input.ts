/**
 * One shared, mutable input state fed by the keyboard and the touch controls.
 * The game loop reads it every physics step; React never re-renders for it.
 */
import { PLAYER } from "@/game/config/player";

export interface InputState {
  keys: {
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    run: boolean;
    cameraLeft: boolean;
    cameraRight: boolean;
  };
  /** Virtual joystick: x is right, y is forward, each -1..1. */
  stick: { x: number; y: number };
  jumpQueued: boolean;
  /** The jump key or button is down right now. Under the sea, holding it keeps Milo paddling. */
  jumpHeld: boolean;
  /** It has gone down since the games last looked, though it may be up again already. */
  jumpTapped: boolean;
  /** Camera orbit collected from mouse or touch drags, consumed by the camera. */
  cameraDragX: number;
  cameraDragY: number;
  cameraZoom: number;
}

export const input: InputState = {
  keys: { up: false, down: false, left: false, right: false, run: false, cameraLeft: false, cameraRight: false },
  stick: { x: 0, y: 0 },
  jumpQueued: false,
  jumpHeld: false,
  jumpTapped: false,
  cameraDragX: 0,
  cameraDragY: 0,
  cameraZoom: 0,
};

export interface MoveInput {
  x: number;
  y: number;
  /** 0..1 */
  magnitude: number;
}

/** Combined movement from keys and joystick, never longer than 1. */
export function readMove(): MoveInput {
  const { keys, stick } = input;
  let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const keyLength = Math.hypot(kx, ky);
  if (keyLength > 1) {
    kx /= keyLength;
    ky /= keyLength;
  }
  let x = kx + stick.x;
  let y = ky + stick.y;
  let magnitude = Math.hypot(x, y);
  if (magnitude > 1) {
    x /= magnitude;
    y /= magnitude;
    magnitude = 1;
  }
  return { x, y, magnitude };
}

/** Whether somebody is at the pads: any key is down, or the stick is pushed, or he is to hop, or somebody looks round. */
export function handsOn(): boolean {
  const { keys, stick, jumpHeld, cameraDragX, cameraDragY, cameraZoom } = input;
  return Object.values(keys).some(Boolean) || jumpHeld || [stick.x, stick.y, cameraDragX, cameraDragY, cameraZoom].some((moved) => moved !== 0);
}

/** Run with the run key, or by pushing the joystick nearly all the way. */
export function wantsRun(magnitude: number): boolean {
  if (magnitude <= 0) return false;
  if (input.keys.run) return true;
  return Math.hypot(input.stick.x, input.stick.y) >= PLAYER.runThreshold;
}

export function queueJump(): void {
  input.jumpQueued = true;
}

export function consumeJump(): boolean {
  const queued = input.jumpQueued;
  input.jumpQueued = false;
  return queued;
}

/** The jump key or button went down (`true`) or came up. A press is queued separately, with `queueJump`. */
export function holdJump(down: boolean): void {
  input.jumpHeld = down;
  if (down) input.jumpTapped = true;
}

/**
 * The jump key or button as the games look at it, once a picture: down, or
 * pressed and let go again since the picture before. On a slow phone a quick
 * tap is over before anybody looks, and must count all the same.
 */
export function jumpNow(): boolean {
  const down = input.jumpHeld || input.jumpTapped;
  input.jumpTapped = false;
  return down;
}

/** Releases everything. Called whenever a menu or conversation takes over. */
export function resetInput(): void {
  const { keys } = input;
  keys.up = keys.down = keys.left = keys.right = keys.run = keys.cameraLeft = keys.cameraRight = false;
  input.stick.x = 0;
  input.stick.y = 0;
  input.jumpQueued = false;
  input.jumpHeld = false;
  input.jumpTapped = false;
  input.cameraDragX = 0;
  input.cameraDragY = 0;
  input.cameraZoom = 0;
}

/** The keys that are down in truth, whatever has been let go of for the child: they went down in the game and have not come up yet. */
const reallyDown = new Set<string>();

/**
 * The keys that are still down count again: called when a card or a menu has
 * gone. A child who holds Go right through a card drives on, instead of
 * rolling out with a finger on the key. The jump key is left out, for it
 * would be a new hop, or a new scoop, that nobody asked for.
 */
export function takeKeysUpAgain(): void {
  for (const code of reallyDown) input.keys[KEY_BINDINGS[code]] = true;
}

const KEY_BINDINGS: Record<string, keyof InputState["keys"]> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "run",
  ShiftRight: "run",
  KeyZ: "cameraLeft",
  KeyX: "cameraRight",
};

/** What had the keyboard focus when a key was pressed. */
export type KeyFocus = "page" | "button" | "field" | "card";

export interface KeyPress {
  /** The physical key, as in KeyboardEvent.code. */
  code: string;
  /** True while the key is held down and repeating. */
  repeat: boolean;
  /** Ctrl, Alt or Cmd is held: a browser shortcut, not a game key. */
  modified: boolean;
  focus: KeyFocus;
}

/** Keys that mean something only in some places: the numbers from 1 to 4, M for a map, and N for something new. */
export type SpareKey = 1 | 2 | 3 | 4 | "map" | "new";

export type KeyAction =
  | { type: "none" }
  | { type: "hold"; key: keyof InputState["keys"]; preventDefault: boolean }
  | { type: "jump" }
  | { type: "interact" }
  | { type: "pause" }
  | { type: "spare"; key: SpareKey };

const SPARE_KEYS: Readonly<Record<string, SpareKey | undefined>> = {
  ...Object.fromEntries(([1, 2, 3, 4] as const).flatMap((key) => [`Digit${key}`, `Numpad${key}`].map((code) => [code, key]))),
  KeyM: "map",
  KeyN: "new",
};

const NO_ACTION: KeyAction = { type: "none" };

/**
 * Works out where the keyboard focus was. An open card (a dialog) owns the
 * whole keyboard; sliders and switches use keys themselves; a focused button
 * presses itself with Space and Enter.
 */
export function focusOf(target: EventTarget | null): KeyFocus {
  const element = target as Partial<Pick<HTMLElement, "tagName" | "closest" | "isContentEditable">> | null;
  if (!element || typeof element.closest !== "function") return "page";
  if (element.closest("dialog")) return "card";
  const tag = element.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable) return "field";
  if (tag === "BUTTON") return "button";
  return "page";
}

/** What a key press means for the game. */
export function keyAction(press: KeyPress): KeyAction {
  if (press.modified || press.focus === "card" || press.focus === "field") return NO_ACTION;
  const key = KEY_BINDINGS[press.code];
  // Arrow keys would otherwise scroll the page under the game.
  if (key) return { type: "hold", key, preventDefault: press.code.startsWith("Arrow") };
  if (press.repeat) return NO_ACTION;
  const onButton = press.focus === "button";
  switch (press.code) {
    case "Space":
      return onButton ? NO_ACTION : { type: "jump" };
    case "Enter":
      return onButton ? NO_ACTION : { type: "interact" };
    case "KeyE":
      return { type: "interact" };
    case "Escape":
    case "KeyP":
      return { type: "pause" };
    default: {
      const key = SPARE_KEYS[press.code];
      return key === undefined ? NO_ACTION : { type: "spare", key };
    }
  }
}

export interface KeyboardHandlers {
  /** E or Enter: talk / continue. */
  onInteract: () => void;
  /** Escape or P: pause. Returns true when the game did pause. */
  onPause: () => boolean;
  /** One of the keys that mean something only in some places. */
  onSpare: (key: SpareKey) => void;
  /** Asked before all others: a play mat has a use of its own for the walking keys and Space. True if the press was for it. */
  onMat?: (press: KeyPress) => boolean;
}

type KeyboardSource = Pick<EventTarget, "addEventListener" | "removeEventListener">;

/** A browser presses a button anew with every repeat of Enter. Somebody who holds the key down means one press. */
const pressesAgain = ({ code, repeat }: KeyboardEvent): boolean => repeat && (code === "Enter" || code === "NumpadEnter");

/** Wires the keyboard to the input state. Returns a cleanup function. */
export function bindKeyboard(handlers: KeyboardHandlers, source: KeyboardSource = window): () => void {
  const onKeyDown = (raw: Event) => {
    const event = raw as KeyboardEvent;
    if (pressesAgain(event)) event.preventDefault();
    const press: KeyPress = {
      code: event.code,
      repeat: event.repeat,
      modified: event.metaKey || event.ctrlKey || event.altKey,
      focus: focusOf(event.target),
    };
    if (handlers.onMat?.(press)) {
      event.preventDefault();
      return;
    }
    const action = keyAction(press);
    switch (action.type) {
      case "hold":
        input.keys[action.key] = true;
        reallyDown.add(event.code);
        if (action.preventDefault) event.preventDefault();
        break;
      case "jump":
        queueJump();
        holdJump(true);
        event.preventDefault();
        break;
      case "interact":
        handlers.onInteract();
        break;
      case "pause":
        // The same press must not go on to close the pause card it has just opened.
        if (handlers.onPause()) event.preventDefault();
        break;
      case "spare":
        handlers.onSpare(action.key);
        break;
    }
  };

  const onKeyUp = (raw: Event) => {
    const { code } = raw as KeyboardEvent;
    reallyDown.delete(code);
    const binding = KEY_BINDINGS[code];
    if (binding) input.keys[binding] = false;
    if (code === "Space") holdJump(false);
  };

  // Away from the window nobody hears a key come up.
  const onBlur = () => {
    reallyDown.clear();
    resetInput();
  };

  source.addEventListener("keydown", onKeyDown);
  source.addEventListener("keyup", onKeyUp);
  source.addEventListener("blur", onBlur);
  return () => {
    source.removeEventListener("keydown", onKeyDown);
    source.removeEventListener("keyup", onKeyUp);
    source.removeEventListener("blur", onBlur);
    reallyDown.clear();
  };
}
