/**
 * Builds the game as one folder of plain files: a page, one script, one style
 * sheet and the font. The sounds travel inside the script. Nothing in the
 * folder needs Next.js or a server that runs code, and every address is
 * relative, so it works in any sub-folder of any web host, inside another
 * page, and opened straight from a disk.
 *
 *   pnpm build:standalone        writes ./dist
 */
import { execFileSync } from "node:child_process";
import { cp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build, type Metafile, type Plugin } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import { LoadingScreen } from "../src/components/LoadingScreen";
import { toDataAddress } from "../src/game/audio/soundFiles";
import { ABOUT } from "../src/game/config/about";
import { ownNotice } from "./notices";

const root = path.resolve(__dirname, "..");
const out = path.join(root, "dist");

/** The browsers Next.js builds for by default, so both builds reach the same devices. */
const BROWSERS = ["chrome111", "edge111", "firefox111", "safari16.4"];

/** Tailwind turns src/app/globals.css into plain CSS, exactly as it does for the Next.js build. */
function compileStyles(): string {
  const windows = process.platform === "win32";
  const tailwind = path.join(root, "node_modules", ".bin", windows ? "tailwindcss.cmd" : "tailwindcss");
  return execFileSync(tailwind, ["--input", path.join("src", "app", "globals.css")], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: windows,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

const soundFolder = path.join(root, "public", "audio");

/**
 * The module "embedded-sounds" that src/standalone.tsx imports: every sound as data, by name.
 * A page opened straight from a disk, or shown in a frame without an origin, may not read files,
 * not even its own. Sounds it already holds play everywhere.
 */
const embeddedSounds: Plugin = {
  name: "embedded-sounds",
  setup(bundle) {
    bundle.onResolve({ filter: /^embedded-sounds$/ }, (args) => ({ path: args.path, namespace: "embedded-sounds" }));
    bundle.onLoad({ filter: /.*/, namespace: "embedded-sounds" }, async () => {
      const sounds: Record<string, string> = {};
      for (const file of (await readdir(soundFolder)).sort()) {
        if (!file.endsWith(".mp3")) continue;
        sounds[path.basename(file, ".mp3")] = toDataAddress(await readFile(path.join(soundFolder, file)));
      }
      return { contents: `export default ${JSON.stringify(sounds)};`, loader: "js" };
    });
  },
};

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** The page. It shows the loading screen as plain HTML until game.js has swapped the game in. */
function page(): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
    <title>${escapeHtml(ABOUT.title)}</title>
    <meta name="claude:search" content="${escapeHtml(ABOUT.search)}">
    <meta name="description" content="${escapeHtml(ABOUT.description)}">
    <meta name="application-name" content="${escapeHtml(ABOUT.name)}">
    <meta name="theme-color" content="${ABOUT.themeColor}">
    <meta name="format-detection" content="telephone=no">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="${escapeHtml(ABOUT.name)}">
    <link rel="icon" href="icon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-icon.png">
    <link rel="stylesheet" href="game.css">
    <script src="game.js" defer></script>
  </head>
  <body>
    <main>
      <h1 class="sr-only">${escapeHtml(ABOUT.heading)}</h1>
      <div id="game">${renderToStaticMarkup(<LoadingScreen />)}</div>
    </main>
  </body>
</html>
`;
}

interface Manifest {
  name?: string;
  version?: string;
  license?: string;
  homepage?: string;
  repository?: string | { url?: string };
}

async function readManifest(dir: string): Promise<Manifest | null> {
  try {
    return JSON.parse(await readFile(path.join(dir, "package.json"), "utf8")) as Manifest;
  } catch {
    return null;
  }
}

/** The source files that really ended up in a build, from esbuild's own record. Code it shook out is left off. */
function filesInside(metafile: Metafile): string[] {
  return Object.values(metafile.outputs).flatMap((output) =>
    Object.entries(output.inputs)
      .filter(([, input]) => input.bytesInOutput > 0)
      .map(([file]) => file),
  );
}

/**
 * The open-source packages inside the build, each with its licence, and any file inside one of
 * them that comes from another project with that project's own notice. Their licences ask for
 * exactly this: that the notice travels with every copy.
 */
async function licenceNotices(inputs: string[]): Promise<string> {
  const notices = new Map<string, string>();
  // Each package's own licence texts, to tell a file's own notice from its package's.
  const licences = new Map<string, string>();
  for (const input of inputs) {
    if (!input.includes("node_modules")) continue;
    const filePath = path.resolve(root, input);
    // Walk up from the file to the package it belongs to: the nearest folder whose manifest has a name and version.
    let dir = path.dirname(filePath);
    let manifest = await readManifest(dir);
    while (!(manifest?.name && manifest.version) && path.dirname(dir) !== dir) {
      dir = path.dirname(dir);
      manifest = await readManifest(dir);
    }
    if (!manifest?.name || !manifest.version) continue;
    const name = `${manifest.name} ${manifest.version}`;

    if (!licences.has(name)) {
      const repository = typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url;
      const where = (repository ?? manifest.homepage ?? `https://www.npmjs.com/package/${manifest.name}`)
        .replace(/^git\+/, "")
        .replace(/^git:/, "https:")
        .replace(/\.git$/, "")
        // "owner/project" is npm's short way of naming a GitHub repository.
        .replace(/^(?:github:)?([\w.-]+\/[\w.-]+)$/, "https://github.com/$1");
      const texts: string[] = [];
      for (const file of (await readdir(dir)).sort()) {
        if (/^(licen[sc]e|notice|copying)/i.test(file)) texts.push((await readFile(path.join(dir, file), "utf8")).trim());
      }
      licences.set(name, texts.join("\n\n"));
      const licence = manifest.license ?? "not named in the package";
      const body = texts.length
        ? texts.join("\n\n")
        : `The package does not carry its licence text. Licence: ${licence}. See ${where}` +
          (manifest.license ? ` and https://spdx.org/licenses/${manifest.license}.html` : "");
      notices.set(name, `${"=".repeat(78)}\n${name}\nLicence: ${licence}\n${where}\n${"-".repeat(78)}\n${body}\n`);
    }

    // A file that comes from another project, such as three's copy of the meshoptimizer simplifier.
    const own = ownNotice(await readFile(filePath, "utf8"), licences.get(name) ?? "");
    if (own) {
      const from = `${name}, ${path.relative(dir, filePath).split(path.sep).join("/")}`;
      notices.set(from, `${"=".repeat(78)}\n${from}\nThis file comes with a notice of its own:\n${"-".repeat(78)}\n${own}\n`);
    }
  }
  const sorted = [...notices.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, notice]) => notice);
  return `${ABOUT.name} is built with the open-source software below. Thank you to everyone who made it.\n\n${sorted.join("\n")}`;
}

async function listFiles(dir: string, prefix = ""): Promise<string[]> {
  const names: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) names.push(...(await listFiles(path.join(dir, entry.name), `${name}/`)));
    else names.push(name);
  }
  return names.sort();
}

async function main(): Promise<void> {
  await rm(out, { recursive: true, force: true });

  // Whatever /public holds travels as files, except the sounds, which go inside the script, and
  // the pictures of the manifest, which these pages do not have.
  const left = [soundFolder, path.join(root, "public", "icons")];
  await cp(path.join(root, "public"), out, { recursive: true, filter: (source) => !left.includes(source) });
  for (const icon of ["icon.svg", "apple-icon.png"]) await cp(path.join(root, "src", "app", icon), path.join(out, icon));

  // Styles: the font's own style sheet first, then the game's. The font files land in dist/fonts.
  const styles = await build({
    absWorkingDir: root,
    stdin: {
      contents: `@import "@fontsource-variable/fredoka/index.css";\n${compileStyles()}`,
      resolveDir: root,
      sourcefile: "game.css",
      loader: "css",
    },
    outfile: path.join(out, "game.css"),
    bundle: true,
    minify: true,
    target: BROWSERS,
    loader: { ".woff2": "file" },
    assetNames: "fonts/[name]",
    logLevel: "warning",
    metafile: true,
  });

  // The game: React, Three.js, the physics engine, the sounds and all of src in one classic
  // script, so it also loads where module scripts cannot (a folder opened straight off a disk).
  const script = await build({
    absWorkingDir: root,
    entryPoints: { game: path.join("src", "standalone.tsx") },
    outdir: out,
    bundle: true,
    plugins: [embeddedSounds],
    format: "iife",
    platform: "browser",
    target: BROWSERS,
    jsx: "automatic",
    minify: true,
    // Licence comments would be scattered through the script; licenses.txt below gathers them in full.
    legalComments: "none",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "warning",
    metafile: true,
  });

  const bundled = [...filesInside(script.metafile), ...filesInside(styles.metafile)];
  await writeFile(path.join(out, "licenses.txt"), await licenceNotices(bundled));
  await writeFile(path.join(out, "index.html"), page());

  let total = 0;
  let totalZipped = 0;
  console.log("dist/");
  for (const name of await listFiles(out)) {
    const bytes = await readFile(path.join(out, name));
    const zipped = /\.(html|js|css|svg|txt)$/.test(name) ? gzipSync(bytes).length : bytes.length;
    total += bytes.length;
    totalZipped += zipped;
    console.log(`  ${name.padEnd(46)} ${(bytes.length / 1024).toFixed(1).padStart(8)} kB`);
  }
  console.log(`  ${"all files".padEnd(46)} ${(total / 1024).toFixed(1).padStart(8)} kB, about ${(totalZipped / 1024).toFixed(0)} kB when the host compresses text`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
