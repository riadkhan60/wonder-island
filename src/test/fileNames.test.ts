import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** A folder and every folder inside it. */
function folders(dir: string): string[] {
  const inside = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  return [dir, ...inside.flatMap((entry) => folders(join(dir, entry.name)))];
}

/** The name a file is imported by: "SkyPlaces.tsx" and "skyPlaces.ts" are both "./skyPlaces" give or take capitals. */
const importName = (file: string) => file.replace(/\.[^.]+$/, "");

describe("file names", () => {
  it("never puts two files in one folder whose import names differ only in capitals", () => {
    // Disks on macOS and Windows ignore capitals, and so does esbuild when it looks a file up for
    // the plain-files build: there "./skyPlaces" could open SkyPlaces.tsx instead of skyPlaces.ts.
    const clashes: string[] = [];
    for (const dir of ["src", "scripts"].flatMap((top) => folders(join(process.cwd(), top)))) {
      const seen = new Map<string, string>();
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const name = importName(entry.name);
        const other = seen.get(name.toLowerCase());
        if (other === undefined) seen.set(name.toLowerCase(), name);
        else if (other !== name) clashes.push(`${dir.slice(process.cwd().length + 1)}: ${other} and ${name}`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
