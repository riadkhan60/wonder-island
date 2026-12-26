/** Sets a line as in a printed book: quotation marks that open and close, and three dots that are one sign. */
export const typeset = (line: string): string =>
  line
    .replace(/\.\.\./g, "\u2026")
    .replace(/(^|[\s(])"/g, "$1\u201C")
    .replace(/"/g, "\u201D")
    .replace(/'/g, "\u2019");
