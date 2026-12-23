import { describe, expect, test } from "vitest";
import {
  checkLintFixture,
  type LintExample,
  type LintFixture,
} from "./lint-fixtures.ts";

const TEST_BUDGET = "timeout: SYSTEM_TEST_TIMEOUT_MS";
const SHARED_BUDGET = `${TEST_BUDGET}, expect: { ${TEST_BUDGET} }`;
const BUDGET_MESSAGE = "both the system test and assertion timeouts";
const WORKER_MESSAGE = "CPUs available to the process";
const WORKERS =
  "Math.max(1, Math.floor(availableParallelism() / CPUS_PER_WORKER))";
const CPU_IMPORT = 'import { availableParallelism } from "node:os";';

const BUDGETS: readonly LintExample[] = [
  [
    `export default defineConfig({ ${SHARED_BUDGET}, projects: [{ name: "webkit" }] });`,
  ],
  [
    `export default defineConfig({ ${SHARED_BUDGET}, projects: [{ name: "webkit", ${TEST_BUDGET} }] });`,
  ],
  [
    `export default defineConfig({ ${SHARED_BUDGET}, projects: [{ name: "webkit", timeout: 5000 }] });`,
    BUDGET_MESSAGE,
  ],
  [
    `const projects = [{ name: "webkit", timeout: 5000 }];\nexport default defineConfig({ ${SHARED_BUDGET}, projects });`,
    BUDGET_MESSAGE,
  ],
  [`export default defineConfig({ ${TEST_BUDGET} });`, BUDGET_MESSAGE],
  [
    `export default defineConfig({ ${TEST_BUDGET}, expect: { timeout: 5000 } });`,
    BUDGET_MESSAGE,
  ],
  [
    `export default defineConfig({ timeout: 30000, expect: { ${TEST_BUDGET} } });`,
    BUDGET_MESSAGE,
  ],
  [
    "const config: PlaywrightTestConfig = { timeout: 5000, expect: { timeout: 5000 } };\nexport default config;",
    BUDGET_MESSAGE,
  ],
  [
    `const config: PlaywrightTestConfig = { ${SHARED_BUDGET} };\nexport default config;`,
  ],
  [
    `export default defineConfig({ ${SHARED_BUDGET}, projects: [{ name: "webkit", expect: { timeout: 5000 } }] });`,
    BUDGET_MESSAGE,
  ],
  [
    `const config = { timeout: 5000, expect: { ${TEST_BUDGET} } };\nexport { config as default };`,
    BUDGET_MESSAGE,
  ],
  [`const config = { ${SHARED_BUDGET} };\nexport { config as default };`],
];

const WORKER_COUNTS: readonly LintExample[] = [
  ['export default defineConfig({ workers: "50%" });', WORKER_MESSAGE],
  [
    'const workers = "50%";\nexport default defineConfig({ workers });',
    WORKER_MESSAGE,
  ],
  [`${CPU_IMPORT}\nexport default defineConfig({ workers: ${WORKERS} });`],
  [
    `${CPU_IMPORT}\nconst workerCount = ${WORKERS};\nexport default defineConfig({ workers: workerCount });`,
  ],
  ["export default defineConfig({ workers: 4 });", WORKER_MESSAGE],
  [
    `${CPU_IMPORT}\nconst workers = ${WORKERS};\nexport default defineConfig({ workers });`,
  ],
];

// Each example as the whole of a Playwright config of its own.
function configSamples(
  examples: readonly LintExample[],
): LintFixture["samples"] {
  return Object.fromEntries(
    examples.map((example, index) => [
      `case-${index}/apps/web/playwright.config.ts`,
      [example],
    ]),
  );
}

const fixtures: readonly LintFixture[] = [
  {
    name: "the exported Playwright config and its projects use the shared deadlines",
    rules: ["playwright-system-budget"],
    samples: configSamples(BUDGETS),
  },
  {
    name: "the exported Playwright worker count uses the available CPUs",
    rules: ["playwright-worker-count"],
    samples: configSamples(WORKER_COUNTS),
  },
];

describe("playwright config", () => {
  test.for(fixtures)("$name", async (fixture, { signal }) => {
    await expect(checkLintFixture(fixture, signal)).resolves.toStrictEqual([]);
  });
});
