import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import {
  ActionDialog,
  ChangeDialog,
} from "#tests/runners/vitest/browser/global/use-form-dialog-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { named } from "#tests/shared/stable/named.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

const OPEN = "Rename";
const CLOSE = "Close";
const SAVE = "Save";
const LABELS = { open: OPEN, close: CLOSE, save: SAVE };
const REFUSED = "That name is taken.";

const sendAction = vi.fn<() => Promise<ActionResult>>();
const sendChange = vi.fn<(refuse: (text: string) => void) => Promise<boolean>>();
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
    refuses: (): void => {
      sendAction.mockResolvedValue({ kind: "problem", text: REFUSED });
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
    refuses: (): void => {
      sendChange.mockImplementation((refuse) => {
        refuse(REFUSED);
        return Promise.resolve(false);
      });
    },
  },
] as const;

beforeEach(() => {
  sendAction.mockReset();
  sendChange.mockReset();
  reset.mockReset();
});

describe.for(KINDS)("a dialog that sends $kind", ({ dialog, sent, saves, refuses }) => {
  test("stays open and sends once until it saves, then closes", async () => {
    const saving = Promise.withResolvers<void>();
    saves(saving.promise);
    await render(dialog);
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

  test("shows a problem, and forgets it when it opens again", async () => {
    refuses();
    await render(dialog);
    await button(OPEN).click();
    await button(SAVE).click();

    await expect.element(page.getByText(REFUSED)).toBeVisible();

    await button(CLOSE).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await button(OPEN).click();

    await expect.element(button(SAVE)).toBeVisible();
    await expect.element(page.getByText(REFUSED)).not.toBeInTheDocument();
    expect(reset).toHaveBeenCalledTimes(2);
  });
});
