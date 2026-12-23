import {
  expect,
  type Locator,
  type Page,
  type Response,
} from "@playwright/test";
import { HYDRATED_ATTRIBUTE } from "@/hooks/shared/use-hydrated.ts";
import { type Box, boxOfNow as readBoxNow } from "./box.mts";
import {
  nextRenderingUpdate,
  waitForCondition as pollCondition,
  settle,
} from "./in-page.ts";

interface ActionOptions {
  // Use pending when the test holds a response or measures an intermediate
  // outcome. Use server when testing HTML that never hydrates.
  readonly state?: "pending" | "server";
}

interface OpenOptions extends ActionOptions {
  // Use commit for a blank document or when a test holds scripts.
  readonly waitUntil?: "commit";
  // The URL to wait for after a redirect.
  readonly destinationUrl?: string;
}

async function whenHydrated(target: Locator | Page): Promise<void> {
  const selector = `html[${HYDRATED_ATTRIBUTE}]`;
  let mark: Locator;
  if ("page" in target) {
    mark = target.page().locator(selector).locator(target);
  } else {
    mark = target.locator(selector);
  }
  await expect(mark).toBeAttached();
}

interface PageReadiness {
  readonly title?: string;
  readonly destination?: Locator;
}

// Next can delay swapping in the destination metadata after rendering its UI.
async function waitForTitle(page: Page, title: string): Promise<void> {
  await page.waitForFunction((expected) => document.title === expected, title);
}

async function settled(
  page: Page,
  readiness: PageReadiness = {},
): Promise<void> {
  if (readiness.destination !== undefined) {
    await readiness.destination.waitFor({ state: "visible" });
  }
  await page.evaluate(settle, {});
  if (readiness.title !== undefined) {
    await waitForTitle(page, readiness.title);
  }
}

async function act(
  target: Locator | Page,
  action: () => Promise<unknown>,
  state?: ActionOptions["state"],
): Promise<void> {
  if (state !== "server") {
    await whenHydrated(target);
  }
  await action();
  if (state === undefined) {
    if ("page" in target) {
      await settled(target.page());
    } else {
      await settled(target);
    }
  }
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
  if (state === undefined) {
    await settled(page);
  }
  return response;
}

async function click(
  target: Locator,
  options: Parameters<Locator["click"]>[0] & ActionOptions = {},
): Promise<void> {
  const { state, ...clickOptions } = options;
  await act(target, () => target.click(clickOptions), state);
}

async function fill(
  target: Locator,
  text: string,
  options: ActionOptions = {},
): Promise<void> {
  await act(target, () => target.fill(text), options.state);
  await expect(target).toHaveValue(text);
}

async function fillEditable(target: Locator, text: string): Promise<void> {
  await act(target, () => target.fill(text));
  await expect(target).toHaveText(text, { useInnerText: true });
}

async function check(target: Locator): Promise<void> {
  await act(target, () => target.setChecked(true));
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
    await act(target, () => target.selectOption(choice));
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
    await act(target, () => target.press(key));
  } else {
    await act(target, () => target.keyboard.press(key));
  }
}

async function focus(target: Locator): Promise<void> {
  await act(target, () => target.focus());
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
  await settled(page);
}

const boxOfNow: typeof readBoxNow = readBoxNow;

async function boxOf(target: Locator): Promise<Box> {
  await settled(target.page());
  return boxOfNow(target);
}

// Timed actions sample the outcome promptly enough to time it. Ordinary
// assertions use Playwright's web-first matchers and their retry intervals.
async function measureVisibility(
  target: Locator,
  expected: "visible" | "hidden",
  url?: RegExp,
): Promise<void> {
  const sampleInterval = 2;
  await expect
    .poll(
      (): Promise<boolean> => {
        if (url !== undefined && !url.test(target.page().url())) {
          return Promise.resolve(false);
        }
        if (expected === "hidden") {
          return target.isHidden();
        }
        return target.isVisible();
      },
      { intervals: [sampleInterval] },
    )
    .toBe(true);
}

// isMet runs in Node. Use page.evaluate inside it for observations
// that need the page. Sample again after the browser renders.
async function waitForCondition(
  page: Page,
  name: string,
  isMet: () => boolean | Promise<boolean>,
  limit: number,
): Promise<void> {
  await pollCondition(name, isMet, limit, () =>
    page.evaluate(nextRenderingUpdate),
  );
}

async function reduceMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(nextRenderingUpdate);
}

export type { OpenOptions, PageReadiness };
export {
  boxOf,
  check,
  click,
  fill,
  fillEditable,
  focus,
  measureVisibility,
  open,
  press,
  reduceMotion,
  revisit,
  select,
  settled,
  waitForCondition,
  whenHydrated,
};
