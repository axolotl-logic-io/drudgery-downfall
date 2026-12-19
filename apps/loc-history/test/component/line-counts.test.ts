import { describe, expect, test } from "vitest";
import { countFile, mayCount } from "../../src/line-counts.ts";

// File sizes in bytes: a typical source file and one over the 1 MiB limit.
const SOURCE_BYTES = 2000;
const GENERATED_BYTES = 2_000_000;

const TYPESCRIPT = `#!/usr/bin/env node
import { a } from "./a.ts";
import {
  b,
  c,
} from "./b.ts";
import "./side-effect.ts";
const fs = require("node:fs");

// A line comment.
/* A block comment
   that spans lines. */
/** One line of docs. */
const value = a + b; // A trailing comment keeps this a code line.
/* inline */ const other = c;
const later = await import("./later.ts");

export {
  value,
  other,
};
export {
  d,
  e,
} from "./d.ts";
export * from "./f.ts";
`;

describe("countFile", () => {
  test("sorts TypeScript lines into code, imports, comments and blanks", () => {
    expect(countFile("src/example.ts", TYPESCRIPT)).toStrictEqual({
      language: "TypeScript",
      counts: { code: 7, import: 12, comment: 5, blank: 2 },
    });
  });

  test("names a script with no extension by its interpreter", () => {
    const script = "#!/bin/sh\n# Start the kiosk.\n. /etc/profile\n\nexec x\n";

    expect(countFile("rootfs/usr/local/bin/start", script)).toStrictEqual({
      language: "Shell",
      counts: { code: 1, import: 1, comment: 2, blank: 1 },
    });
  });

  test("counts each language's own comment and import syntax", () => {
    expect([
      countFile("a.css", '@import "tailwindcss";\n/* Theme */\n.a { }\n'),
      countFile("a.sql", "-- Up\nCREATE TABLE a ();\n"),
      countFile("a.py", "from x import (\n  y,\n)\nimport z\n# Run\nrun()\n"),
      countFile("a.html", "<!--\n note\n-->\n<p>Hi</p>\n"),
    ]).toStrictEqual([
      { language: "CSS", counts: { code: 1, import: 1, comment: 1, blank: 0 } },
      { language: "SQL", counts: { code: 1, import: 0, comment: 1, blank: 0 } },
      {
        language: "Python",
        counts: { code: 1, import: 4, comment: 1, blank: 0 },
      },
      {
        language: "HTML",
        counts: { code: 1, import: 0, comment: 3, blank: 0 },
      },
    ]);
  });

  test("leaves out prose, binary, generated and unknown files", () => {
    expect([
      countFile("README.md", "# Title\n\nText.\n"),
      countFile("logo.png", "PNG\u0000data"),
      countFile("package-lock.json", "{}\n"),
      countFile("apps/web/drizzle/meta/0001_snapshot.json", "{}\n"),
      countFile("LICENSE", "MIT License\n"),
      countFile("font.woff2", "data"),
    ]).toStrictEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe("mayCount", () => {
  test("skips files too large to be hand-written source", () => {
    expect([
      mayCount("src/a.ts", SOURCE_BYTES),
      mayCount("src/huge.ts", GENERATED_BYTES),
      mayCount("notes.md", 10),
    ]).toStrictEqual([true, false, false]);
  });
});
