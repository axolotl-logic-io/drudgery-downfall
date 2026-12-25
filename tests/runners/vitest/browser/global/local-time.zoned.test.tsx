import type { ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { LocalTime } from "@/components/base/local-time.tsx";
import { formatTime } from "@/components/base/time-format.ts";

const INSTANT = new Date("2026-10-13T00:16:00Z");

const DAY_BY_ZONE: Readonly<Record<string, string>> = {
  "America/New_York": "Oct 12, 2026",
  "Asia/Tokyo": "Oct 13, 2026",
};

function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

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

interface ServerTime {
  readonly hidden: boolean;
  readonly text: string | null;
}

interface Hydration {
  readonly serverTime: ServerTime | undefined;
  readonly recoverableErrors: unknown[];
  readonly consoleErrors: unknown[][];
}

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

function serverRenderThenHydrate(tree: ReactNode): Hydration {
  const recoverableErrors: unknown[] = [];
  const consoleErrors: unknown[][] = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args);
  });
  container = document.createElement("div");
  container.innerHTML = renderToString(tree);
  document.body.append(container);
  const serverTime = readTime();
  root = hydrateRoot(container, tree, {
    onRecoverableError: (error: unknown): void => {
      recoverableErrors.push(error);
    },
  });
  return { serverTime, recoverableErrors, consoleErrors };
}

const HIDDEN_SERVER_DAY: ServerTime = {
  hidden: true,
  text: formatTime(INSTANT, "day", "UTC"),
};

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
