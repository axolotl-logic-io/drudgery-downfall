import { describe, expect, test, vi } from "vitest";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { testUser } from "../../../support/test-database/user-test-kit.ts";
import { requireUser, signInAs } from "../../auth/current-user-test-kit.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../auth/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/fights/fight-writes.ts"), () => ({
  changeFight: vi.fn<typeof changeFight>(),
}));

const GRIMOIRE_ID = "123e4567-e89b-42d3-a456-426614174000";
const FIGHT_ID = "123e4567-e89b-42d3-a456-426614174001";

describe("retired quest fight submissions", () => {
  test.each([
    {
      kind: "start",
      monster: "gnome",
      quest: GRIMOIRE_ID,
    },
    {
      kind: "join",
      fight: FIGHT_ID,
      quest: GRIMOIRE_ID,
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
