import type { Route } from "next";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";

/** The address of a page with its site, or an empty string until the browser knows the site. */
function useFullUrl(path: Route): string {
  const hydrated = useIsHydrated();
  return hydrated ? new URL(path, globalThis.location.origin).href : "";
}

export { useFullUrl };
