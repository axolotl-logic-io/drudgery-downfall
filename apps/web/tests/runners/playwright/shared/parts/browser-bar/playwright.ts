import type { Page } from "@playwright/test";

// The colour the page gives the browser's bar: its first theme-color tag that
// applies to the device. The tags are in <head>, so they have no role to find
// them by.
async function color(page: Page): Promise<string | undefined> {
  return await page
    .locator('meta[name="theme-color"]')
    .evaluateAll(
      (tags) =>
        tags
          .filter((tag) => tag instanceof HTMLMetaElement)
          .find(({ media }) => globalThis.matchMedia(media).matches)?.content,
    );
}

const browserBar: { readonly color: typeof color } = { color };

export { browserBar };
