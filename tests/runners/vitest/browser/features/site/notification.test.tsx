import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  boxOf,
  settled,
  setViewport,
  tabForward,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import type { useNotification } from "@/hooks/shared/use-notification.ts";
import { NotificationExample, Requester } from "./notification-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const SAVE = "Save task";
const SAVED = "Task added.";
const UNDONE = "Task removed.";
const UNDO = "Undo";
const FOLLOWING = "Following content";
const PROBLEM = "The task couldn’t be added.";

const EXAMPLE: JSX.Element = (
  <NotificationExample
    saveLabel={SAVE}
    saved={SAVED}
    undone={UNDONE}
    undoLabel={UNDO}
    following={FOLLOWING}
  />
);

describe("bottom notification", () => {
  beforeEach(async () => {
    await setViewport(NARROWEST_VIEWPORT);
  });

  test("keeps the page in place and offers Undo and dismissal", async () => {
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

  test("after the address changes, shows a late problem but no late confirmation", async () => {
    const requested =
      Promise.withResolvers<ReturnType<typeof useNotification>>();
    const requester = <Requester label={SAVE} onRequest={requested.resolve} />;
    const { rerender } = await render(requester);
    await page.getByRole(...named("button", SAVE)).click();
    const answer = await requested.promise;
    usePathname.mockReturnValue("/elsewhere");
    await rerender(requester);

    answer(SAVED);
    await settled();
    await expect.element(page.getByText(SAVED)).not.toBeInTheDocument();

    answer(PROBLEM, { error: true });
    await expect.element(page.getByText(PROBLEM)).toBeVisible();
  });
});
