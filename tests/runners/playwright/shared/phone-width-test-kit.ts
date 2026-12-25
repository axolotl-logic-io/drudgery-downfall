import { type BrowserContext, expect, type Page } from "@playwright/test";
import { settled } from "#tests/runners/playwright/shared/stable/playwright.ts";
import {
  NARROWEST_VIEWPORT,
  sidewaysScrolls,
} from "#tests/shared/sideways-scroll-test-kit.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";

async function sidewaysScrollsOf(page: Page): Promise<string[]> {
  await settled(page);
  return await page.evaluate(sidewaysScrolls);
}

async function phoneFaultsOf(page: Page): Promise<string[]> {
  const scrolls = await sidewaysScrollsOf(page);
  const wrappedTabs = await page.getByRole("tablist").evaluateAll((rows) =>
    rows
      .filter((row) => {
        const [first, ...rest] = [...row.children].map((tab) =>
          tab.getBoundingClientRect(),
        );
        return (
          first !== undefined &&
          rest.some((tab) => tab.top > first.top + first.height / 2)
        );
      })
      .map((row) => `tabs wrap in ${row.getAttribute("aria-label")}`),
  );
  return [...scrolls, ...wrappedTabs, ...(await page.evaluate(smallTargets))];
}

async function expectPhoneWidth(
  context: BrowserContext,
  { hasScripts }: { readonly hasScripts: boolean },
): Promise<void> {
  const pages = context.pages().filter((page) => page.url() !== "about:blank");
  const scrolls = await Promise.all(
    pages.map(async (page) => {
      await page.setViewportSize(NARROWEST_VIEWPORT);
      if (hasScripts) {
        return await sidewaysScrollsOf(page);
      }
      return await page.evaluate(sidewaysScrolls);
    }),
  );
  expect(
    scrolls.flat(),
    `what scrolls sideways on a phone ${NARROWEST_VIEWPORT.width} px wide`,
  ).toStrictEqual([]);
}

export { expectPhoneWidth, phoneFaultsOf };
