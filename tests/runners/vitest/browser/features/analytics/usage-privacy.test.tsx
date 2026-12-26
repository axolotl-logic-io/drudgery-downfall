import { usePathname } from "next/navigation";
import { expect, onTestFinished, test, vi } from "vitest";
import {
  hidePage,
  sentBodies,
  sentItems,
  serverAnswers,
} from "#tests/runners/vitest/browser/features/analytics/usage-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { UsageTracking } from "@/components/features/analytics/usage-tracking.tsx";

vi.mock(import("next/web-vitals"), () => ({ useReportWebVitals: vi.fn() }));

const PLANTED_ITEM = { kind: "action", action: "form.abandon" };
const NEVER_SENT = /planted|title|https?:/u;

// The analytics package reads its storage and the address once, when it
// starts, so this file holds one test.
test("keeps nothing in the browser, sends nothing elsewhere, and ignores events in a link", async () => {
  const address = location.href;
  onTestFinished(() => {
    history.replaceState(history.state, "", address);
  });
  const crafted = new URL(address);
  crafted.searchParams.set("an_event", "planted");
  crafted.searchParams.set("an_prop_usage[mark]", "planted");
  for (const [name, value] of Object.entries(PLANTED_ITEM)) {
    crafted.searchParams.set(`an_prop_usage[item][${name}]`, value);
  }
  crafted.searchParams.set("an_uid", "planted");
  crafted.searchParams.set("an_trait_name", "planted");
  history.replaceState(history.state, "", crafted);
  const cookies = document.cookie;
  const beacon = vi.spyOn(navigator, "sendBeacon");
  const request = vi.spyOn(XMLHttpRequest.prototype, "open");
  const requests = serverAnswers(true);
  vi.mocked(usePathname).mockReturnValue("/settings");

  hidePage();
  await renderInSite(<UsageTracking />);

  await expect
    .poll(() => sentItems(requests, "view", "action"))
    .toStrictEqual([{ kind: "view", route: "/settings" }]);

  expect(sentBodies(requests).join("")).not.toMatch(NEVER_SENT);
  expect(beacon).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(document.cookie).toBe(cookies);
  expect(Object.keys(localStorage)).toStrictEqual([]);
  expect(Object.keys(sessionStorage)).toStrictEqual([]);
});
