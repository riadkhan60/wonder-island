/**
 * The game can be shown inside another page, in a frame of its own. That page
 * has a say then in what Back means and in where the keyboard is, and browsers
 * refuse a frame that reaches for the keyboard by itself.
 */

/** Whether the game stands inside somebody else's page. */
export const insideAnotherPage = (browser: { parent?: unknown } = globalThis as { parent?: unknown }): boolean => browser.parent !== undefined && browser.parent !== browser;
