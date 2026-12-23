// Timer components and page rendering with a controlled clock and router.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import {
  effects,
  listenForSounds,
} from "../../../../support/sound-test-kit.ts";
import { named } from "../../../../support/stable/named.ts";
import {
  countdown,
  minutesAfter,
  phaseHeading,
  progressShown,
  renderTimer,
  T,
} from "../../../../support/timer/timer-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/timer/timer-router-test-kit.ts"),
);
vi.mock(import("@/server/features/accounts/current-user.ts"), () => ({
  requireUser: vi.fn<
    typeof import("@/server/features/accounts/current-user.ts").requireUser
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

const HALF_MINUTE_MS = 30_000;
const WORK = 50;
const BREAK = 10;
const CYCLE: number = WORK + BREAK;
const FIFTY_TEN: TimerSchedule = {
  workMinutes: WORK,
  breakMinutes: BREAK,
  startMs: T,
};

describe("visual Timer", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  describe("the cycle of work and breaks", () => {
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

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + MS_PER_SECOND);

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

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + MS_PER_SECOND);

      await expect.element(countdown()).toHaveTextContent("09:59");

      // A background tab that reads its clock a little late still hears it.
      returnToTabAt(minutesAfter(FIFTY_TEN, CYCLE) + HALF_MINUTE_MS);

      await expect.element(phaseHeading("Work")).toBeVisible();
      await expect
        .poll(played)
        .toStrictEqual(effects("break-begins", "work-begins"));
    });

    // The server's clock sets the start, and the browser's can be behind it.
    test("a timer that starts seconds ahead of the browser's clock begins quietly", async () => {
      const played = listenForSounds();
      const { returnToTabAt } = await renderTimer(
        FIFTY_TEN,
        T - 2 * MS_PER_SECOND,
      );

      await expect.element(phaseHeading("Work")).toBeVisible();

      returnToTabAt(T - MS_PER_SECOND);
      returnToTabAt(T + MS_PER_SECOND);

      await expect.element(countdown()).toHaveTextContent("49:59");
      expect(played()).toStrictEqual([]);
    });
  });
});
