import { expect, type Locator, test } from "@playwright/test";
import { click } from "./stable/playwright.ts";

// Opens dialog with its trigger, as the test step called name.
async function openDialog(
  name: string,
  trigger: Locator,
  dialog: Locator,
): Promise<Locator> {
  return await test.step(name, async () => {
    await click(trigger);
    await expect(dialog).toBeVisible();
    return dialog;
  });
}

export { openDialog };
