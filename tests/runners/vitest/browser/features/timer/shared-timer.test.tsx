// Another account's timer page, for a reader whose own timer runs too.

import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import {
  effects,
  listenForSounds,
} from "#tests/runners/vitest/browser/shared/sound-test-kit.ts";
import { settled } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import {
  minutesAfter,
  PANEL_ACCOUNT,
  phaseHeading,
  T,
} from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

const OWN: TimerSchedule = { workMinutes: 25, breakMinutes: 5, startMs: T };
const SHARED: TimerSchedule = { workMinutes: 50, breakMinutes: 10, startMs: T };
const OTHER_ACCOUNT = sampleUserId("00000000-0000-4000-8000-000000000002");

test("plays the shared timer's sounds and not the reader's own", async () => {
  const played = listenForSounds();
  const clock = vi.spyOn(Date, "now").mockReturnValue(T);
  function moveTo(nowMs: number): void {
    clock.mockReturnValue(nowMs);
    document.dispatchEvent(new Event("visibilitychange"));
  }
  await render(
    <NotificationProvider>
      <CurrentTimerProvider
        account={PANEL_ACCOUNT}
        initial={{ revision: 1, history: [{ schedule: OWN, fromMs: T }] }}
      >
        <SharedTimer account={OTHER_ACCOUNT} initial={SHARED} />
      </CurrentTimerProvider>
    </NotificationProvider>,
  );
  await expect.element(phaseHeading("Work")).toBeVisible();

  moveTo(minutesAfter(OWN, OWN.workMinutes));
  await settled();
  expect(played()).toStrictEqual([]);

  moveTo(minutesAfter(SHARED, SHARED.workMinutes));
  await expect.element(phaseHeading("Break")).toBeVisible();
  await settled();
  expect(played()).toStrictEqual(effects("break-begins"));
});
