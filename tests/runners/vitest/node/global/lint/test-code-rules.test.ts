import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";

const SUBPROCESS_MESSAGE = "The subprocess kit sets the deadline";
const SCRATCH_MESSAGE = "from tests/shared/scratch-directory.mts";
const SCOPE_MESSAGE =
  "Create mutable fakes inside a test or its per-test helper";
const BRANCH_MESSAGE =
  "Split this into separate tests, pass cases as test data, or use a named and tested helper.";

const cases: readonly LintCase[] = [
  {
    name: "imports of another folder use an alias",
    rules: ["no-parent-imports"],
    samples: {
      "src/rules/samples.ts": [
        [
          'import { due } from "../due.ts";',
          "Import another folder by its alias",
        ],
        ['import { rule } from "@/rules/rule.ts";'],
      ],
    },
  },
  {
    name: "subprocess deadlines come from the owning runner",
    rules: ["subprocess-budget"],
    samples: {
      "tests/runners/vitest/node/budget.test.ts": [
        [
          "test('deadline option', () => subprocesses().run('node', [], { timeout: 1 }));",
          SUBPROCESS_MESSAGE,
        ],
        [
          "test('own budget', ({ task }) => { subprocesses(task.timeout); });",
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
        ['import { mkdtemp } from "node:fs/promises";', SCRATCH_MESSAGE],
        ["await fs.mkdir(path);", SCRATCH_MESSAGE],
        ["const fixture = scratchDirectory('copy');"],
      ],
    },
  },
  {
    name: "conditional test lint rejects branching in test callbacks and permits it in helpers",
    rules: ["no-conditional-in-test"],
    samples: {
      "tests/branches.test.ts": [
        ['test("if", () => { if (enabled) run(); });', BRANCH_MESSAGE],
        [
          'test("a user", async () => { const user = await currentUser(); if (user === undefined) { throw new Error("No user"); } });',
          BRANCH_MESSAGE,
        ],
        [
          'function name(enabled) { if (enabled) { return "on"; } return "off"; }\ntest("names", () => { expect(name(false)).toBe("off"); });',
        ],
      ],
    },
  },
  {
    name: "mutable fixtures are created per test",
    rules: ["test-fixture-scope"],
    samples: {
      "tests/runners/vitest/node/scope.test.ts": [
        ["const shared = renderTimer(schedule);", SCOPE_MESSAGE],
        ["const { returnToTabAt } = createTimerClock(T);", SCOPE_MESSAGE],
        ["test('starts', () => renderTimer(schedule));"],
      ],
    },
  },
];

describe("test code lint rules", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
