import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  FERN,
  SKETCH,
  STREAK_GRIMOIRE,
  STREAK_PASSAGE,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { HomeInbox } from "@/client/features/inbox/home-inbox.tsx";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const ADDRESS = { grimoireId: STREAK_GRIMOIRE.grimoire.id, number: 2 } as const;
const HOME: Parameters<typeof inboxTasks>[0] = {
  streaks: [STREAK_GRIMOIRE],
  oneOffs: [],
  snoozes: [],
  usualPlaces: [],
};
const MOVES: readonly MoveGrimoire[] = [
  {
    ...STREAK_GRIMOIRE.grimoire,
    active: true,
    sharing: { kind: "private" },
    nextTaskNumber: 4,
    passages: [STREAK_PASSAGE],
  },
];
const AWAKE = inboxTasks(HOME);
const TWO_AWAKE = inboxTasks({ ...HOME, oneOffs: [FERN] });
const TWO_SNOOZED = inboxTasks({
  ...HOME,
  oneOffs: [FERN],
  snoozes: [ADDRESS, { grimoireId: FERN.grimoire.id, number: FERN.taskNumber }],
});

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function checkbox(text: string): Locator {
  return page.getByRole(
    ...named("checkbox", t("passages.toggle", { text, checkedOff: "false" })),
  );
}

function row(text: string): Locator {
  return page.getByRole("listitem").filter({ hasText: text });
}

function editButton(text: string): Locator {
  return button(t("taskEdit.edit", { label: t("taskWords.editTask"), text }));
}

function closeNotification(): Locator {
  return button(t("site.closeNotification"));
}

function sketch(): Locator {
  return checkbox(SKETCH);
}

describe("the Inbox on Home", () => {
  test("snoozing a task hides it at once, and Undo ends the snooze", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(<HomeInbox tasks={AWAKE} moveGrimoires={MOVES} />);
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
      await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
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
    await renderInSite(<HomeInbox tasks={TWO_SNOOZED} moveGrimoires={MOVES} />);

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
    await renderInSite(<HomeInbox tasks={[]} moveGrimoires={MOVES} />);

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();
    await expect
      .element(button(t("inbox.unsnoozeAll")))
      .not.toBeInTheDocument();
  });

  test("a snooze that can't be saved says so and keeps the task", async () => {
    vi.mocked(changeSnoozesAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await renderInSite(<HomeInbox tasks={AWAKE} moveGrimoires={MOVES} />);
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("inbox.failed"));
    await expect.element(sketch()).toBeVisible();
  });

  test("a snooze that fails after the user leaves says so on the next page", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    const { rerender } = await renderInSite(
      <HomeInbox tasks={AWAKE} moveGrimoires={MOVES} />,
    );
    await button(t("inbox.snoozeTask", { text: SKETCH })).click();
    await snooze.called;
    usePathname.mockReturnValue("/timer");
    await rerender(<main />);

    snooze.answer({ kind: "problem", text: t("inbox.failed") });

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("inbox.failed"));
  });

  test("checking off a recurring task marks it done today and moves the focus to the next checkbox, without a notification", async () => {
    const mark = holdAction(vi.mocked(markTaskPeriodAction));
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    await sketch().click();

    await expect.element(checkbox(FERN.text)).toHaveFocus();
    await expect(mark.called).resolves.toStrictEqual([
      { ...ADDRESS, date: STREAK_GRIMOIRE.history.today, done: true },
    ]);

    mark.answer(savedWithHistory(ADDRESS.grimoireId, STREAK_PASSAGE.id, 1));

    // The held change ends when its task shows again, as the test's tasks never change.
    await expect.element(sketch()).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("only a recurring task shows the repeat icon and how often it repeats, and each names its grimoire and passage", async () => {
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    const repeats = named("img", t("cadence.daily.repeats"));
    const place = t("home.passageName", {
      grimoire: STREAK_GRIMOIRE.grimoire.name,
      passage: STREAK_PASSAGE.name,
    });

    await expect
      .element(row(SKETCH).getByRole(...repeats))
      .toHaveTextContent(t("cadence.daily.label"));
    await expect
      .element(row(FERN.text).getByRole(...repeats))
      .not.toBeInTheDocument();
    await expect
      .element(row(FERN.text).getByRole(...named("link", place)))
      .toHaveAttribute(
        "href",
        grimoirePath(STREAK_GRIMOIRE.grimoire.id, STREAK_PASSAGE.id),
      );
  });

  test("every control in a row is large enough to tap", async () => {
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });

  test("selecting a task's text edits it in its own passage", async () => {
    const edit = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    await editButton(FERN.text).click();
    const dialog = page.getByRole(...named("dialog", t("taskWords.editTask")));
    await dialog
      .getByRole(...named("textbox", t("taskWords.task")))
      .fill("Water the fern");
    await dialog.getByRole(...named("button", t("passages.saveEdit"))).click();

    await expect(edit.called).resolves.toStrictEqual([
      {
        grimoireId: FERN.grimoire.id,
        passageId: FERN.passage.id,
        change: expect.objectContaining({
          id: FERN.id,
          text: "Water the fern",
        }),
      },
    ]);

    edit.answer(savedWithHistory(FERN.grimoire.id, FERN.passage.id, 1));

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(editButton(FERN.text)).toHaveFocus();
  });

  test.for([
    {
      action: "split",
      item: t("taskWords.split.title"),
      title: t("taskWords.split.title"),
    },
    {
      action: "move",
      item: t("taskWords.move.menu"),
      title: t("taskWords.move.title"),
    },
  ])(
    "a task's menu opens the dialog to $action it",
    async ({ item, title }) => {
      await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
      const menu = button(t("passages.actions", { text: FERN.text }));
      await menu.click();
      await page.getByRole(...named("menuitem", item)).click();

      await expect
        .element(page.getByRole(...named("dialog", title)))
        .toBeVisible();

      await userEvent.keyboard("{Escape}");

      await expect.element(menu).toHaveFocus();
    },
  );

  test("a task's menu can remove it", async () => {
    const remove = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    await button(t("passages.actions", { text: FERN.text })).click();
    await page
      .getByRole(...named("menuitem", t("taskWords.removeTask")))
      .click();

    await expect(remove.called).resolves.toStrictEqual([
      {
        grimoireId: FERN.grimoire.id,
        passageId: FERN.passage.id,
        change: { kind: "remove", id: FERN.id },
      },
    ]);

    remove.answer(savedWithHistory(FERN.grimoire.id, FERN.passage.id, 1));
  });

  test("clicking a task's text doesn't check it off", async () => {
    await renderInSite(<HomeInbox tasks={AWAKE} moveGrimoires={MOVES} />);
    await page.getByText(SKETCH, { exact: true }).click();

    await expect
      .element(page.getByRole(...named("dialog", t("taskWords.editTask"))))
      .toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(sketch()).toBeVisible();
    expect(markTaskPeriodAction).not.toHaveBeenCalled();
  });

  test("checking off a one-off task takes it from the Inbox and moves the focus to the other checkbox, without a notification", async () => {
    const { id, grimoire, text } = FERN;
    const passageId = FERN.passage.id;
    const passage = { grimoireId: grimoire.id, passageId };
    const check = holdAction(vi.mocked(changeTaskAction));
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    const fern = checkbox(text);
    await fern.click();

    await expect.element(fern).not.toBeInTheDocument();
    await expect.element(sketch()).toHaveFocus();
    await expect(check.called).resolves.toStrictEqual([
      { ...passage, change: { kind: "check", id, checkedOff: true } },
    ]);

    check.answer(savedWithHistory(grimoire.id, passageId, 1));

    await expect.element(fern).toBeVisible();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("a check-off that can't be saved says so and keeps the task", async () => {
    vi.mocked(changeTaskAction).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    await renderInSite(<HomeInbox tasks={TWO_AWAKE} moveGrimoires={MOVES} />);
    await checkbox(FERN.text).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("passages.changeFailed"));
    await expect.element(checkbox(FERN.text)).toBeVisible();
  });
});
