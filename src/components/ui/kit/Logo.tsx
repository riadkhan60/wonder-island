import type { CSSProperties } from "react";

/** The colours of the rainbow bridge, one per letter of the name. */
const LETTER_TONES = ["#ff6b6b", "#ffa23f", "#ffd43b", "#5fd068", "#4dabf7", "#9d7bff", "#f783ac"] as const;

const LOGO = (() => {
  let index = 0;
  return ["Wonder", "Island"].map((word) => [...word].map((char) => ({ char, index: index++ })));
})();

/** The name of the game in its sticker letters. */
export function Logo() {
  return (
    <p className="logo">
      <span className="sr-only">Wonder Island</span>
      {LOGO.map((word, row) => (
        <span key={row} className="logo__word" aria-hidden="true">
          {word.map(({ char, index }) => (
            <span
              key={index}
              className="logo__letter"
              data-char={char}
              style={{ "--i": index, "--tone": LETTER_TONES[index % LETTER_TONES.length] } as CSSProperties}
            >
              {char}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
