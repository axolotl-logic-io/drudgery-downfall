// The Node lanes and their subprocesses share these deadlines.
// Biome fixture tests have exceeded 5 s under controlled CPU contention.
const REPOSITORY_TEST_BUDGET = { name: "repository lane", timeout: 10_000 };

// System actions and assertions share this budget. Under CPU contention,
// the account flows can take 30 s before the fresh sign-in even finishes.
const SYSTEM_TEST_TIMEOUT_MS = 60_000;

// Database-backed tests have reached 12.7 s under load, including cleanup.
const SERVER_TEST_BUDGET = { name: "server lane", timeout: 40_000 };

// Copying the site, starting `next dev` on the copy and compiling the pages a
// test asks for.
const DEV_SERVER_TEST_TIMEOUT_MS = 90_000;

// Copying a small Next.js project, building it and serving it while a cached
// value expires.
const NEXT_BUILD_TEST_TIMEOUT_MS = 55_000;

export {
  DEV_SERVER_TEST_TIMEOUT_MS,
  NEXT_BUILD_TEST_TIMEOUT_MS,
  REPOSITORY_TEST_BUDGET,
  SERVER_TEST_BUDGET,
  SYSTEM_TEST_TIMEOUT_MS,
};
