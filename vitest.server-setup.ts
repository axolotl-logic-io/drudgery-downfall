import { afterAll, afterEach, beforeAll, beforeEach, inject, vi } from "vitest";
import { checkSuiteEnvironment } from "#scripts/test-env/suite-environment.mts";
import {
  beginAfterTasks,
  endAfterTasks,
} from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import {
  beginReadCacheTest,
  endReadCacheTest,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { setTestClock } from "#tests/runners/vitest/server/shared/server-clock-test-kit.ts";
import {
  beginTestSession,
  endTestSession,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { deleteTestUsers } from "#tests/shared/test-database/user-test-kit.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { closeDb } from "@/server/shared/db/client.ts";

setTestClock(inject("testClockOffset"));

beforeAll(() => {
  checkSuiteEnvironment(ROOT);
});

const zoteroOrigin = inject("zoteroOrigin");
vi.stubEnv("ZOTERO_API_ORIGIN", zoteroOrigin);
vi.stubEnv("ZOTERO_OAUTH_ORIGIN", zoteroOrigin);

vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "#tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    headers: (): Promise<Headers> => Promise.resolve(new Headers()),
  };
});

vi.mock(import("next/server"), async (importOriginal) => {
  const { after } = await import("#tests/runners/vitest/server/shared/after-test-kit.ts");
  return {
    ...(await importOriginal()),
    connection: (): Promise<void> => Promise.resolve(),
    after,
  };
});

vi.mock(import("next/cache"), async (importOriginal) => {
  const { cacheLife, cacheTag, revalidateTag } = await import(
    "#tests/runners/vitest/server/shared/read-cache-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cacheLife,
    cacheTag,
    revalidateTag,
  };
});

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
