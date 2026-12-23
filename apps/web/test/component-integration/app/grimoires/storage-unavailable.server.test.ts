// Storage outages, for the pages and the forms she uses while signed in: with
// the database unreachable, each fails with the database-unreachable case,
// which the error boundary shows as its fixed message (error.test.tsx, and
// @header/error.test.tsx for the empty header), and saves nothing. The sign-in
// form's part is
// test/component-integration/actions/accounts/storage-unavailable.server.test.ts's.

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import GrimoiresPage from "@/app/grimoires/page.tsx";
import { userMessage } from "@/util/shared/app-error.ts";
import { spyOnErrorLog } from "../../errors/error-log-test-kit.ts";
import { sessionCookies } from "../../test-database/session-test-kit.ts";
import {
  heldSessionCookie,
  restoreStorage,
  stubStorageDown,
} from "../../test-database/storage-down-test-kit.ts";

// The storage failure, as the error boundary reads it.
const UNREACHABLE = {
  errorCase: "database-unreachable",
  digest: "database-unreachable",
};

describe("storage unavailability", () => {
  beforeAll(() => {
    stubStorageDown();
  });

  // Failures are logged; the tests read what each call did instead. Her
  // browser holds the session it got before the storage went down.
  beforeEach(async () => {
    spyOnErrorLog();
    (await sessionCookies()).set(await heldSessionCookie());
  });

  afterAll(() => {
    restoreStorage();
  });

  describe("opening and starting grimoires", () => {
    test("her grimoires and a grimoire fail with the storage case", async () => {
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
});
