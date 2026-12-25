import {
  expect,
  type Locator,
  type Page,
  type Response,
} from "@playwright/test";
import { settle } from "#tests/shared/stable/in-page.ts";
import { HYDRATED_ATTRIBUTE } from "@/hooks/shared/use-hydrated.ts";

interface OpenOptions {
  // Use server when testing HTML that never hydrates.
  readonly state?: "server";
  // Use commit for a blank document or when a test holds scripts.
  readonly waitUntil?: "commit";
  // The URL to wait for after a redirect.
  readonly destinationUrl?: string;
}

async function whenHydrated(page: Page): Promise<void> {
  await expect(page.locator(`html[${HYDRATED_ATTRIBUTE}]`)).toBeAttached();
}

// Waits until nothing on the page moves, for a test that measures positions.
async function settled(page: Page): Promise<void> {
  await page.evaluate(settle, {});
}

async function open(
  page: Page,
  path: string,
  options: OpenOptions = {},
): Promise<Response | null> {
  const { destinationUrl, state, ...navigation } = options;
  const response = await page.goto(path, navigation);
  if (destinationUrl !== undefined) {
    await page.waitForURL(destinationUrl);
  }
  if (state !== "server") {
    await whenHydrated(page);
  }
  return response;
}

async function click(target: Locator): Promise<void> {
  await target.click();
}

async function fill(target: Locator, text: string): Promise<void> {
  await target.fill(text);
  await expect(target).toHaveValue(text);
}

async function fillEditable(target: Locator, text: string): Promise<void> {
  await target.fill(text);
  await expect(target).toHaveText(text, { useInnerText: true });
}

async function check(target: Locator): Promise<void> {
  await target.setChecked(true);
}

async function select(
  target: Locator,
  choice: { readonly label: string },
): Promise<void> {
  if (
    (await target.evaluate(
      (element): boolean => element instanceof HTMLSelectElement,
    )) === true
  ) {
    await target.selectOption(choice);
    return;
  }
  await click(target);
  await fill(target, choice.label);
  // An option's name also holds its description, if it has one, which comes
  // after its label and may be the same as another option's label.
  const label = target
    .page()
    .getByText(choice.label, { exact: true })
    .and(target.page().locator(":first-child"));
  await click(target.page().getByRole("option").filter({ has: label }));
}

async function press(target: Locator | Page, key: string): Promise<void> {
  if ("page" in target) {
    await target.press(key);
  } else {
    await target.keyboard.press(key);
  }
}

async function revisit(
  page: Page,
  direction: "back" | "forward" | "reload",
): Promise<void> {
  if (direction === "back") {
    await page.goBack();
  } else if (direction === "forward") {
    await page.goForward();
  } else {
    await page.reload();
  }
  await whenHydrated(page);
}

export type { OpenOptions };
export {
  check,
  click,
  fill,
  fillEditable,
  open,
  press,
  revisit,
  select,
  settled,
};
