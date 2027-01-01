import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  ActionDialog,
  ChangeDialog,
} from "#tests/runners/vitest/browser/global/use-form-dialog-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  boxOf,
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

const OPEN = "Rename";
const CLOSE = "Close";
const SAVE = "Save";
const LABELS = { open: OPEN, close: CLOSE, save: SAVE };
const REFUSED = "That name is taken.";

const sendAction = vi.fn<() => Promise<ActionResult>>();
const sendChange = vi.fn<() => Promise<boolean>>();
const reset = vi.fn<() => void>();

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

const KINDS = [
  {
    kind: "a Server Action",
    dialog: <ActionDialog labels={LABELS} onOpen={reset} send={sendAction} />,
    sent: sendAction,
    saves: (saved: Promise<void>): void => {
      sendAction.mockImplementation(async () => {
        await saved;
        return { kind: "saved" };
      });
    },
  },
  {
    kind: "another change",
    dialog: <ChangeDialog labels={LABELS} didSave={sendChange} onOpen={reset} />,
    sent: sendChange,
    saves: (saved: Promise<void>): void => {
      sendChange.mockImplementation(async () => {
        await saved;
        return true;
      });
    },
  },
] as const;

beforeEach(() => {
  sendAction.mockReset();
  sendChange.mockReset();
  reset.mockReset();
});

describe.for(KINDS)("a dialog that sends $kind", ({ dialog, sent, saves }) => {
  test("stays open and sends once until it saves, then closes", async () => {
    const saving = Promise.withResolvers<void>();
    saves(saving.promise);
    await renderInSite(dialog);
    await button(OPEN).click();
    await button(SAVE).click();

    await expect.element(button(CLOSE)).toBeDisabled();

    await button(SAVE).click();
    await userEvent.keyboard("{Escape}");

    expect(sent).toHaveBeenCalledTimes(1);
    await expect.element(page.getByRole("dialog")).toBeVisible();

    saving.resolve();

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("a problem in a dialog", () => {
  const problem = page.getByRole("dialog").getByRole("alert");

  beforeEach(async () => {
    await setViewport(PHONE_VIEWPORT);
    await renderInSite(<ActionDialog labels={LABELS} onOpen={reset} send={sendAction} />);
    await button(OPEN).click();
  });

  async function reopen(): Promise<void> {
    await button(CLOSE).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText(REFUSED)).not.toBeInTheDocument();
    await button(OPEN).click();
    await expect.element(button(SAVE)).toBeVisible();
  }

  test("is a notification in the dialog that moves nothing and goes with the dialog", async () => {
    sendAction.mockResolvedValue({ kind: "problem", text: REFUSED });
    const before = await boxOf(button(SAVE));
    await button(SAVE).click();

    await expect.element(problem).toHaveTextContent(REFUSED);
    await expect.element(button(SAVE)).toHaveFocus();

    await expect(boxOf(button(SAVE))).resolves.toStrictEqual(before);

    const notification = await boxOf(problem);

    expect(notification.top).toBeGreaterThanOrEqual(0);
    expect(notification.bottom).toBeLessThanOrEqual(before.top);

    await reopen();

    await expect.element(page.getByText(REFUSED)).not.toBeInTheDocument();
    expect(reset).toHaveBeenCalledTimes(2);
  });

  test("shows again when it happens again, also after the person closes it", async () => {
    sendAction.mockResolvedValue({ kind: "problem", text: REFUSED });
    await button(SAVE).click();
    await expect.element(problem).toHaveTextContent(REFUSED);

    await button(t("site.closeNotification")).click();

    await expect.element(problem).not.toBeInTheDocument();
    await expect.element(button(SAVE)).toHaveFocus();

    await button(SAVE).click();

    await expect.element(problem).toHaveTextContent(REFUSED);
  });

  test("stays at its field when it is about one, and is gone when the dialog opens again", async () => {
    sendAction.mockResolvedValue({ kind: "problem", text: REFUSED, field: "name" });
    await button(SAVE).click();

    await expect.element(page.getByText(REFUSED)).toBeVisible();
    await expect.element(problem).not.toBeInTheDocument();

    await reopen();

    await expect.element(page.getByText(REFUSED)).not.toBeInTheDocument();
  });
});
