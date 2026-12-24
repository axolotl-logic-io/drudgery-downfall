import { type Locator, page } from "vitest/browser";

async function chooseOption(field: Locator, label: string): Promise<void> {
  await field.click();
  await field.fill(label);
  // An option's name also holds its description, if it has one.
  const text = page.getByText(label, { exact: true });
  await page.getByRole("option").filter({ has: text }).click();
}

export { chooseOption };
