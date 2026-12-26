import type { Breadcrumb as SentryBreadcrumb } from "@sentry/browser";
import {
  ANALYTICS_PATH,
  BREADCRUMBS_MAX,
  ERRORS_PATH,
} from "@/constants/features/analytics/analytics.ts";
import { OTHER_ROUTE } from "@/constants/features/analytics/route-patterns.ts";
import type { Breadcrumb } from "@/domain/features/analytics/error-report.ts";
import type { RoutePattern } from "@/domain/features/analytics/route-pattern.ts";
import { routePattern } from "@/util/features/analytics/route-pattern.ts";
import { systemNow } from "@/util/shared/clock.ts";

const TRACKING_PATHS: ReadonlySet<string> = new Set([
  ANALYTICS_PATH,
  ERRORS_PATH,
]);

interface ErrorSteps {
  readonly addClick: () => void;
  readonly addFromSentry: (breadcrumb: SentryBreadcrumb) => void;
  readonly latest: () => Breadcrumb[];
}

function readAddress(address: unknown): URL | undefined {
  return typeof address === "string" && URL.canParse(address, location.href)
    ? new URL(address, location.href)
    : undefined;
}

function routeOf(address: URL): RoutePattern {
  return address.origin === location.origin
    ? routePattern(address.pathname)
    : OTHER_ROUTE;
}

// What happened before an error. Sentry's own list would hold full addresses,
// so this keeps only the fields that the server accepts.
function createErrorSteps(): ErrorSteps {
  let steps: Breadcrumb[] = [];

  function add(step: Omit<Breadcrumb, "at">): void {
    steps = [...steps, { ...step, at: systemNow().toISOString() }].slice(
      -BREADCRUMBS_MAX,
    );
  }

  function addPage(from: unknown, to: unknown): void {
    const page = readAddress(to);
    // The address also changes when only its query does.
    if (page !== undefined && page.pathname !== readAddress(from)?.pathname) {
      add({ kind: "page", route: routeOf(page) });
    }
  }

  function addRequest(url: unknown, status: unknown): void {
    const address = readAddress(url);
    if (address === undefined || TRACKING_PATHS.has(address.pathname)) {
      return;
    }
    add({
      kind: "request",
      route: routeOf(address),
      ...(typeof status === "number" ? { status } : {}),
    });
  }

  return {
    addClick: (): void => {
      add({ kind: "click", route: routePattern(location.pathname) });
    },
    addFromSentry: ({ category, data }: SentryBreadcrumb): void => {
      const { from, to, url, status_code: status } = data ?? {};
      if (category === "navigation") {
        addPage(from, to);
      } else if (category === "fetch") {
        addRequest(url, status);
      }
    },
    latest: () => steps,
  };
}

export type { ErrorSteps };
export { createErrorSteps };
