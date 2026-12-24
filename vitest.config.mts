// The repository's own tests, and the site's, so `npx vitest` runs both from
// the repository root.
import { defineConfig } from "vitest/config";
import { suiteEnvironment } from "./apps/web/scripts/test-env/suite-environment.ts";
import {
  NODE_TEST_BUDGET,
  SERVER_TEST_BUDGET,
} from "./apps/web/tests/shared/test-timeouts.mts";
import web from "./apps/web/vitest.config.mts";

const ROOT: string = import.meta.dirname;
const resolve = { tsconfigPaths: true };

export default defineConfig({
  ...web,
  test: {
    ...web.test,
    projects: [
      ...(web.test?.projects ?? []),
      {
        extends: false,
        root: ROOT,
        resolve,
        test: {
          name: "root-node",
          testTimeout: NODE_TEST_BUDGET.timeout,
          environment: "node",
          include: ["tests/runners/vitest/node/**/*.test.ts"],
        },
      },
      {
        // Each file makes a database of its own on the test server.
        extends: false,
        root: ROOT,
        resolve,
        test: {
          name: "root-server",
          testTimeout: SERVER_TEST_BUDGET.timeout,
          hookTimeout: SERVER_TEST_BUDGET.timeout,
          environment: "node",
          env: suiteEnvironment("server"),
          include: ["tests/runners/vitest/server/**/*.test.ts"],
        },
      },
    ],
  },
});
