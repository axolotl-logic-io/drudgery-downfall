import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { saveQuickAddAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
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
    const { owner, grimoireId, passageId } = here;
    await signIn(owner);

    await expect(
      rowOf(owner.id, () =>
        saveQuickAddAction(sentRequest({ grimoireId, passageId, ...fields(here) })),
      ),
    ).resolves.toMatchObject({ ...expected, grimoireId, passageId });
  });

  test("records a passage that is gone, an inactive grimoire, and a failure", async () => {
    const { owner, grimoireId, passageId } = await page();
    await signIn(owner);
    const task = { grimoireId, passageId, text: `${MARK} new` };
    await saveQuickAddAction(sentRequest({ ...task, passageId: crypto.randomUUID() }));
    await failNextWrite();
    await saveQuickAddAction(task);
    await changeGrimoireStatus(owner.id, grimoireId, "deleted");
    await saveQuickAddAction(task);

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      {
        ...refused("task.quick-add", "missing"),
        grimoireId,
        passageId: null,
      },
      { ...failed("task.quick-add"), passageId },
      { ...refused("task.quick-add", "inactive"), passageId },
    ]);
  });

  test("saves no row for someone who is signed out", async () => {
    const { owner, grimoireId, passageId } = await page();
    const before = await signedOutCount("task.quick-add");

    await expect(saveQuickAddAction({ grimoireId, passageId, text: MARK })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    await saveQuickAddAction({ grimoireId, passageId, text: "" });

    await expect(actionRows(owner.id)).resolves.toStrictEqual([]);
    await expect(signedOutCount("task.quick-add")).resolves.toBeGreaterThan(before);
  });
});
