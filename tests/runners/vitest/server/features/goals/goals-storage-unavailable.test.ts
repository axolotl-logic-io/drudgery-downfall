import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { sessionCookies } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  heldSessionCookie,
  restoreStorage,
  stubStorageDown,
} from "#tests/runners/vitest/server/shared/storage-down-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import GoalPage from "@/app/goals/[goalId]/page.tsx";
import GoalsPage from "@/app/goals/page.tsx";

const UNREACHABLE = {
  errorCase: "database-unreachable",
  digest: "database-unreachable",
};

describe("goals while the database is unreachable", () => {
  beforeAll(() => {
    stubStorageDown();
  });

  beforeEach(async () => {
    spyOnErrorLog();
    (await sessionCookies()).set(await heldSessionCookie());
  });

  afterAll(() => {
    restoreStorage();
  });

  test("the Goals page and a goal's page fail with the storage case", async () => {
    await Promise.all([
      expect(
        GoalsPage({
          params: Promise.resolve({}),
          searchParams: Promise.resolve({}),
        }),
      ).rejects.toMatchObject(UNREACHABLE),
      expect(
        GoalPage({
          params: Promise.resolve({ goalId: crypto.randomUUID() }),
          searchParams: Promise.resolve({}),
        }),
      ).rejects.toMatchObject(UNREACHABLE),
    ]);
  });

  test("starting a goal answers with the storage case's message", async () => {
    await expect(
      startGoalAction({
        submissionId: crypto.randomUUID(),
        name: `Unsaved goal ${crypto.randomUUID()}`,
        motivation: "To see it fail.",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("problems.cases.database-unreachable"),
    });
  });
});
