/**
 * A file inside a package can come from another project and carry that project's own copyright
 * line, as three.js's copy of the meshoptimizer simplifier does. The package's licence does not
 * name that project, so the file's own notice has to travel with every copy as well.
 */

/** The terms of the MIT licence, which every copy of software under it must carry. */
const MIT_TERMS = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

/** The lines of the comments a file opens with, without their comment marks. */
function openingComment(source: string): string[] {
  const lines: string[] = [];
  let rest = source.replace(/^#![^\n]*\n/, "");
  for (;;) {
    rest = rest.trimStart();
    if (rest.startsWith("//")) {
      const end = rest.indexOf("\n");
      lines.push(rest.slice(2, end === -1 ? undefined : end).trim());
      if (end === -1) break;
      rest = rest.slice(end + 1);
    } else if (rest.startsWith("/*")) {
      const end = rest.indexOf("*/");
      if (end === -1) break;
      for (const line of rest.slice(2, end).split("\n")) lines.push(line.replace(/^\s*\*?!?\s?/, "").trimEnd());
      rest = rest.slice(end + 2);
    } else break;
  }
  return lines;
}

/**
 * The words of a text in small letters, without the marks between them (such as "©"), so a
 * copyright line can be found in a licence however it is written and wrapped.
 */
const words = (text: string): string => ` ${text.toLowerCase().replace(/[^\w.@-]+/g, " ").trim()} `;

/**
 * The opening comment of a source file when it carries a copyright line that its package's own
 * licence does not, with the MIT licence's terms added when the comment names that licence without
 * them; otherwise null.
 */
export function ownNotice(source: string, packageLicence: string): string | null {
  const opening = openingComment(source);
  const known = words(packageLicence);
  const copyrights = opening.filter((line) => /copyright/i.test(line));
  if (copyrights.every((line) => known.includes(words(line)))) return null;
  const notice = opening.join("\n").trim();
  const withoutTerms = /\bMIT\b/.test(notice) && !/permission is hereby granted/i.test(notice);
  return withoutTerms ? `${notice}\n\n${MIT_TERMS}` : notice;
}
