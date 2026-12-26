/** Reads the open page of the storybook aloud, and knows which piece of it is being read. */
import type { Listener } from "@/game/audio/voice";
import type { Page } from "@/game/storybook/pages";
import { spokenPieces } from "@/game/storybook/spoken";

/** The device's voice, as much of it as the book needs. */
export interface Reader {
  read(pieces: readonly string[], listener?: Listener): void;
  stop(): void;
}

export interface Reading {
  /** The page is being read, or will be in a moment. */
  readonly reading: boolean;
  /** The piece that is being read: its id on the page. */
  readonly piece: string | null;
}

/** How long a page that has just been opened waits to be read: its picture stands up first. */
export const PICTURE_FIRST_MS = 900;

const SILENT: Reading = { reading: false, piece: null };

export class ReadAloud {
  private page: Page | null = null;
  private state: Reading = SILENT;
  /** Whoever has asked to be read to is read the next page as well. */
  private goesOn = false;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly voice: Reader,
    /** Told whose story has been read to its end. */
    private readonly onRead: (who: string) => void,
  ) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  now = (): Reading => this.state;

  /** Another page is open. */
  open(page: Page): void {
    if (page === this.page) return;
    const { goesOn } = this;
    this.hush();
    this.page = page;
    if (!goesOn) return;
    this.goesOn = true;
    this.tell({ reading: true, piece: null });
    this.waiting = setTimeout(() => this.read(page), PICTURE_FIRST_MS);
  }

  /** The button: reads the open page, or stops. */
  press(): void {
    if (this.state.reading) this.hush();
    else if (this.page) this.read(this.page);
  }

  /** No page is seen for a while. Whoever was being read to is read the one they come to next. */
  lookAway(): void {
    const { goesOn } = this;
    this.close();
    this.goesOn = goesOn;
  }

  close(): void {
    this.hush();
    this.page = null;
  }

  private read(page: Page): void {
    const pieces = spokenPieces(page);
    this.voice.read(
      pieces.map(({ text }) => text),
      {
        onPiece: (index) => {
          this.goesOn = true;
          this.tell({ reading: true, piece: pieces[index].id });
        },
        onEnd: (whole) => {
          this.goesOn = whole;
          this.tell(SILENT);
          if (whole) this.onRead(page.who);
        },
      },
    );
  }

  private hush(): void {
    clearTimeout(this.waiting);
    this.voice.stop();
    this.goesOn = false;
    this.tell(SILENT);
  }

  private tell(state: Reading): void {
    if (state.reading === this.state.reading && state.piece === this.state.piece) return;
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}
