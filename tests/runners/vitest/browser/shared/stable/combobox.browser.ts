import { type Locator, page } from "vitest/browser";

async function chooseOption(field: Locator, label: string): Promise<void> {
  await field.click();
  await field.fill(label);
  const text = page.getByText(label);
  await page.getByRole("option").filter({ has: text }).click();
}

export { chooseOption };
