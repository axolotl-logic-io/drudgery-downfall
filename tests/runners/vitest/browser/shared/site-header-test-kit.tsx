import type { JSX } from "react";
import { HeaderAt } from "@/components/features/site/header-at.tsx";

// Render the header shared by the explicit @header routes and complete pages.
function siteHeaderAt(
  path: readonly string[],
  section?: string,
): Promise<JSX.Element> {
  return HeaderAt({ path, query: { section } });
}

export { siteHeaderAt };
