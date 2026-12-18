import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import {
  boxOf,
  NARROWEST_VIEWPORT,
  setViewport,
  tabForward,
} from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { usePathname } from "../router-test-kit.ts";
import { NotificationExample } from "./notification-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("../router-test-kit.ts"));

const SAVE = "Save spell";
const SAVED = "Spell added.";
const UNDONE = "Spell removed.";
const UNDO = "Undo";
const OPEN = "Open editor";
const CLOSE = "Close editor";
const COPY = "Copy";
const COPIED = "Copied.";
const FOLLOWING = "Following content";

const EXAMPLE: JSX.Element = (
  <NotificationExample
    saveLabel={SAVE}
    saved={SAVED}
    undone={UNDONE}
    undoLabel={UNDO}
    openLabel={OPEN}
    closeLabel={CLOSE}
    copyLabel={COPY}
    copied={COPIED}
    following={FOLLOWING}
  />
);

describe("bottom notification", () => {
  beforeEach(async () => {
    usePathname.mockReturnValue("/");
    await setViewport(NARROWEST_VIEWPORT);
  });

  test("keeps the page in place and offers Undo and dismissal", {
    tags: ["feedback-recovery"],
  }, async () => {
    await render(EXAMPLE);
    const following = page.getByText(FOLLOWING);
    const { top, left, width, height } = await boxOf(following);
    const save = page.getByRole(...named("button", SAVE));
    await tabForward();

    await expect.element(save).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    const status = page.getByRole("status");

    await expect.element(status).toHaveTextContent(SAVED);
    await expect(boxOf(following)).resolves.toMatchObject({
      top,
      left,
      width,
      height,
    });

    const message = await boxOf(status);

    expect(message.right).toBeLessThanOrEqual(NARROWEST_VIEWPORT.width);
    expect(message.bottom).toBeLessThanOrEqual(NARROWEST_VIEWPORT.height);

    await page.getByRole(...named("button", UNDO)).click();

    await expect.element(status).toHaveTextContent(UNDONE);

    await tabForward();

    await expect
      .element(page.getByRole(...named("button", SITE_COPY.closeNotification)))
      .toHaveFocus();

    await userEvent.keyboard("{Enter}");

    expect(status.query()).toBeNull();
    await expect.element(save).toHaveFocus();
  });

  test("shows results in the dialog that publishes them and clears on navigation", {
    tags: ["feedback-recovery"],
  }, async () => {
    const view = await render(EXAMPLE);
    await page.getByRole(...named("button", SAVE)).click();
    await page.getByRole(...named("button", OPEN)).click();

    const editor = page.getByRole(...named("dialog", OPEN));

    await expect.element(editor.getByRole("status")).not.toBeInTheDocument();

    await editor.getByRole(...named("button", COPY)).click();

    await expect.element(editor.getByRole("status")).toHaveTextContent(COPIED);

    await editor.getByRole(...named("button", CLOSE)).click();

    const status = page.getByRole("status");

    await expect.element(status).toHaveTextContent(COPIED);

    usePathname.mockReturnValue("/library");
    await view.rerender(
      <NotificationExample
        saveLabel={SAVE}
        saved={SAVED}
        undone={UNDONE}
        undoLabel={UNDO}
        openLabel={OPEN}
        closeLabel={CLOSE}
        copyLabel={COPY}
        copied={COPIED}
        following={FOLLOWING}
      />,
    );

    expect(status.query()).toBeNull();

    usePathname.mockReturnValue("/");
    await view.rerender(
      <NotificationExample
        saveLabel={SAVE}
        saved={SAVED}
        undone={UNDONE}
        undoLabel={UNDO}
        openLabel={OPEN}
        closeLabel={CLOSE}
        copyLabel={COPY}
        copied={COPIED}
        following={FOLLOWING}
      />,
    );

    expect(status.query()).toBeNull();
  });
});
