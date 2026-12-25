// The Node tests and their subprocesses share these deadlines.
// Biome fixture tests have exceeded 5 s under controlled CPU contention.
const NODE_TEST_BUDGET = { name: "Node tests", timeout: 10_000 };

// One Playwright test. Under CPU contention, the account flows can take 30 s
// before the fresh sign-in even finishes.
const PLAYWRIGHT_TIMEOUT_MS = 60_000;

// One Playwright assertion, so that a broken page fails before its test runs
// out of time.
const PLAYWRIGHT_ASSERTION_TIMEOUT_MS = 15_000;

// Database-backed tests have reached 12.7 s under load, including cleanup.
const SERVER_TEST_BUDGET = { name: "server tests", timeout: 40_000 };

// Copying the site, starting `next dev` on the copy and compiling the pages a
// test asks for.
const DEV_SERVER_TEST_TIMEOUT_MS = 90_000;

// Copying a small Next.js project, building it and serving it while a cached
// value expires.
const NEXT_BUILD_TEST_TIMEOUT_MS = 55_000;

export {
  DEV_SERVER_TEST_TIMEOUT_MS,
  NEXT_BUILD_TEST_TIMEOUT_MS,
  NODE_TEST_BUDGET,
  PLAYWRIGHT_ASSERTION_TIMEOUT_MS,
  PLAYWRIGHT_TIMEOUT_MS,
  SERVER_TEST_BUDGET,
};
