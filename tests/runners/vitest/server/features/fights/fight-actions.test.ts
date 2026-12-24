import { describe, expect, test, vi } from "vitest";
import {
  requireUser,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { AppError } from "@/util/shared/app-error.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/fights/fight-writes.ts"), () => ({
  changeFight: vi.fn<typeof changeFight>(),
}));

const GRIMOIRE_ID = "123e4567-e89b-42d3-a456-426614174000";
const FIGHT_ID = "123e4567-e89b-42d3-a456-426614174001";

describe("retired grimoire fight submissions", () => {
  test.for([
    {
      kind: "start",
      monster: "gnome",
      grimoire: GRIMOIRE_ID,
    },
    {
      kind: "join",
      fight: FIGHT_ID,
      grimoire: GRIMOIRE_ID,
    },
    {
      kind: "start",
      monster: "snooze-imp",
    },
  ])("rejects the old $kind request without writing", async (request) => {
    const user = await testUser();
    signInAs(user);

    await expect(changeFightAction(request)).resolves.toStrictEqual({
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
    ).resolves.toStrictEqual({ kind: "problem", text: refused.message });
  });
});
