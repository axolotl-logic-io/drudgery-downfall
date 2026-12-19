import { defineConfig } from "vitest/config";
import { REPOSITORY_TEST_BUDGET } from "../web/test/support/test-timeouts.mts";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/{component,component-integration}/**/*.test.ts"],
    testTimeout: REPOSITORY_TEST_BUDGET.timeout,
  },
});
