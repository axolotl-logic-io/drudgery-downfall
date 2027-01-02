import type { JSX } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  button,
  homeInbox,
  ONE_SNOOZED,
  TWO_AWAKE,
} from "#tests/runners/vitest/browser/shared/inbox-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { SiteWrapper } from "#tests/runners/vitest/browser/shared/site-wrapper-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  settled,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { FERN, SKETCH } from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { FormExample, NotificationExample, RequestExample } from "./notification-test-kit.tsx";

const SAVE = "Save task";
const SAVED = "Task added.";
const OTHER = "Pin task";

const EXAMPLE: JSX.Element = (
  <NotificationExample
    saveLabel={SAVE}
    saved={SAVED}
    undone="Task removed."
    undoLabel="Undo"
    following="Following content"
  />
);

function snoozeFern(): Locator {
  return button(t("inbox.snoozeTask", { text: FERN.text }));
}

function unsnoozeLink(): Locator {
  return button(t("inbox.unsnoozeItems", { count: 1 }));
}

function undo(): Locator {
  return button(t("passages.undo"));
}

// A phone has Snooze in the menu of each item.
beforeEach(async () => {
  await setViewport(LAPTOP_VIEWPORT);
});

describe("a notification when the next action starts", () => {
  test.for([
    ["a request", RequestExample],
    ["a form", FormExample],
  ] as const)("closes for %s from elsewhere on the page, before the answer", async ([, Other]) => {
    const send = vi.fn<() => Promise<ActionResult>>();
    const other = holdAction(send);
    await renderInSite(
      <>
        {EXAMPLE}
        <Other label={OTHER} send={send} />
      </>,
    );
    await button(SAVE).click();

    await expect.element(page.getByText(SAVED)).toBeVisible();

    await button(OTHER).click();
    await other.called;

    await expect.element(page.getByText(SAVED)).not.toBeInTheDocument();

    other.answer({ kind: "saved" });
  });

  test("unsnoozing closes the snooze's Undo", async () => {
    vi.mocked(changeSnoozesAction).mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(homeInbox(ONE_SNOOZED));
    await snoozeFern().click();

    await expect.element(undo()).toBeVisible();

    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await unsnoozeLink().click();
    await unsnooze.called;

    await expect.element(undo()).not.toBeInTheDocument();

    unsnooze.answer({ kind: "saved" });
  });

  test("a snooze that is saved after the unsnooze starts offers no Undo", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(ONE_SNOOZED));
    await snoozeFern().click();
    await snooze.called;
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await button(t("inbox.unsnoozeAll")).click();
    await unsnooze.called;

    snooze.answer({ kind: "saved" });
    unsnooze.answer({ kind: "saved" });
    await settled();

    await expect.element(unsnoozeLink()).toBeEnabled();
    await expect.element(undo()).not.toBeInTheDocument();
  });

  test("a snooze that fails after the unsnooze starts still says so", async () => {
    const snooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderInSite(homeInbox(ONE_SNOOZED));
    await snoozeFern().click();
    await snooze.called;
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await button(t("inbox.unsnoozeAll")).click();
    await unsnooze.called;

    snooze.answer({ kind: "problem" });
    unsnooze.answer({ kind: "saved" });

    await expect.element(page.getByRole("alert")).toHaveTextContent(t("inbox.failed"));
  });

  test("selecting Undo replaces its notification, and closing the answer returns the focus to the page", async () => {
    vi.mocked(changeSnoozesAction)
      .mockResolvedValueOnce({ kind: "saved" })
      .mockResolvedValueOnce({ kind: "saved" });
    await renderInSite(homeInbox(TWO_AWAKE));
    await snoozeFern().click();
    const next = button(t("inbox.snoozeTask", { text: SKETCH }));

    await expect.element(next).toHaveFocus();

    await undo().click();

    await expect.element(page.getByText(t("inbox.unsnoozed", { text: FERN.text }))).toBeVisible();

    await button(t("site.closeNotification")).click();

    await expect.element(next).toHaveFocus();
  });
});

describe("a form that was sent before JavaScript loaded", () => {
  const REFUSED = "The task couldn’t be added.";
  const problem = { kind: "problem", text: REFUSED } as const;

  test("shows the site's answer in the page that the server renders", () => {
    const html = renderToString(
      <SiteWrapper>
        <FormExample label={OTHER} send={vi.fn<() => Promise<ActionResult>>()} served={problem} />
      </SiteWrapper>,
    );

    expect(html).toContain(REFUSED);
  });

  test("replaces that answer with a notification when it fails again", async () => {
    await renderInSite(
      <FormExample label={OTHER} send={() => Promise.resolve(problem)} served={problem} />,
    );

    await expect.element(page.getByRole("alert")).toHaveTextContent(REFUSED);
    await expect.element(button(t("site.closeNotification"))).not.toBeInTheDocument();

    await button(OTHER).click();

    await expect.element(button(t("site.closeNotification"))).toBeVisible();
    expect(page.getByText(REFUSED).elements()).toHaveLength(1);
  });
});
