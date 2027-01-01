import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { saveQuickAddAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import {
  actionRows,
  type Expected,
  failed,
  failNextWrite,
  MARK,
  refused,
  rowOf,
  saved,
  signedOutCount,
} from "./action-rows-test-kit.ts";
import { type Page, page } from "./task-page-test-kit.ts";

type Fields = Readonly<Record<string, string>>;

describe(saveQuickAddAction, () => {
  test.for<readonly [string, Expected, (page: Page) => Fields]>([
    ["add", saved("task.quick-add"), (): Fields => ({ text: `${MARK} new` })],
    [
      "duplicate",
      refused("task.quick-add", "duplicate"),
      ({ first }): Fields => ({ text: first.text }),
    ],
    [
      "unreadable text",
      refused("task.quick-add", "invalid-text"),
      (): Fields => ({ text: `${MARK}\n${MARK}` }),
    ],
    [
      "unreadable request",
      refused("task.quick-add", "invalid-input"),
      (): Fields => ({ text: MARK, checkedOff: MARK }),
    ],
  ])("records the %s", async ([, expected, fields]) => {
    const here = await page();
    const { owner, goalId, passageId } = here;
    await signIn(owner);

    await expect(
      rowOf(owner.id, () =>
        saveQuickAddAction(sentRequest({ goalId, passageId, ...fields(here) })),
      ),
    ).resolves.toMatchObject({ ...expected, goalId, passageId });
  });

  test("records a passage that is gone, an inactive goal, and a failure", async () => {
    const { owner, goalId, passageId } = await page();
    await signIn(owner);
    const task = { goalId, passageId, text: `${MARK} new` };
    await saveQuickAddAction(sentRequest({ ...task, passageId: crypto.randomUUID() }));
    await failNextWrite();
    await saveQuickAddAction(task);
    await changeGoalStatus(owner.id, goalId, "deleted");
    await saveQuickAddAction(task);

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      {
        ...refused("task.quick-add", "missing"),
        goalId,
        passageId: null,
      },
      { ...failed("task.quick-add"), passageId },
      { ...refused("task.quick-add", "inactive"), passageId },
    ]);
  });

  test("saves no row for someone who is signed out", async () => {
    const { owner, goalId, passageId } = await page();
    const before = await signedOutCount("task.quick-add");

    await expect(saveQuickAddAction({ goalId, passageId, text: MARK })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    await saveQuickAddAction({ goalId, passageId, text: "" });

    await expect(actionRows(owner.id)).resolves.toStrictEqual([]);
    await expect(signedOutCount("task.quick-add")).resolves.toBeGreaterThan(before);
  });
});
