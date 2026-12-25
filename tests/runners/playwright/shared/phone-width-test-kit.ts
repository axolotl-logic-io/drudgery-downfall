import { type BrowserContext, expect, type Page } from "@playwright/test";
import { settled } from "#tests/runners/playwright/shared/stable/playwright.ts";
import {
  NARROWEST_VIEWPORT,
  sidewaysScrolls,
} from "#tests/shared/sideways-scroll-test-kit.ts";

// What scrolls sideways on the page at its present size, once it is still.
async function sidewaysScrollsOf(page: Page): Promise<string[]> {
  await settled(page);
  return await page.evaluate(sidewaysScrolls);
}

// Narrows every page open in the browser to a phone's size, and checks that
// none scrolls sideways. A page without scripts has nothing to settle.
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

export { expectPhoneWidth, sidewaysScrollsOf };
