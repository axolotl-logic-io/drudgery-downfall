import { describe, expect, test, vi } from "vitest";
import { SIGNED_IN_USER, signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import {
  changeSkirmish,
  type joinSkirmish,
  type startSkirmish,
} from "@/server/features/skirmishes/skirmish-writes.ts";
import { AppError } from "@/shared/app-error.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/skirmishes/skirmish-writes.ts"), () => ({
  changeSkirmish: vi.fn<typeof changeSkirmish>(),
  joinSkirmish: vi.fn<typeof joinSkirmish>(),
  startSkirmish: vi.fn<typeof startSkirmish>(),
}));

const FIGHT_ID = "123e4567-e89b-42d3-a456-426614174001";

describe("a fight change of an unknown kind", () => {
  test("is refused without writing", async () => {
    signInAs(SIGNED_IN_USER);

    await expect(
      changeSkirmishAction(sentRequest({ kind: "befriend", skirmish: FIGHT_ID })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("skirmish.changeFailed"),
    });
    expect(changeSkirmish).not.toHaveBeenCalled();
  });
});

describe("a fight change that can't be saved", () => {
  test("answers with what went wrong", async () => {
    signInAs(await testUser());
    const refused = new AppError("database-unreachable", {
      cause: new Error("connect ECONNREFUSED"),
    });
    vi.mocked(changeSkirmish).mockRejectedValueOnce(refused);

    await expect(
      changeSkirmishAction(sentRequest({ kind: "flee", skirmish: FIGHT_ID })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("problems.cases.database-unreachable"),
    });
  });
});
