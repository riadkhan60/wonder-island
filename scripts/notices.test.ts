import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ownNotice } from "./notices";

const modules = fileURLToPath(new URL("../node_modules/", import.meta.url));
const read = (file: string) => readFile(modules + file, "utf8");

describe("the notice a bundled file carries of its own", () => {
  it("carries meshoptimizer's copyright line and the MIT terms from three's copy of its simplifier", async () => {
    const notice = ownNotice(
      await read("three/examples/jsm/libs/meshopt_simplifier.module.js"),
      await read("three/LICENSE"),
    );
    expect(notice).toContain("This file is part of meshoptimizer library");
    expect(notice).toMatch(/Copyright \(C\) 2016-\d{4}, by Arseny Kapoulkine/);
    expect(notice).toContain("Permission is hereby granted, free of charge");
    expect(notice).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
  });

  it("leaves out a copyright line that the package's own licence already carries", async () => {
    expect(ownNotice(await read("react/cjs/react.production.js"), await read("react/LICENSE"))).toBeNull();
  });

  it("knows the package's own copyright line however it is written", async () => {
    // three.js's built files say "Copyright 2010-2026 Three.js Authors"; its licence says "Copyright © … three.js authors".
    expect(ownNotice(await read("three/build/three.core.js"), await read("three/LICENSE"))).toBeNull();
  });

  it("leaves out a file that opens with no copyright line", async () => {
    expect(ownNotice(await read("three/src/math/Vector3.js"), await read("three/LICENSE"))).toBeNull();
  });

  it("reads only the comments a file opens with", () => {
    expect(ownNotice('import x from "y";\n// Copyright (C) 2020 Someone Else\n', "MIT License")).toBeNull();
  });

  it("does not add the MIT terms to a notice that already holds them", () => {
    const source =
      "/*\n * Copyright (c) 2020 Someone Else\n * MIT License\n *\n" +
      " * Permission is hereby granted, free of charge, to any person\n */\nexport {};\n";
    expect(ownNotice(source, "")?.match(/Permission is hereby granted/g)).toHaveLength(1);
  });
});
