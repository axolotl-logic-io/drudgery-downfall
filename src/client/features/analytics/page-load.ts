import type { RoutePattern } from "@/domain/features/analytics/route-pattern.ts";
import { routePattern } from "@/shared/features/analytics/route-pattern.ts";

let current: string | undefined;

// One full load of the site in a tab. Moving between pages keeps it.
function pageLoadId(): string {
  current ??= crypto.randomUUID();
  return current;
}

// The page that the browser loaded, which someone may have left since.
function pageLoadRoute(): RoutePattern {
  const [load] = performance.getEntriesByType("navigation");
  const address = load?.name ?? location.href;
  return routePattern(new URL(address, location.href).pathname);
}

export { pageLoadId, pageLoadRoute };
