// @vitest-environment node
// An .mts file, as the vitest.config.mts it tests is.
import { describe, expect, test } from "vitest";
import config from "../../vitest.config.mts";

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

describe("the Vitest configuration", () => {
  test("every browser project runs in Chromium only", () => {
    const projects = browserProjects();

    expect(projects.map(({ name }) => name)).toStrictEqual([
      "ui-integration",
      "ui-integration-America/New_York",
      "ui-integration-Asia/Tokyo",
      "ui-integration-touch",
      "stories",
    ]);
    expect(projects.map(({ browsers }) => browsers)).toStrictEqual(
      projects.map(() => [{ browser: "chromium", include: undefined }]),
    );
  });
});
