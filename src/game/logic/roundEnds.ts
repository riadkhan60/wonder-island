/**
 * What is said as a round is over. A child hears one of these some two hundred
 * times on the way round the islands, so they take turns, and none of them
 * says that the whole game is finished: "the game" is Wonder Island, and there
 * is always more of that.
 */
export const ROUND_ENDS = [
  "Great job! Ready for the next one?",
  "All done! Shall we do another?",
  "Look at that, you did it! Here comes another one.",
  "That went so well! Shall we go on?",
  "You did all of it! On to the next round.",
  "What a good round! Ready for more?",
  "Every bit of it done! Let's do one more.",
] as const;

/** The same for the last round of a game. */
export const GAME_ENDS = ["You did it! You finished every round!", "Hooray! Every round is done!", "That was the last round, and you did them all!"] as const;

/** The line for the end of a round when `before` rounds, or last rounds, have ended already. */
export function endLine(finished: boolean, before: number): string {
  const lines = finished ? GAME_ENDS : ROUND_ENDS;
  return lines[before % lines.length];
}
