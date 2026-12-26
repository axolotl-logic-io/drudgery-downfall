import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import React, { type JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import {
  hidePage,
  sentItems,
  sentReports,
  serverAnswers,
} from "#tests/runners/vitest/browser/features/analytics/usage-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  isUsageOn,
  startUsage,
} from "@/client/features/analytics/usage-queue.ts";
import { UsageTracking } from "@/client/features/analytics/usage-tracking.tsx";

vi.mock(import("next/web-vitals"), () => ({ useReportWebVitals: vi.fn() }));

const HOME = { kind: "view", route: "/" };
const SETTINGS = { kind: "view", route: "/settings" };

function atPath(pathname: string): void {
  vi.mocked(usePathname).mockReturnValue(pathname);
}

// React skips an element that it already has, so each call makes a new one. It
// repeats effects only when StrictMode is outermost, so this has no wrapper.
function strictTracking(): JSX.Element {
  return (
    <React.StrictMode>
      <UsageTracking />
    </React.StrictMode>
  );
}

describe("page views", () => {
  test("counts each move and each return once, even when React repeats effects", async () => {
    const requests = serverAnswers(true);
    hidePage();
    atPath("/");
    const screen = await render(strictTracking());
    await screen.rerender(strictTracking());
    atPath(`/grimoires/${FOX_GRIMOIRE.id}`);
    await screen.rerender(strictTracking());
    atPath("/settings");
    await screen.rerender(strictTracking());
    await screen.rerender(strictTracking());
    atPath("/");
    await screen.rerender(strictTracking());

    await expect
      .poll(() => sentItems(requests, "view"))
      .toStrictEqual([
        HOME,
        {
          kind: "view",
          route: "/grimoires/[grimoireId]",
          grimoireId: FOX_GRIMOIRE.id,
        },
        SETTINGS,
        HOME,
      ]);
  });

  test("holds views until the page is hidden, then sends them together", async () => {
    const requests = serverAnswers(true);
    atPath("/");
    const screen = await renderInSite(<UsageTracking />);
    atPath("/settings");
    await screen.rerender(<UsageTracking />);

    expect(requests).not.toHaveBeenCalled();

    hidePage();

    await expect
      .poll(() => sentItems(requests, "view"))
      .toStrictEqual([HOME, SETTINGS]);

    const [report] = sentReports(requests);

    expect(report?.entries.length).toBeGreaterThanOrEqual(2);
    expect(requests.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      keepalive: true,
    });
  });
});

type SpeedReport = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

test("reports the speed of the page that loaded, not of later visits", async () => {
  const requests = serverAnswers(true);
  hidePage();
  atPath("/settings");
  await renderInSite(<UsageTracking />);
  const report = vi.mocked(useReportWebVitals).mock.lastCall?.[0];
  const speed: SpeedReport = {
    id: "v5-1",
    name: "LCP",
    value: 1200.5,
    delta: 1200.5,
    rating: "good",
    entries: [],
    navigationType: "navigate",
  };
  report?.({ ...speed, navigationType: "soft-navigation" });
  report?.({ ...speed, navigationType: "back-forward-cache" });
  report?.(speed);

  // The test runner's frame loads "/".
  await expect
    .poll(() => sentItems(requests, "speed"))
    .toStrictEqual([
      { kind: "speed", metric: "LCP", value: 1200.5, route: "/" },
    ]);
});

describe("turning analytics off", () => {
  test("stops sending once the server says no, and starts again when asked", async () => {
    const requests = serverAnswers(false);
    hidePage();
    atPath("/");
    const screen = await renderInSite(<UsageTracking />);
    await expect.poll(() => requests.mock.calls.length).toBeGreaterThan(0);
    await expect.poll(() => isUsageOn()).toBe(false);
    requests.mockClear();
    atPath("/settings");
    await screen.rerender(<UsageTracking />);
    startUsage();
    atPath("/");
    await screen.rerender(<UsageTracking />);

    await expect.poll(() => sentItems(requests, "view")).toStrictEqual([HOME]);
  });

  test("a failed request changes nothing and isn't sent again", async () => {
    const requests = serverAnswers(true).mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    hidePage();
    atPath("/");
    const screen = await renderInSite(<UsageTracking />);
    await expect.poll(() => sentItems(requests, "view")).toStrictEqual([HOME]);
    atPath("/settings");
    await screen.rerender(<UsageTracking />);

    await expect
      .poll(() => sentItems(requests, "view"))
      .toStrictEqual([HOME, SETTINGS]);
  });

  test("a tab that was signed out records again once someone signs in", async () => {
    const requests = serverAnswers(true).mockResolvedValueOnce(
      new Response(null, { status: 401 }),
    );
    hidePage();
    atPath("/login/link");
    const screen = await renderInSite(<UsageTracking />);
    await expect.poll(() => requests.mock.calls.length).toBe(1);
    await requests.mock.settledResults[0]?.value;
    atPath("/");
    await screen.rerender(<UsageTracking />);
    atPath("/settings");
    await screen.rerender(<UsageTracking />);

    await expect
      .poll(() => sentItems(requests, "view").slice(1))
      .toStrictEqual([HOME, SETTINGS]);
  });
});
