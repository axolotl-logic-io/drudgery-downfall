// The zoned browser projects run this file in New York and in Tokyo.

import type { ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { LocalTime } from "@/components/base/local-time.tsx";
import { formatTime } from "@/components/base/time-format.ts";

// 20:16 on October 12 in New York (EDT), October 13 in UTC, and 9:16 the next
// morning in Tokyo: the release sweep's grimoire, which showed "12:16 AM".
const INSTANT = new Date("2026-10-13T00:16:00Z");

// The instant's day in each zone.
const DAY_BY_ZONE: Readonly<Record<string, string>> = {
  "America/New_York": "Oct 12, 2026",
  "Asia/Tokyo": "Oct 13, 2026",
};

// The browser's zone, which the Vitest project running this file set.
function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// The instant's day in the browser's zone; fails unless it is one of the zones
// the test knows.
function zoneDay(): string {
  const zone = browserZone();
  const day = DAY_BY_ZONE[zone];
  if (day === undefined) {
    throw new Error(
      `The browser is in ${zone}, not one of ${Object.keys(DAY_BY_ZONE).join(", ")}: run this file through a browser-<zone> project`,
    );
  }
  return day;
}

// A time as the server's HTML held it: whether it was hidden, and its text.
interface ServerTime {
  readonly hidden: boolean;
  readonly text: string | null;
}

// The server's time, as its HTML held it before hydrating, and what
// hydrating reported: React's recoverable errors, such as a hydration
// mismatch, and every console error.
interface Hydration {
  readonly serverTime: ServerTime | undefined;
  readonly recoverableErrors: unknown[];
  readonly consoleErrors: unknown[][];
}

// The first time in element, if it holds one.
function readTime(): ServerTime | undefined {
  const time = page.getByRole("time", { includeHidden: true }).query();
  if (time === null) {
    return undefined;
  }
  return {
    hidden: getComputedStyle(time).visibility === "hidden",
    text: time.textContent,
  };
}

let root: Root | undefined;
let container: HTMLElement | undefined;

// Renders tree on the server, puts its HTML on the page, and hydrates it,
// as a page's first load does.
function serverRenderThenHydrate(tree: ReactNode): Hydration {
  const recoverableErrors: unknown[] = [];
  const consoleErrors: unknown[][] = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args);
  });
  container = document.createElement("div");
  container.innerHTML = renderToString(tree);
  // Read before hydrating, which changes the element in place.
  document.body.append(container);
  const serverTime = readTime();
  root = hydrateRoot(container, tree, {
    onRecoverableError: (error: unknown): void => {
      recoverableErrors.push(error);
    },
  });
  return { serverTime, recoverableErrors, consoleErrors };
}

// The day the server renders: unseen and in UTC, not in the browser's zone,
// which it cannot know, so the HTML is the same in every zone.
const HIDDEN_SERVER_DAY: ServerTime = {
  hidden: true,
  text: formatTime(INSTANT, "day", "UTC"),
};

// Everything hydrating reported, recoverable errors first.
function hydrationErrors({
  recoverableErrors,
  consoleErrors,
}: Hydration): readonly unknown[] {
  return [...recoverableErrors, ...consoleErrors];
}

describe("a local time", () => {
  afterEach(() => {
    root?.unmount();
    container?.remove();
    root = undefined;
    container = undefined;
    vi.restoreAllMocks();
  });

  test(`shows its day in the browser's zone, ${browserZone()}`, async () => {
    const hydration = serverRenderThenHydrate(
      <LocalTime dateTime={INSTANT} detail="day" />,
    );

    expect(hydration.serverTime).toStrictEqual(HIDDEN_SERVER_DAY);
    await expect.element(page.getByRole("time")).toHaveTextContent(zoneDay());
    expect(hydrationErrors(hydration)).toStrictEqual([]);
  });
});
