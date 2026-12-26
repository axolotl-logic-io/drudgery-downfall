"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect, useRef } from "react";
import { pageLoadRoute } from "@/components/features/analytics/page-load.ts";
import {
  countHiddenForms,
  watchForms,
} from "@/components/features/analytics/usage-forms.ts";
import { usagePlace } from "@/components/features/analytics/usage-place.ts";
import {
  sendUsage,
  startUsage,
  stopUsage,
} from "@/components/features/analytics/usage-queue.ts";
import { recordUsage } from "@/components/features/analytics/usage-recorder.ts";
import { routePattern } from "@/util/features/analytics/route-pattern.ts";

type SpeedReport = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

// These measure a later visit, not the load of the page.
const LATER_VISITS: ReadonlySet<string> = new Set([
  "back-forward-cache",
  "soft-navigation",
]);

// Next keeps the first function that it gets, so this stays outside the
// component.
function recordSpeed({ name, value, navigationType }: SpeedReport): void {
  if (!LATER_VISITS.has(navigationType)) {
    recordUsage({ kind: "speed", metric: name, value, route: pageLoadRoute() });
  }
}

function sendWhenHidden(): void {
  if (document.visibilityState === "hidden") {
    sendUsage();
  }
}

function trackUsage(): () => void {
  startUsage();
  const stopWatchingForms = watchForms();
  document.addEventListener("visibilitychange", sendWhenHidden);
  return () => {
    document.removeEventListener("visibilitychange", sendWhenHidden);
    stopWatchingForms();
    stopUsage();
  };
}

function UsageTracking(): null {
  const pathname = usePathname();
  const countedRef = useRef<string | undefined>(undefined);
  useEffect(trackUsage, []);
  useEffect(() => {
    // React can run this again for a page that it already counted.
    if (countedRef.current === pathname) {
      return;
    }
    countedRef.current = pathname;
    countHiddenForms();
    recordUsage({
      kind: "view",
      route: routePattern(pathname),
      ...usagePlace(pathname),
    });
  }, [pathname]);
  useReportWebVitals(recordSpeed);
  return null;
}

export { UsageTracking };
