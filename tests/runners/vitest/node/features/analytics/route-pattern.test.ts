import { describe, expect, test } from "vitest";
import {
  OTHER_ROUTE,
  ROUTE_PATTERNS,
} from "@/constants/features/analytics/route-patterns.ts";
import { routePattern } from "@/util/features/analytics/route-pattern.ts";

const FOLDER_WITHOUT_ADDRESS = /^[(@]/u;

function patternOf(file: string): string {
  const segments = file
    .split("/")
    .slice(0, -1)
    .filter((segment) => !FOLDER_WITHOUT_ADDRESS.test(segment));
  return `/${segments.join("/")}`;
}

describe(routePattern, () => {
  test.each([
    ["/", "/"],
    [
      "/grimoires/11111111-1111-4111-8111-111111111111",
      "/grimoires/[grimoireId]",
    ],
    ["/grimoires/", "/grimoires"],
    ["/login/link?token=secret", "/login/link"],
    ["/timer/setup", "/timer/setup"],
    ["/someone@example.test", OTHER_ROUTE],
    ["/grimoires/one/two", OTHER_ROUTE],
  ])("turns %j into %j", (path, pattern) => {
    expect(routePattern(path)).toBe(pattern);
  });

  // A catch-all only shows the page for a missing address.
  test("knows every page and route on the site", () => {
    const files = Object.keys(
      import.meta.glob([
        "/src/app/**/{page.tsx,route.ts}",
        "!/src/app/**/\\[...*/**",
      ]),
    ).map((path) => path.replace("/src/app/", ""));

    expect(files.length).toBeGreaterThan(0);

    const known: readonly string[] = ROUTE_PATTERNS;
    const missing = files
      .map(patternOf)
      .filter((pattern) => !known.includes(pattern));

    expect(missing).toStrictEqual([]);
  });
});
