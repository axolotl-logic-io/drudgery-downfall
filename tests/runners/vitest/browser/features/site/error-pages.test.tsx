import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import HeaderError from "@/app/@header/error.tsx";
import { PageError } from "@/components/features/site/page-error.tsx";
import { AppError } from "@/util/shared/app-error.ts";

test("a page whose query failed doesn't say that changes were lost", async () => {
  await render(
    <PageError
      error={new AppError("database-query-failed")}
      onRetry={vi.fn()}
    />,
  );

  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent(t("problems.queryFailed"));
});

describe("a header that failed", () => {
  test("links only to pages that anyone can open", async () => {
    await render(
      <HeaderError error={new Error("Unexpected failure")} retry={vi.fn()} />,
    );
    await sitePanel.open();
    const links = sitePanel.dialog().getByRole("link");

    await expect
      .poll(() => links.elements().map((link) => link.textContent))
      .toStrictEqual([
        t("home.heading"),
        t("timer.heading"),
        t("credits.heading"),
      ]);
  });

  test("tries again", async () => {
    const retry = vi.fn();
    await render(
      <HeaderError error={new Error("Unexpected failure")} retry={retry} />,
    );
    await page.getByRole(...named("button", t("problems.retry"))).click();

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
