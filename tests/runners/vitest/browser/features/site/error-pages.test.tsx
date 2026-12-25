// What the site shows in place of a page, or its header, that failed.
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import HeaderError from "@/app/@header/error.tsx";
import { PageError } from "@/components/features/site/page-error.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { AppError } from "@/util/shared/app-error.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

test("a page whose query failed doesn't say that changes were lost", async () => {
  await render(
    <PageError
      error={new AppError("database-query-failed")}
      onRetry={vi.fn()}
    />,
  );

  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent(PROBLEMS_COPY.queryFailed);
});

describe("a header that failed", () => {
  test("links only to pages that anyone can open", async () => {
    await render(<HeaderError retry={vi.fn()} />);
    await sitePanel.open();
    const links = sitePanel.dialog().getByRole("link");

    await expect
      .poll(() => links.elements().map((link) => link.textContent))
      .toStrictEqual([
        HOME_COPY.headerLink,
        TIMER_COPY.panelLink,
        CREDITS_COPY.panelLink,
      ]);
  });

  test("tries again", async () => {
    const retry = vi.fn();
    await render(<HeaderError retry={retry} />);
    await page.getByRole(...named("button", PROBLEMS_COPY.retry)).click();

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
