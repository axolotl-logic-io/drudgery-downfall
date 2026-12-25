import { expect, type Page, test } from "@playwright/test";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

async function syncZoteroPassage(page: Page): Promise<void> {
  await test.step("syncing the Zotero List passage", async () => {
    const ready = page.getByRole(
      ...named("button", ZOTERO_COPY.list.sync, { disabled: false }),
    );
    const passageUrl = new URL(page.url());
    const [reply] = await Promise.all([
      page.waitForResponse(async (response) => {
        const request = response.request();
        const url = new URL(request.url());
        return (
          url.origin === passageUrl.origin &&
          url.pathname === passageUrl.pathname &&
          request.method() === "POST" &&
          (await request.headerValue("next-action")) !== null
        );
      }),
      click(ready),
    ]);
    expect(reply.ok(), "Zotero sync HTTP response").toBe(true);
    await ready.waitFor({ state: "visible" });
  });
}

export { syncZoteroPassage };
