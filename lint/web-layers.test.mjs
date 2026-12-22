import assert from "node:assert/strict";
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { browserTestBoundaryRule, webLayerRule } from "./web-layers.mjs";

test("browser tests cannot import PostgreSQL through routes and fixtures", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "browser-lint-"));
  const root = directory.path;

  const fixture = 'import "./phone-fixture.ts";';
  const tests = {
    missingMock: fixture,
    fullMock: `${fixture}
      vi.mock(import("../src/timer-read.ts"), () => ({ readTimer: vi.fn() }));`,
    partialMock: `${fixture}
      vi.mock("@/timer-read.ts", (importOriginal) => importOriginal());`,
    automaticMock: `${fixture}
      vi.mock("@/timer-read.ts");`,
    factoryImport: `${fixture}
      vi.mock("@/timer-read.ts", () => import("./postgres-stub.ts"));`,
    actualImport: `${fixture}
      vi.mock("@/timer-read.ts", () => ({}));
      vi.importActual("@/timer-read.ts");`,
    removedSetupMock:
      'vi.unmock("@/account-read.ts"); import "@/account-read.ts";',
    setupMock: 'import "@/account-read.ts";',
    types: 'import type { Pool } from "pg"; export type { Pool };',
    direct: 'import "drizzle-orm/node-postgres";',
  };
  const sources = {
    "src/page.ts": 'import "@/timer-read.ts";',
    "src/timer-read.ts": 'export { db } from "./db.ts";',
    "src/account-read.ts": 'import "./db.ts";',
    "src/db.ts": 'import pg from "pg"; export const db = pg;',
    "test/phone-fixture.ts": 'import "../src/page.ts";',
    "test/postgres-stub.ts": 'import "@/db.ts";',
    "vitest.browser-setup.ts": 'vi.mock("@/account-read.ts", () => ({}));',
    ...Object.fromEntries(
      Object.entries(tests).map(([name, source]) => [
        `test/${name}.browser.test.tsx`,
        source,
      ]),
    ),
  };
  for (const [path, source] of Object.entries(sources)) {
    const filename = join(root, path);
    mkdirSync(dirname(filename), { recursive: true });
    writeFileSync(filename, source);
  }

  const linter = new Linter({ cwd: root });
  const config = {
    files: ["test/*.tsx"],
    languageOptions: { parser: tseslint.parser },
    plugins: {
      web: { rules: { "browser-tests": browserTestBoundaryRule(root) } },
    },
    rules: { "web/browser-tests": "error" },
  };
  function check(name) {
    return linter.verify(tests[name], config, {
      filename: join(root, `test/${name}.browser.test.tsx`),
    });
  }

  for (const name of ["fullMock", "setupMock", "types"]) {
    assert.deepEqual(check(name), [], name);
  }
  const chains = {
    missingMock:
      "test/phone-fixture.ts -> src/page.ts -> src/timer-read.ts -> src/db.ts -> pg",
    partialMock: "src/timer-read.ts -> src/db.ts -> pg",
    automaticMock: "src/timer-read.ts -> src/db.ts -> pg",
    factoryImport: "test/postgres-stub.ts -> src/db.ts -> pg",
    actualImport: "src/timer-read.ts -> src/db.ts -> pg",
    removedSetupMock: "src/account-read.ts -> src/db.ts -> pg",
    direct: "drizzle-orm/node-postgres",
  };
  for (const [name, chain] of Object.entries(chains)) {
    const messages = check(name);
    assert.equal(messages.length, 1, name);
    const [diagnostic] = messages;
    assert.equal(diagnostic.ruleId, "web/browser-tests", name);
    assert.ok(diagnostic.message.endsWith(chain), diagnostic.message);
  }
});

test("source modules live in a known layer or are Next.js root entries", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "layer-lint-"));
  const root = directory.path;
  const sources = {
    "proxy.ts": "export const config = {};",
    "instrumentation-client.ts": "export {};",
    "db/client.ts": "export const db = 1;",
    "server/reads/thing.ts": "export const thing = 1;",
    "components/features/page.tsx": '"use client";\nimport "../../proxy.ts";',
  };
  for (const [path, source] of Object.entries(sources)) {
    const filename = join(root, path);
    mkdirSync(dirname(filename), { recursive: true });
    writeFileSync(filename, source);
  }

  const linter = new Linter({ cwd: root });
  const config = {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: tseslint.parser },
    plugins: { web: { rules: { layers: webLayerRule(root) } } },
    rules: { "web/layers": "error" },
  };
  function check(path) {
    return linter
      .verify(sources[path], config, { filename: join(root, path) })
      .map((message) => message.message);
  }

  for (const path of [
    "proxy.ts",
    "instrumentation-client.ts",
    "server/reads/thing.ts",
  ]) {
    assert.deepEqual(check(path), [], path);
  }
  assert.deepEqual(check("db/client.ts"), [
    "Move this module into app/, actions/, components/, copy/, data/, domain/, hooks/, server/, or shared/.",
  ]);
  assert.deepEqual(check("components/features/page.tsx"), [
    "Client code must reach server-only operations through a Server Action.",
  ]);
});

test("reusable components can use only hooks that don't reach a feature", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "hook-lint-"));
  const root = directory.path;
  const sources = {
    "components/features/page.ts": "export const page = 1;",
    "components/features/view.tsx": "export function View() {}",
    "hooks/use-plain.ts": "export function usePlain() {}",
    "hooks/use-page.ts":
      'import { page } from "../components/features/page.ts";\nexport function usePage() { return page; }',
    "hooks/use-nested.ts": 'export { usePage } from "./use-page.ts";',
    "hooks/use-view.ts":
      'import { View } from "../components/features/view.tsx";',
    "hooks/use-view-type.ts":
      'import type { View } from "../components/features/view.tsx";',
    "components/ui/plain.ts": 'import "../../hooks/use-plain.ts";',
    "components/ui/direct.ts": 'import "../features/page.ts";',
    "components/ui/page.ts": 'import "../../hooks/use-page.ts";',
    "components/ui/nested.ts": 'import "../../hooks/use-nested.ts";',
  };
  for (const [path, source] of Object.entries(sources)) {
    const filename = join(root, path);
    mkdirSync(dirname(filename), { recursive: true });
    writeFileSync(filename, source);
  }

  const linter = new Linter({ cwd: root });
  const config = {
    files: ["**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    plugins: { web: { rules: { layers: webLayerRule(root) } } },
    rules: { "web/layers": "error" },
  };
  function check(path) {
    return linter
      .verify(sources[path], config, { filename: join(root, path) })
      .map((message) => message.message);
  }

  for (const path of [
    "hooks/use-page.ts",
    "hooks/use-view-type.ts",
    "components/ui/plain.ts",
  ]) {
    assert.deepEqual(check(path), [], path);
  }
  for (const path of [
    "components/ui/direct.ts",
    "components/ui/page.ts",
    "components/ui/nested.ts",
  ]) {
    assert.deepEqual(
      check(path),
      [
        "Reusable components cannot import from components/features/, directly or through a hook.",
      ],
      path,
    );
  }
  assert.deepEqual(check("hooks/use-view.ts"), [
    "Hooks can import types and plain helpers from components/, not components.",
  ]);
});
