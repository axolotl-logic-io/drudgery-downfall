import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
  type LintSample,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";

const GRIT_MESSAGE = "Use checkLintSamples";
const SUBPROCESS_MESSAGE = "The subprocess kit sets the deadline";
const SCRATCH_MESSAGE = "from tests/shared/scratch-directory.mts";
const ALIAS_MESSAGE = "Import another folder by its alias";
const SCOPE_MESSAGE =
  "Create mutable fakes inside a test or its per-test helper";
const BRANCH_MESSAGE =
  "Split this into separate tests, pass cases as test data, or use a named and tested helper.";

const BRANCHING = [
  'import { test as scenario } from "#tests/runners/playwright/shared/fixtures.ts";\nscenario("alias", () => { if (ready) prepare(); });',
  'scenario("step alias", async () => { await scenario.step("prepare", () => { if (ready) prepare(); }); });',
  'test("conditional call", () => { const result = ready && prepare(); check(result); });',
  'test("if", () => { if (enabled) run(); });',
  'it("switch", function () { switch (mode) { case "off": turnOff(); break; } });',
  `test.each(["on"])("case", (value) =>
    value ? enable() : disable()
  );`,
  'test.for(["on"])("and", (value) => { value && enable(); });',
  'test.skipIf(offline)("or", () => ready || prepare());',
  'test("step", async () => { await test.step("coalesce", async () => { const value = cached ?? (await load()); check(value); }); });',
  `test.each\`
    value
    \${true}
  \`("tagged case", ({ value }) => {
    if (value) enable();
  });`,
];

const BRANCH_FREE = `
function enabledName(enabled: boolean) {
  if (enabled) {
    return "on";
  }
  return "off";
}
test.each([{ enabled: false, name: "off" }])("label", ({ enabled, name }) => {
  expect(enabledName(enabled)).toBe(name);
});
test("values", () => {
  const label = name ?? "default";
  const selected = allowed && visible;
  const fallback = label || "unnamed";
  expect([selected, fallback]).toEqual([true, "default"]);
});
test("callback scopes", () => {
  function helper() {
    if (ready) return state;
    return undefined;
  }
  const lookup = () => {
    if (ready) return entry;
    return undefined;
  };
  register(helper, lookup);
});
test.beforeEach(() => {
  if (ready) reset();
});
`;

const cases: readonly LintCase[] = [
  {
    name: "imports of another folder use an alias",
    rules: ["no-parent-imports"],
    samples: {
      "src/rules/samples.ts": [
        ['import { due } from "../due.ts";', ALIAS_MESSAGE],
        ['import type { Due } from "../../due.ts";', ALIAS_MESSAGE],
        ['import "../due.ts";', ALIAS_MESSAGE],
        ['export { due } from "./../due.ts";', ALIAS_MESSAGE],
        ['export * from "..";', ALIAS_MESSAGE],
        ['const late = await import("../late.ts");', ALIAS_MESSAGE],
        ['type Late = import("../late.ts").Late;', ALIAS_MESSAGE],
        ['vi.mock("../clock.ts", () => ({}));', ALIAS_MESSAGE],
        ['vi.mock(import("../clock.ts"));', ALIAS_MESSAGE],
        ['const file = import.meta.resolve("../clock.ts");', ALIAS_MESSAGE],
        ['import { near } from "./near.ts";'],
        ['import { below } from "./below/near.ts";'],
        ['import { rule } from "@/rules/rule.ts";'],
        ['import { ROOT } from "#scripts/repository-root.mts";'],
        ['const text = "../due.ts";'],
      ],
    },
  },
  {
    name: "tests run Grit rules through the lint test kit",
    rules: ["lint-test-kit"],
    samples: {
      "tests/runners/vitest/node/lint/samples.test.ts": [
        ['const binary = "../../node_modules/.bin/biome";', GRIT_MESSAGE],
        ['const args = ["lint", "--only=plugin"];', GRIT_MESSAGE],
        [
          `await subprocesses().run("biome", ["lint", "--only", "plugin"]);`,
          GRIT_MESSAGE,
        ],
        [
          `await subprocesses().run(join("node_modules", ".bin", "biome"), ["lint"]);`,
          GRIT_MESSAGE,
        ],
        [
          `const binary = path.resolve(root, "node_modules/.bin", "biome"); await subprocesses().run(binary, ["lint"]);`,
          GRIT_MESSAGE,
        ],
        [
          `await subprocesses().run("biome", ["lint", "--only", "suspicious"]);`,
        ],
        [
          `const only = "--only"; const category = "plugin"; const options = ["lint", only, category]; await subprocesses().run("biome", options);`,
          GRIT_MESSAGE,
        ],
        [
          `const bin = ".bin"; const tool = "biome"; await subprocesses().run(join(root, bin, tool), ["lint"]);`,
          GRIT_MESSAGE,
        ],
        [
          `const executableDir = join(root, "node_modules", ".bin"); await subprocesses().run(join(executableDir, "biome"), ["lint"]);`,
          GRIT_MESSAGE,
        ],
        [
          'import { checkLintSamples } from "#tests/runners/vitest/shared/lint-test-kit.ts";',
        ],
      ],
      "tests/runners/vitest/shared/lint-test-kit.ts": [
        ['const binary = "../../node_modules/.bin/biome";'],
        ['const args = ["lint", "--only=plugin"];'],
      ],
    },
  },
  {
    name: "subprocess deadlines come from the owning runner",
    rules: ["subprocess-budget"],
    samples: {
      "tests/runners/vitest/node/budget.test.ts": [
        [
          "test('short budget', ({ task }) => { const short = { ...task, timeout: task.timeout - 2_000 }; subprocesses(short); });",
          SUBPROCESS_MESSAGE,
        ],
        [
          "const renamed = { name: 'runner budget', timeout: 1 }; subprocesses(renamed);",
          SUBPROCESS_MESSAGE,
        ],
        [
          "test('deadline option', () => subprocesses().run('node', [], { timeout: 1 }));",
          SUBPROCESS_MESSAGE,
        ],
        ["test('full budget', () => subprocesses().run('node', []));"],
      ],
    },
  },
  {
    name: "test fixture directories and copied trees use scratch space",
    rules: ["test-scratch-directory"],
    samples: {
      "tests/runners/vitest/node/scratch.test.ts": [
        ["fs.promises[ `mkdtemp` ](prefix);", SCRATCH_MESSAGE],
        ["fs[ `mkdirSync` ](path);", SCRATCH_MESSAGE],
        [
          "const { [ `mkdtemp` ]: temp } = fs.promises; await temp(prefix);",
          SCRATCH_MESSAGE,
        ],
        [
          "await fs.promises.cp(source, 'tests/generated', { recursive: true });",
          SCRATCH_MESSAGE,
        ],
        [
          "const options = { recursive: true }; await fs.promises[`cp`](source, destination, options);",
          SCRATCH_MESSAGE,
        ],
        [
          "const fixture = scratchDirectory('copy'); await copyScratchTree(source, join(fixture, 'app'));",
        ],
        ["copyFileSync(source, destination);"],
      ],
      "tests/runners/vitest/node/copy.test.ts": [
        ["import { cpSync as copy } from 'node:fs';", SCRATCH_MESSAGE],
      ],
    },
  },
  {
    name: "conditional test lint rejects branching in test callbacks and permits it in helpers",
    rules: ["no-conditional-in-test"],
    samples: {
      "tests/failing.test.ts": BRANCHING.map(
        (source): LintSample => [source, BRANCH_MESSAGE],
      ),
      "tests/passing.test.ts": [[BRANCH_FREE]],
    },
  },
  {
    name: "mutable fixtures are created per test",
    rules: ["test-fixture-scope"],
    samples: {
      "tests/runners/vitest/node/scope.test.ts": [
        ["const shared = renderTimer(schedule);", SCOPE_MESSAGE],
        [
          "describe('timer', () => { const rendered = renderTimer(schedule); });",
          SCOPE_MESSAGE,
        ],
        ["beforeAll(() => vi.useFakeTimers());", SCOPE_MESSAGE],
        [
          "function setupSuite() { vi.useFakeTimers(); } beforeAll(setupSuite);",
          SCOPE_MESSAGE,
        ],
        [
          "const renderSuite = () => renderTimer(schedule); describe('shared', renderSuite);",
          SCOPE_MESSAGE,
        ],
        ["const eagerCall = (() => renderSetup()).call(null);", SCOPE_MESSAGE],
        [
          "function makeShared() { return renderTimer(schedule); } const runningTimer = makeShared();",
          SCOPE_MESSAGE,
        ],
        [
          "function makeTimers() { vi.useFakeTimers(); } beforeAll(() => makeTimers());",
          SCOPE_MESSAGE,
        ],
        [
          "suite.each(schedules)('timer', function (schedule) { renderTimer(schedule); });",
          SCOPE_MESSAGE,
        ],
        ["const eager = (() => renderTimer(schedule))();", SCOPE_MESSAGE],
        [
          "const eagerAsync = (async function () { return renderSetup(); })();",
          SCOPE_MESSAGE,
        ],
        [
          "function renderForTest() { return renderTimer(schedule); } test('runs the timer', () => renderForTest());",
        ],
        [
          "describe('timer', () => { beforeEach(() => vi.useFakeTimers()); test('starts', () => renderTimer(schedule)); });",
        ],
        ["test('starts immediately', () => (() => renderTimer(schedule))());"],
      ],
    },
  },
];

describe("test code lint rules", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
