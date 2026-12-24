import { globSync } from "node:fs";
import { join } from "node:path";

// Every page of the site, as its path under src/app. Playwright knows the
// test folder, and can't load a module that finds its own place, such as
// scripts/repository-root.mts.
function sitePages(testFolder: string): string[] {
  return globSync("**/page.tsx", { cwd: join(testFolder, "../../../src/app") });
}

export { sitePages };
