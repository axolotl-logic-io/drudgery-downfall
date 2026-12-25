import { globSync } from "node:fs";
import { join } from "node:path";

function sitePages(testFolder: string): string[] {
  return globSync("**/page.tsx", { cwd: join(testFolder, "../../../src/app") });
}

export { sitePages };
