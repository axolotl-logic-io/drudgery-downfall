import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { sessionCookies } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  heldSessionCookie,
  restoreStorage,
  stubStorageDown,
} from "#tests/runners/vitest/server/shared/storage-down-test-kit.ts";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { userMessage } from "@/util/shared/app-error.ts";

// The storage failure, as the error boundary reads it.
const UNREACHABLE = {
  errorCase: "database-unreachable",
  digest: "database-unreachable",
};

describe("grimoires while the database is unreachable", () => {
  beforeAll(() => {
    stubStorageDown();
  });

  // Failures are logged; the tests read what each call did instead. The
  // browser holds the session it got before the storage went down.
  beforeEach(async () => {
    spyOnErrorLog();
    (await sessionCookies()).set(await heldSessionCookie());
  });

  afterAll(() => {
    restoreStorage();
  });

  test("the Grimoires page and a grimoire's page fail with the storage case", async () => {
    await Promise.all([
      expect(
        GrimoiresPage({
          params: Promise.resolve({}),
          searchParams: Promise.resolve({}),
        }),
      ).rejects.toMatchObject(UNREACHABLE),
      expect(
        GrimoirePage({
          params: Promise.resolve({ grimoireId: crypto.randomUUID() }),
          searchParams: Promise.resolve({}),
        }),
      ).rejects.toMatchObject(UNREACHABLE),
    ]);
  });

  test("starting a grimoire answers with the storage case's message", async () => {
    await expect(
      startGrimoireAction({
        submissionId: crypto.randomUUID(),
        name: `Unsaved grimoire ${crypto.randomUUID()}`,
        motivation: "To see it fail.",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: userMessage("database-unreachable"),
    });
  });
});
