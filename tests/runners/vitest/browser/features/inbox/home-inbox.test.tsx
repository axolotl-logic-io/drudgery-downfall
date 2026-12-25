import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  FERN,
  SKETCH,
  STREAK_GRIMOIRE,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { HomeInbox } from "@/components/features/inbox/home-inbox.tsx";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";

const ADDRESS = { grimoireId: STREAK_GRIMOIRE.grimoire.id, number: 2 } as const;
const HOME: Parameters<typeof inboxTasks>[0] = {
  streaks: [STREAK_GRIMOIRE],
  oneOffs: [],
  snoozes: [],
};
const AWAKE = inboxTasks(HOME);
const TWO_AWAKE = inboxTasks({ ...HOME, oneOffs: [FERN] });
const TWO_SNOOZED = inboxTasks({
  ...HOME,
  oneOffs: [FERN],
  snoozes: [ADDRESS, { grimoireId: FERN.grimoire.id, number: FERN.number }],
});

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function checkbox(text: string): Locator {
  return page.getByRole(
    ...named("checkbox", t("passages.toggle", { text, checkedOff: "false" })),
  );
}

function sketch(): Locator {
  return checkbox(SKETCH);
}

describe("the Inbox on Home", () => {
  test("snoozing a task hides it at once, and Undo ends the snooze", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(<HomeInbox tasks={AWAKE} />);
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();
    await expect(snooze.called).resolves.toStrictEqual([
      { kind: "snooze", ...ADDRESS, snoozed: true },
    ]);

    const undo = holdAction(vi.mocked(changeSnoozesAction));
    snooze.answer({ kind: "saved" });

    await expect
      .element(page.getByText(`Snoozed “${SKETCH}” until tomorrow.`))
      .toBeVisible();

    await button(t("passages.undo")).click();

    await expect(undo.called).resolves.toStrictEqual([
      { kind: "snooze", ...ADDRESS, snoozed: false },
    ]);

    undo.answer({ kind: "saved" });

    await expect
      .element(page.getByText(`“${SKETCH}” is back in your Inbox.`))
      .toBeVisible();
  });

  test.for([
    { row: "first", snoozed: SKETCH, next: FERN.text },
    { row: "last", snoozed: FERN.text, next: SKETCH },
  ])(
    "snoozing the $row task moves the focus to the Snooze button of the other",
    async ({ snoozed, next }) => {
      const snooze = holdAction(vi.mocked(changeSnoozesAction));
      await renderInSite(<HomeInbox tasks={TWO_AWAKE} />);
      await button(t("inbox.snoozeTask", { text: snoozed })).click();

      await expect.element(checkbox(snoozed)).not.toBeInTheDocument();
      await expect
        .element(button(t("inbox.snoozeTask", { text: next })))
        .toHaveFocus();

      snooze.answer({ kind: "saved" });
    },
  );

  test("selecting Unsnooze all in the empty Inbox brings the tasks back, and moves the focus to the first", async () => {
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(<HomeInbox tasks={TWO_SNOOZED} />);

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();

    await button(t("inbox.unsnoozeAll")).click();

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect.element(sketch()).toHaveFocus();
    await expect(unsnooze.called).resolves.toStrictEqual([
      { kind: "unsnooze-all" },
    ]);

    unsnooze.answer({ kind: "saved" });

    await expect.element(page.getByText(t("inbox.unsnoozedAll"))).toBeVisible();
  });

  test("an Inbox with nothing snoozed offers no Unsnooze all", async () => {
    await renderInSite(<HomeInbox tasks={[]} />);

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();
    await expect
      .element(button(t("inbox.unsnoozeAll")))
      .not.toBeInTheDocument();
  });

  test("a snooze that can't be saved says so and keeps the task", async () => {
    vi.mocked(changeSnoozesAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await renderInSite(<HomeInbox tasks={AWAKE} />);
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("inbox.failed"));
    await expect.element(sketch()).toBeVisible();
  });

  test("a snooze that fails after the user leaves says so on the next page", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    const { rerender } = await renderInSite(<HomeInbox tasks={AWAKE} />);
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();
    await snooze.called;
    usePathname.mockReturnValue("/timer");
    await rerender(<main />);

    snooze.answer({ kind: "problem", text: t("inbox.failed") });

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("inbox.failed"));
  });

  test("checking off a recurring task marks it done today and moves the focus to the next checkbox", async () => {
    vi.mocked(markTaskPeriodAction).mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} />);
    await sketch().click();

    await expect.element(checkbox(FERN.text)).toHaveFocus();
    await expect
      .element(page.getByText(t("passages.checkedOff")))
      .toBeVisible();
    expect(markTaskPeriodAction).toHaveBeenCalledExactlyOnceWith({
      ...ADDRESS,
      date: STREAK_GRIMOIRE.history.today,
      done: true,
    });
  });

  test("checking off a one-off task takes it from the Inbox, moves the focus to the other checkbox and offers Undo", async () => {
    const { id, passageId, grimoire, text } = FERN;
    const passage = { grimoireId: grimoire.id, passageId };
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} />);
    const fern = checkbox(text);
    await fern.click();

    await expect.element(fern).not.toBeInTheDocument();
    await expect.element(sketch()).toHaveFocus();
    await expect(check.called).resolves.toStrictEqual([
      { ...passage, change: { kind: "check", id, checkedOff: true } },
    ]);

    const undo = holdAction(vi.mocked(changeTaskAction));
    check.answer(savedWithHistory(grimoire.id, passageId, 1));
    await button(t("passages.undo")).click();

    await expect(undo.called).resolves.toStrictEqual([
      { ...passage, change: { kind: "undo", version: 1 } },
    ]);

    undo.answer({ kind: "saved" });
  });
});
