import { chooseOption } from "../../../support/stable/combobox.browser.ts";
// Timer components and page rendering with a controlled clock and router.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { effects, listenForSounds } from "../../../support/sound-test-kit.ts";
import { named } from "../../../support/stable/named.ts";
import { pushTimerRoute } from "../../../support/timer/timer-router.ts";
import {
  countdown,
  minutesAfter,
  phaseHeading,
  progressShown,
  renderSetup,
  renderTimer,
  T,
} from "../../../support/timer/timer-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("../../../support/timer/timer-router.ts"),
);
vi.mock(import("@/server/auth/current-user.ts"), () => ({
  requireUser: vi.fn<
    typeof import("@/server/auth/current-user.ts").requireUser
  >(() =>
    Promise.resolve({
      id: USER_ID.parse("00000000-0000-4000-8000-000000000001"),
      email: "timer@example.test",
      role: "user",
      name: "Wren",
      accountState: "signed_up",
      timeZone: "UTC",
    }),
  ),
}));

const ONE_SECOND_MS = 1000;
const HALF_MINUTE_MS = 30_000;
const WORK = 50;
const BREAK = 10;
const CYCLE: number = WORK + BREAK;
const FIFTY_TEN: TimerSchedule = {
  workMinutes: WORK,
  breakMinutes: BREAK,
  startMs: T,
};
const JOINED_AT = 55;

function workSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.workLabel));
}

function breakSelect(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("combobox", TIMER_COPY.breakLabel));
}

describe("visual Timer", () => {
  beforeEach(() => {
    sessionStorage.clear();
    pushTimerRoute.mockReset();
  });

  describe("Feature: Visual work and break timer", () => {
    describe("use_case_timer_follow_cycle", () => {
      test("repeats at exact boundaries", {
        tags: ["feedback-recovery"],
      }, async () => {
        const { returnToTabAt } = await renderTimer(FIFTY_TEN);

        returnToTabAt(minutesAfter(FIFTY_TEN, WORK));

        await expect.element(phaseHeading("Break")).toBeVisible();
        await expect.element(countdown()).toHaveTextContent("10:00");

        const status = page
          .getByRole(...named("region", TIMER_COPY.displayLabel))
          .getByRole("status");

        await expect.element(status).toHaveTextContent("Break time.");
        expect(progressShown()).toBe(0);

        returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + ONE_SECOND_MS);

        await expect.element(countdown()).toHaveTextContent("09:59");
        await expect.element(status).toHaveTextContent("Break time.");

        returnToTabAt(minutesAfter(FIFTY_TEN, CYCLE));

        await expect.element(phaseHeading("Work")).toBeVisible();
        await expect.element(countdown()).toHaveTextContent("50:00");
        await expect.element(status).toHaveTextContent("Work time.");
        expect(progressShown()).toBe(0);
      });

      test("plays a sound as each period begins", async () => {
        const played = listenForSounds();
        const { returnToTabAt } = await renderTimer(FIFTY_TEN);

        await expect.element(phaseHeading("Work")).toBeVisible();
        expect(played()).toStrictEqual([]);

        returnToTabAt(minutesAfter(FIFTY_TEN, WORK));

        await expect.element(phaseHeading("Break")).toBeVisible();
        await expect.poll(played).toStrictEqual(effects("break-begins"));

        returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + ONE_SECOND_MS);

        await expect.element(countdown()).toHaveTextContent("09:59");

        // A background tab that reads its clock a little late still hears it.
        returnToTabAt(minutesAfter(FIFTY_TEN, CYCLE) + HALF_MINUTE_MS);

        await expect.element(phaseHeading("Work")).toBeVisible();
        await expect
          .poll(played)
          .toStrictEqual(effects("break-begins", "work-begins"));
      });
    });

    describe("use_case_timer_join_global", () => {
      test("joins the global timer", async () => {
        const { returnToTabAt } = await renderSetup();
        const join = page.getByRole(...named("button", TIMER_COPY.joinGlobal));
        await join.click();
        returnToTabAt(minutesAfter(FIFTY_TEN, JOINED_AT));
        await page.getByRole(...named("button", TIMER_COPY.joinGlobal)).click();

        expect(pushTimerRoute.mock.calls).toStrictEqual([
          ["/timer/50/10/0"],
          ["/timer/50/10/0"],
        ]);

        await chooseOption(workSelect(), "30 minutes");
        await chooseOption(breakSelect(), "15 minutes");
        await join.click();

        expect(pushTimerRoute).toHaveBeenLastCalledWith("/timer/30/15/0");
      });
    });
  });
});
