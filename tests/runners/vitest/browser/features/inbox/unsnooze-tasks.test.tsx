import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  button,
  checkbox,
  homeInbox,
  ONE_SNOOZED,
  sketch,
  TWO_AWAKE,
  TWO_SNOOZED,
} from "#tests/runners/vitest/browser/shared/inbox-test-kit.tsx";
import { FIRST_STEP } from "#tests/runners/vitest/browser/shared/no-goals-text.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { FERN } from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";

function unsnoozeLink(count: number): Locator {
  return button(t("inbox.unsnoozeItems", { count }));
}

function closeNotification(): Locator {
  return button(t("site.closeNotification"));
}

// A phone has Snooze in the menu of each item.
beforeEach(async () => {
  await setViewport(LAPTOP_VIEWPORT);
});

describe("ending the snoozes in the Inbox", () => {
  test("selecting Unsnooze all in the empty Inbox brings the tasks back, and moves the focus to the first, without a notification", async () => {
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(TWO_SNOOZED));

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();

    await button(t("inbox.unsnoozeAll")).click();

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect.element(sketch()).toHaveFocus();
    await expect(unsnooze.called).resolves.toStrictEqual([{ kind: "unsnooze-all" }]);

    unsnooze.answer({ kind: "saved" });

    // The held change ends when its tasks are snoozed again, as the test's tasks never change.
    await expect.element(unsnoozeLink(2)).toBeEnabled();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("selecting Unsnooze all works the same without an active goal", async () => {
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(TWO_SNOOZED, []));

    await expect.element(page.getByText(FIRST_STEP, { exact: false })).toBeVisible();

    await button(t("inbox.unsnoozeAll")).click();

    await expect.element(checkbox(FERN.text)).toBeVisible();
    await expect(unsnooze.called).resolves.toStrictEqual([{ kind: "unsnooze-all" }]);

    unsnooze.answer({ kind: "saved" });
  });

  test("the header's link counts the snoozed tasks, brings them back, and moves the focus to the first task, without a notification", async () => {
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(ONE_SNOOZED));

    await expect.element(sketch()).not.toBeInTheDocument();

    await unsnoozeLink(1).click();

    await expect.element(sketch()).toHaveFocus();
    await expect.element(unsnoozeLink(0)).not.toBeInTheDocument();
    await expect(unsnooze.called).resolves.toStrictEqual([{ kind: "unsnooze-all" }]);

    unsnooze.answer({ kind: "saved" });

    // The held change ends when its tasks are snoozed again, as the test's tasks never change.
    await expect.element(unsnoozeLink(1)).toBeEnabled();
    await expect.element(closeNotification()).not.toBeInTheDocument();
  });

  test("an Unsnooze that can't be saved says so and keeps the tasks snoozed", async () => {
    vi.mocked(changeSnoozesAction).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await renderInSite(homeInbox(ONE_SNOOZED));
    await unsnoozeLink(1).click();

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("inbox.failed"));
    await expect.element(unsnoozeLink(1)).toBeEnabled();
  });

  test("snoozing a task adds it to the header's link at once", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(ONE_SNOOZED));
    await button(t("inbox.snoozeTask", { text: FERN.text })).click();

    await expect.element(unsnoozeLink(2)).toBeVisible();

    snooze.answer({ kind: "saved" });
  });

  test("the header has no link when nothing is snoozed", async () => {
    await renderInSite(homeInbox(TWO_AWAKE));

    await expect.element(sketch()).toBeVisible();
    await expect.element(unsnoozeLink(0)).not.toBeInTheDocument();
  });

  test("an Inbox with nothing snoozed offers no Unsnooze all", async () => {
    await renderInSite(homeInbox([]));

    await expect.element(page.getByText(t("inbox.empty"))).toBeVisible();
    await expect.element(button(t("inbox.unsnoozeAll"))).not.toBeInTheDocument();
  });
});
