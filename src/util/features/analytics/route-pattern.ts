import {
  OTHER_ROUTE,
  ROUTE_PATTERNS,
} from "@/constants/features/analytics/route-patterns.ts";
import type { RoutePattern } from "@/domain/features/analytics/route-pattern.ts";

const AFTER_PATH = /[?#]/u;
const PARAMETER = /^\[.+\]$/u;

function segmentsOf(path: string): string[] {
  return path.split("/").filter((segment) => segment !== "");
}

function isMatch(pattern: string, path: readonly string[]): boolean {
  const segments = segmentsOf(pattern);
  return (
    segments.length === path.length &&
    segments.every(
      (segment, index) => PARAMETER.test(segment) || segment === path[index],
    )
  );
}

function routePattern(pathname: string): RoutePattern {
  const [path = ""] = pathname.split(AFTER_PATH, 1);
  const segments = segmentsOf(path);
  return (
    ROUTE_PATTERNS.find((pattern) => isMatch(pattern, segments)) ?? OTHER_ROUTE
  );
}

export { routePattern };
