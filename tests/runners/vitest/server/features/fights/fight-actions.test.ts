import { describe, expect, test, vi } from "vitest";
import {
  requireUser,
  SIGNED_IN_USER,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { AppError, userMessage } from "@/util/shared/app-error.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/fights/fight-writes.ts"), () => ({
  changeFight: vi.fn<typeof changeFight>(),
}));

const FIGHT_ID = "123e4567-e89b-42d3-a456-426614174001";

describe("a fight change of an unknown kind", () => {
  test("is refused without writing", async () => {
    signInAs(SIGNED_IN_USER);

    await expect(
      changeFightAction({ kind: "befriend", fight: FIGHT_ID }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: FIGHTS_COPY.unavailable,
    });
    expect(requireUser).toHaveBeenCalledWith();
    expect(changeFight).not.toHaveBeenCalled();
  });
});

describe("a fight change that can't be saved", () => {
  test("answers with what went wrong", async () => {
    signInAs(await testUser());
    const refused = new AppError("database-unreachable", {
      cause: new Error("connect ECONNREFUSED"),
    });
    vi.mocked(changeFight).mockRejectedValueOnce(refused);

    await expect(
      changeFightAction({ kind: "flee", fight: FIGHT_ID }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: userMessage("database-unreachable"),
    });
  });
});
