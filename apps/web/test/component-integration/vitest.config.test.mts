// @vitest-environment node
// An .mts file, as vitest.config.mts is: tsc reads it after the .ts files, so
// the browser matcher types vitest/node brings in don't replace the
// toHaveTextContent(RegExp) that test/component-integration/browser-matchers.d.ts gives the specs.
import { describe, expect, test } from "vitest";
import config from "../../vitest.ui-integration.config.mts";

// Each browser project's name, and the browsers that run its tests, with
// the files each runs when it runs fewer than the project's.
interface BrowserProject {
  name: string;
  browsers: { browser: string; include?: string[] | undefined }[];
}

function browserProjects(): BrowserProject[] {
  return (config.test?.projects ?? []).flatMap((project) => {
    if (typeof project !== "object" || !("test" in project)) {
      return [];
    }
    const { name, browser } = project.test ?? {};
    if (browser?.enabled !== true) {
      return [];
    }
    return [
      {
        name: String(name),
        browsers: (browser.instances ?? []).map(({ browser: b, include }) => ({
          browser: b,
          include,
        })),
      },
    ];
  });
}

describe("Vitest configuration", () => {
  // Firefox is the Kindle's only browser (apps/kindle/).
  test("every browser test runs in Chromium, and the same listed files in Firefox and WebKit", () => {
    const projects = browserProjects();
    const [ui, ...chromiumOnly] = projects;
    const [chromium, webkit, firefox] = ui?.browsers ?? [];

    expect(config.test?.projects).toHaveLength(projects.length);
    expect(projects.map(({ name }) => name)).toStrictEqual([
      "ui-integration",
      "ui-integration-America/New_York",
      "ui-integration-Asia/Tokyo",
      "ui-integration-touch",
    ]);
    expect(chromium).toStrictEqual({ browser: "chromium", include: undefined });
    expect(webkit?.browser).toBe("webkit");
    expect(firefox?.browser).toBe("firefox");
    expect(webkit?.include?.length).toBeGreaterThan(0);
    expect(firefox?.include).toStrictEqual(webkit?.include);
    expect(chromiumOnly.map(({ browsers }) => browsers)).toStrictEqual(
      chromiumOnly.map(() => [{ browser: "chromium", include: undefined }]),
    );
  });
});
