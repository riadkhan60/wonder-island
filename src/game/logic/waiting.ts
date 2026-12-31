/** How many quiet seconds, in which a child does nothing, before the task is said again, and before help is shown. The same for every game that waits like this. */
export const WAIT = { again: 12, help: 25 } as const;

/** Who stands and waits for a word is called to again this soon, once. */
export const CALL_SOON = 3.5;

/** How long until it is said again, once it has been said so many times: in the rhythm above, so that nobody hears the same words without end. */
export const againAfter = (times: number): number => (times < 2 ? WAIT.again : WAIT.help);
