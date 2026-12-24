import {
  devices,
  expect,
  type JSHandle,
  type Locator,
  type Page,
} from "@playwright/test";
import { z } from "zod";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  PAGE_CHANGES,
  seedPageChange,
} from "#tests/runners/playwright/shared/page-changes-test-kit.ts";
import {
  click,
  whenHydrated,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { nextRenderingUpdate } from "#tests/shared/stable/in-page.ts";

// The largest shift allowed: a fraction of a pixel's move.
const MOST_SHIFT = 0.001;
// How much of a moved element a failure shows.
const SHOWN_LENGTH = 160;

// The phone's profile, without the browser type that a describe can't set.
const {
  viewport,
  deviceScaleFactor,
  isMobile,
  hasTouch,
  userAgent,
}: (typeof devices)[string] = devices["Pixel 7"];

const SHIFT = z.object({
  value: z.number(),
  hadRecentInput: z.boolean(),
  moved: z.array(z.string()),
});
type Shift = z.infer<typeof SHIFT>;

interface Recorder {
  readonly since: number;
  readonly entries: PerformanceEntry[];
  readonly observer: PerformanceObserver;
}

// Starts recording the page's layout shifts from now on.
async function recordShifts(page: Page): Promise<JSHandle<Recorder>> {
  return await page.evaluateHandle(() => {
    const entries: PerformanceEntry[] = [];
    const observer = new PerformanceObserver((list) => {
      entries.push(...list.getEntries());
    });
    observer.observe({ type: "layout-shift", buffered: true });
    return { since: performance.now(), entries, observer };
  });
}

// The shifts recorded so far, once the page has painted its last change.
async function recordedShifts(
  recorder: JSHandle<Recorder>,
): Promise<readonly Shift[]> {
  const shifts: unknown = await recorder.evaluate(
    ({ since, entries, observer }, shownLength) => {
      entries.push(...observer.takeRecords());
      observer.disconnect();
      interface LayoutShift extends PerformanceEntry {
        readonly value: number;
        readonly hadRecentInput: boolean;
        readonly sources: readonly {
          readonly node: Node | null;
          readonly previousRect: DOMRectReadOnly;
          readonly currentRect: DOMRectReadOnly;
        }[];
      }
      function isShift(entry: PerformanceEntry): entry is LayoutShift {
        return entry.entryType === "layout-shift";
      }
      function box({ x, y, width, height }: DOMRectReadOnly): string {
        return `${x},${y} ${width}×${height}`;
      }
      function shown({
        node,
        previousRect,
        currentRect,
      }: LayoutShift["sources"][number]): string {
        let what = node?.textContent?.slice(0, shownLength) ?? "(gone)";
        if (node instanceof Element) {
          what = node.outerHTML.slice(0, shownLength);
        }
        return `${box(previousRect)} to ${box(currentRect)}: ${what}`;
      }
      return entries
        .filter(isShift)
        .filter(({ startTime }) => startTime >= since)
        .map(({ value, hadRecentInput, sources }) => ({
          value,
          hadRecentInput,
          moved: sources.map(shown),
        }));
    },
    SHOWN_LENGTH,
  );
  return z.array(SHIFT).parse(shifts);
}

// Resolves once every request the page started since this call has
// finished, so the server's answer to an action has landed.
function requestsSettle(page: Page): () => Promise<void> {
  const open = new Set<unknown>();
  let settled = Promise.withResolvers<void>();
  settled.resolve();
  function opened(request: unknown): void {
    if (open.size === 0) {
      settled = Promise.withResolvers<void>();
    }
    open.add(request);
  }
  function closed(request: unknown): void {
    open.delete(request);
    if (open.size === 0) {
      settled.resolve();
    }
  }
  page.on("request", opened);
  page.on("requestfinished", closed);
  page.on("requestfailed", closed);
  return async (): Promise<void> => {
    await settled.promise;
    page.off("request", opened);
    page.off("requestfinished", closed);
    page.off("requestfailed", closed);
  };
}

// Clicks target and records the layout shifts until shown has happened and
// the page's requests have settled.
async function shiftsOf(
  page: Page,
  target: Locator,
  shown: () => Promise<void>,
): Promise<readonly Shift[]> {
  await whenHydrated(target);
  await expect(target).toBeEnabled();
  const recorder = await recordShifts(page);
  const settle = requestsSettle(page);
  await click(target, { state: "pending" });
  await shown();
  await settle();
  await page.evaluate(nextRenderingUpdate);
  return (await recordedShifts(recorder)).filter(
    ({ value }) => value > MOST_SHIFT,
  );
}

test.describe("checking off a task on Home", () => {
  test.use({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent });

  test("moves nothing on the page on a phone", async ({
    page,
    account,
    testData,
  }) => {
    const action = "check-off-task";
    const path = await seedPageChange(action, testData, account);
    await logIn(page, account, path);
    const { [action]: scenario } = PAGE_CHANGES;
    const { target, outcome } = await scenario.prepare(page);

    expect(await shiftsOf(page, target, outcome)).toStrictEqual([]);
  });
});
