/**
 * Optional spoken instructions, using the browser's built-in speech
 * synthesis. Helps children who cannot read yet.
 *
 * Privacy: only voices that run on the device itself are used. Some browsers
 * also offer "network" voices that send the text to a server; those are
 * skipped, so nothing ever leaves the device.
 */

function scoreVoice(voice: SpeechSynthesisVoice): number {
  if (!voice.localService) return -1;
  const lang = voice.lang.toLowerCase().replace("_", "-");
  if (!lang.startsWith("en")) return -1;
  let score = 1;
  if (lang === "en-us") score += 3;
  else if (lang === "en-gb") score += 2;
  const name = voice.name.toLowerCase();
  // Warm, clear voices that ship with the common platforms.
  for (const friendly of ["samantha", "aria", "jenny", "zira", "karen", "female", "libby", "sonia"]) {
    if (name.includes(friendly)) score += 2;
  }
  if (voice.default) score += 1;
  return score;
}

/**
 * Removes emoji and symbols that a speech engine would read out awkwardly.
 * A small letter standing by itself ("small a") is handed over as a capital,
 * which an engine says by its name; written small, "a" is read as a word.
 */
export function speakableText(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s*\/\s*/g, " of ")
    .replace(/\bsmall ([a-z])(?![\w'])/g, (_, letter: string) => `small ${letter.toUpperCase()}`)
    .replace(/\s+/g, " ")
    .trim();
}

class Voice {
  private enabled = true;
  private chosen: SpeechSynthesisVoice | null = null;
  private listening = false;

  private get synth(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  }

  /** True when this device can speak with an on-device voice. */
  get available(): boolean {
    this.pickVoice();
    return this.chosen !== null;
  }

  /** True while lines are really read aloud: the voice is on, and this device has one. */
  get aloud(): boolean {
    return this.enabled && this.available;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  /** Voices load asynchronously in most browsers; keep the choice up to date. */
  init(): void {
    const synth = this.synth;
    if (!synth || this.listening) return;
    this.listening = true;
    this.pickVoice();
    synth.addEventListener?.("voiceschanged", () => {
      this.chosen = null;
      this.pickVoice();
    });
  }

  speak(text: string): void {
    const synth = this.synth;
    if (!synth || !this.enabled) return;
    this.pickVoice();
    if (!this.chosen) return;
    const line = speakableText(text);
    if (!line) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = this.chosen;
    utterance.lang = this.chosen.lang;
    utterance.rate = 0.92;
    utterance.pitch = 1.15;
    utterance.volume = 1;
    synth.speak(utterance);
  }

  stop(): void {
    this.synth?.cancel();
  }

  private pickVoice(): void {
    const synth = this.synth;
    if (!synth || this.chosen) return;
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = 0;
    for (const voice of synth.getVoices()) {
      const score = scoreVoice(voice);
      if (score > bestScore) {
        best = voice;
        bestScore = score;
      }
    }
    this.chosen = best;
  }
}

export const voice = new Voice();
