import { type BrowserContext, expect, type Page } from "@playwright/test";
import {
  NARROWEST_VIEWPORT,
  sidewaysScrolls,
} from "../../../shared/sideways-scroll-test-kit.ts";
import { settled } from "./stable/playwright.ts";

// What scrolls sideways on the page at its present size.
async function sidewaysScrollsOf(page: Page): Promise<string[]> {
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
        await settled(page);
      }
      return await sidewaysScrollsOf(page);
    }),
  );
  expect(
    scrolls.flat(),
    `what scrolls sideways on a phone ${NARROWEST_VIEWPORT.width} px wide`,
  ).toStrictEqual([]);
}

export { expectPhoneWidth, sidewaysScrollsOf };
