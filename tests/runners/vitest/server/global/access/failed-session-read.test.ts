// What a Server Action answers when it can't read who is signed in.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { requireUser } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { userMessage } from "@/util/shared/app-error.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

const ID = "123e4567-e89b-42d3-a456-426614174001";
const PIN = { kind: "pin", pinned: true };

function failSessionRead(digest: string): Error {
  // Next keeps only the digest of what a cached read throws.
  const error = Object.assign(new Error("An error occurred"), { digest });
  requireUser.mockRejectedValue(error);
  return error;
}

describe("a session that can't be read", () => {
  beforeEach(() => {
    failSessionRead("database-unreachable");
  });

  test.for([
    [
      "a Home pin",
      (): Promise<ActionResult> =>
        changeHomePinAction({ ...PIN, id: "vitals" }),
    ],
    [
      "a grimoire pin",
      (): Promise<ActionResult> => changeGrimoirePinAction({ ...PIN, id: ID }),
    ],
    [
      "a pin's passages",
      (): Promise<ActionResult> => setGrimoirePinPassagesAction(ID, null),
    ],
    [
      "a snooze",
      (): Promise<ActionResult> =>
        changeSnoozesAction({ kind: "unsnooze-all" }),
    ],
  ] as const)("refuses %s with the failure's message", async ([, act]) => {
    await expect(act()).resolves.toStrictEqual({
      kind: "problem",
      text: userMessage("database-unreachable"),
    });
  });
});

test("a signed-out action passes its redirect on", async () => {
  const redirect = failSessionRead("NEXT_REDIRECT;push;/login;307;");

  await expect(changeHomePinAction({ ...PIN, id: "vitals" })).rejects.toBe(
    redirect,
  );
});
