// Runs before every server test file (vitest.config.mts). It refuses
// to run any test without the server suite's settings
// (scripts/test-env/suite-environment.ts); has Date tell the tests' time;
// serves the test's session cookies as next/headers' `cookies()`, with no
// other request headers; records next/cache's tags and lifetimes instead of
// keeping anything; runs next/server's `after()` tasks at once; and after each
// test waits for those tasks, signs out and deletes the test's users and data
// (the kits in tests/runners/vitest/server/shared/ and
// tests/shared/test-database/).
import { afterAll, afterEach, beforeAll, beforeEach, inject, vi } from "vitest";
import { checkSuiteEnvironment } from "./scripts/test-env/suite-environment.ts";
import { closeDb } from "./src/server/shared/db/client.ts";
import {
  beginAfterTasks,
  endAfterTasks,
} from "./tests/runners/vitest/server/shared/after-test-kit.ts";
import {
  beginReadCacheTest,
  endReadCacheTest,
} from "./tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { setTestClock } from "./tests/runners/vitest/server/shared/server-clock-test-kit.ts";
import {
  beginTestSession,
  endTestSession,
} from "./tests/runners/vitest/server/shared/session-test-kit.ts";
import { deleteTestUsers } from "./tests/shared/test-database/user-test-kit.ts";

setTestClock(inject("testClockOffset"));

beforeAll(checkSuiteEnvironment);

// The site's Zotero client talks to the run's fake Zotero
// (tests/shared/zotero/fake-zotero.ts), as the client the suite's settings
// name (scripts/test-env/suite-environment.ts).
const zoteroOrigin = inject("zoteroOrigin");
vi.stubEnv("ZOTERO_API_ORIGIN", zoteroOrigin);
vi.stubEnv("ZOTERO_OAUTH_ORIGIN", zoteroOrigin);

// The factories are hoisted above the imports, so they import the kit
// themselves.
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "./tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    // requireUser reads these for a signed-out visitor. A test that needs
    // some gives its own.
    headers: (): Promise<Headers> => Promise.resolve(new Headers()),
  };
});

// `connection()` waits for a request, and Next's `after()` needs one, which
// a server test has none of.
vi.mock(import("next/server"), async (importOriginal) => {
  const { after } = await import(
    "./tests/runners/vitest/server/shared/after-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    connection: (): Promise<void> => Promise.resolve(),
    after,
  };
});

// Next's tags and lifetimes need its cache scopes and a request.
vi.mock(import("next/cache"), async (importOriginal) => {
  const { cacheLife, cacheTag, revalidateTag } = await import(
    "./tests/runners/vitest/server/shared/read-cache-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cacheLife,
    cacheTag,
    revalidateTag,
  };
});

// Writes expire kept reads only on the Next server, which sets
// NEXT_RUNTIME; the server tests stand in for its Node runtime.
vi.stubEnv("NEXT_RUNTIME", "nodejs");

beforeEach(() => {
  beginTestSession();
  beginReadCacheTest();
  beginAfterTasks();
});

afterEach(async () => {
  await endAfterTasks();
  endReadCacheTest();
  endTestSession();
  await deleteTestUsers();
});

afterAll(closeDb);
