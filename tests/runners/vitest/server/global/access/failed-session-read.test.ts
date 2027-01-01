import { beforeEach, describe, expect, test, vi } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { currentUser, requireUser } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { signOutEverywhereAction } from "@/actions/features/accounts/settings-actions.ts";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import {
  startCurrentTimerAction,
  stopCurrentTimerAction,
} from "@/actions/features/timer/current-timer-actions.ts";
import { syncZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

const ID = "123e4567-e89b-42d3-a456-426614174001";
const PIN = { kind: "pin", pinned: true };
const PASSAGE: { readonly grimoireId: string; readonly passageId: string } = {
  grimoireId: ID,
  passageId: ID,
};
const DATE = "2026-03-04";
const UNREACHABLE = t("problems.cases.database-unreachable");

function failSessionRead(digest: string): Error {
  const error = Object.assign(new Error("An error occurred"), { digest });
  requireUser.mockRejectedValue(error);
  currentUser.mockRejectedValue(error);
  return error;
}

describe("a session that can't be read", () => {
  beforeEach(() => {
    failSessionRead("database-unreachable");
  });

  test.for([
    [
      "a Home pin",
      (): Promise<ActionResult> => changeHomePinAction(sentRequest({ ...PIN, id: "vitals" })),
    ],
    [
      "a grimoire pin",
      (): Promise<ActionResult> => changeGrimoirePinAction(sentRequest({ ...PIN, id: ID })),
    ],
    [
      "a pin's passages",
      (): Promise<ActionResult> =>
        setGrimoirePinPassagesAction(sentRequest({ grimoireId: ID, passageIds: [] })),
    ],
    ["a snooze", (): Promise<ActionResult> => changeSnoozesAction({ kind: "unsnooze-all" })],
    [
      "an essay's removal",
      (): Promise<ActionResult> => removeEssayAction(sentRequest({ grimoireId: ID, essayId: ID })),
    ],
    [
      "a fight",
      (): Promise<ActionResult> =>
        changeSkirmishAction(sentRequest({ kind: "flee", skirmish: ID })),
    ],
    [
      "a passage pin",
      (): Promise<ActionResult> =>
        changePassagePinAction(sentRequest({ grimoireId: ID, change: { ...PIN, id: ID } })),
    ],
    [
      "a task",
      (): Promise<ActionResult> =>
        changeTaskAction(sentRequest({ ...PASSAGE, change: { kind: "remove", id: ID } })),
    ],
    ["Quick add's grimoires", (): Promise<ActionResult> => listQuickAddGrimoiresAction()],
    [
      "a quick add",
      (): Promise<ActionResult> => saveQuickAddAction(sentRequest({ ...PASSAGE, text: "Sweep" })),
    ],
    [
      "a streak's mark",
      (): Promise<ActionResult> =>
        markTaskPeriodAction(
          sentRequest({
            grimoireId: ID,
            date: DATE,
            number: 1,
            done: true,
          }),
        ),
    ],
    [
      "a tally's increment",
      (): Promise<ActionResult> =>
        incrementTallyAction(sentRequest({ grimoireId: ID, id: ID, amount: "1" })),
    ],
    [
      "a tally's undo",
      (): Promise<ActionResult> =>
        undoIncrementAction(
          sentRequest({
            grimoireId: ID,
            id: ID,
            date: DATE,
            amount: "1",
          }),
        ),
    ],
    [
      "a tally's day",
      (): Promise<ActionResult> =>
        setTallyDayAction(sentRequest({ grimoireId: ID, id: ID, date: DATE, total: "1" })),
    ],
    [
      "a timer's start",
      (): Promise<ActionResult> =>
        startCurrentTimerAction(
          sentRequest({
            account: ID,
            durations: { workMinutes: 25, breakMinutes: 5 },
          }),
        ),
    ],
    [
      "a timer's stop",
      (): Promise<ActionResult> =>
        stopCurrentTimerAction(sentRequest({ account: ID, revision: 1 })),
    ],
    [
      "a Zotero sync",
      (): Promise<ActionResult> =>
        syncZoteroPassageAction(sentRequest({ grimoireId: ID, passageId: ID })),
    ],
    ["Zotero's disconnection", (): Promise<ActionResult> => disconnectZoteroAction()],
  ] as const)("refuses %s with the failure's message", async ([, act]) => {
    await expect(act()).resolves.toStrictEqual({
      kind: "problem",
      text: UNREACHABLE,
    });
  });

  test.for([
    ["a passage", { grimoireId: ID, name: "Chores", type: "task" }, savePassageAction, {}],
    [
      "a Zotero import",
      { grimoireId: ID, collectionKey: "ABCD2345" },
      (form: FormData): Promise<unknown> => createZoteroPassageAction({ kind: "idle" }, form),
      { draft: { grimoireId: ID, collectionKey: "ABCD2345" } },
    ],
    [
      "a Zotero passage's settings",
      { ...PASSAGE, name: "Sources" },
      saveZoteroPassageSettingsAction,
      {},
    ],
  ] as const)("keeps %s in its form, with the failure's message", async ([, fields, act, kept]) => {
    await expect(act(formOf(fields))).resolves.toStrictEqual({
      kind: "problem",
      text: UNREACHABLE,
      ...kept,
    });
  });

  test("refuses to connect Zotero or sign out everywhere, with the failure's message", async () => {
    await expect(
      connectZoteroAction({ kind: "idle" }, formOf({ grimoireId: ID, section: "zotero" })),
    ).resolves.toStrictEqual({ kind: "problem", text: UNREACHABLE });
    await expect(signOutEverywhereAction()).resolves.toBe(UNREACHABLE);
  });
});

test("a signed-out action passes its redirect on", async () => {
  const redirect = failSessionRead("NEXT_REDIRECT;push;/login;307;");

  await expect(changeHomePinAction(sentRequest({ ...PIN, id: "vitals" }))).rejects.toBe(redirect);
});
