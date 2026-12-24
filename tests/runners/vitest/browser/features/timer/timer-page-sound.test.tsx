// The Timer page under the site's header, as a guest sees it: the timer that
// this tab started runs on the page and in the header's Timer panel.

import { describe, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { inSiteFrame } from "#tests/runners/vitest/browser/shared/site-frame-test-kit.tsx";
import {
  effects,
  listenForSounds,
} from "#tests/runners/vitest/browser/shared/sound-test-kit.ts";
import { settled } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { signOut } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import TimerPage from "@/app/timer/page.tsx";
import { HeaderLinksAt } from "@/components/features/site/header-links.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { startBrowserTimer } from "@/hooks/features/timer/use-panel-schedule.ts";
import { minutesAfter, phaseHeading, T } from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

const FIFTY_TEN: TimerSchedule = {
  workMinutes: 50,
  breakMinutes: 10,
  startMs: T,
};

describe("a guest's Timer page", () => {
  // The Focus Timer has no Timer panel, so the page's timer runs alone.
  test.for([
    { place: "in the Focus Timer", timerFocus: true },
    { place: "beside the header's Timer panel", timerFocus: false },
  ])("plays one sound as a period begins $place", async ({ timerFocus }) => {
    const played = listenForSounds();
    const clock = vi.spyOn(Date, "now").mockReturnValue(FIFTY_TEN.startMs);
    signOut();
    startBrowserTimer(FIFTY_TEN);
    await render(
      await inSiteFrame(
        <TimerPage />,
        await HeaderLinksAt({ path: ["timer"], timerFocus }),
      ),
    );
    await expect.element(phaseHeading("Work")).toBeVisible();
    expect(played()).toStrictEqual([]);

    clock.mockReturnValue(minutesAfter(FIFTY_TEN, FIFTY_TEN.workMinutes));
    document.dispatchEvent(new Event("visibilitychange"));
    await expect.element(phaseHeading("Break")).toBeVisible();
    await settled();
    expect(played()).toStrictEqual(effects("break-begins"));
  });
});
