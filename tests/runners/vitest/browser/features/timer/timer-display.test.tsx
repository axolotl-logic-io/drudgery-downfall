import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  effects,
  listenForSounds,
} from "#tests/runners/vitest/browser/shared/sound-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { MS_PER_SECOND } from "@/shared/constants/time.ts";
import {
  countdown,
  minutesAfter,
  phaseHeading,
  progressShown,
  renderTimer,
  T,
} from "./timer-test-kit.tsx";

const HALF_MINUTE_MS = 30_000;
const WORK = 50;
const BREAK = 10;
const CYCLE = WORK + BREAK;
const FIFTY_TEN: TimerSchedule = {
  workMinutes: WORK,
  breakMinutes: BREAK,
  startMs: T,
};

function phaseStarted(phase: "work" | "break"): string {
  return t("timer.phaseStarted", { phase: t(`timer.phases.${phase}`) });
}

describe("the running timer", () => {
  describe("the cycle of work and breaks", () => {
    test("repeats at exact boundaries", async () => {
      const { returnToTabAt } = await renderTimer(FIFTY_TEN);

      const status = page
        .getByRole(...named("region", t("timer.displayLabel")))
        .getByRole("status");

      await expect
        .element(
          page.getByText(
            t("timer.nextWithMinutes", {
              label: t("timer.next", { phase: t("timer.phases.break") }),
              minutes: BREAK,
            }),
          ),
        )
        .toBeVisible();
      await expect.element(status).toBeEmptyDOMElement();

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK));

      await expect.element(phaseHeading("break")).toBeVisible();
      await expect
        .element(
          page.getByText(
            t("timer.nextWithMinutes", {
              label: t("timer.next", { phase: t("timer.phases.work") }),
              minutes: WORK,
            }),
          ),
        )
        .toBeVisible();
      await expect.element(countdown()).toHaveTextContent("10:00");
      await expect.element(status).toHaveTextContent(phaseStarted("break"));
      expect(progressShown()).toBe(0);

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + MS_PER_SECOND);

      await expect.element(countdown()).toHaveTextContent("09:59");
      await expect.element(status).toHaveTextContent(phaseStarted("break"));

      returnToTabAt(minutesAfter(FIFTY_TEN, CYCLE));

      await expect.element(phaseHeading("work")).toBeVisible();
      await expect.element(countdown()).toHaveTextContent("50:00");
      await expect.element(status).toHaveTextContent(phaseStarted("work"));
      expect(progressShown()).toBe(0);
    });

    test("plays a sound as each period begins", async () => {
      const played = listenForSounds();
      const { returnToTabAt } = await renderTimer(FIFTY_TEN);

      await expect.element(phaseHeading("work")).toBeVisible();
      expect(played()).toStrictEqual([]);

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK));

      await expect.element(phaseHeading("break")).toBeVisible();
      await expect.poll(played).toStrictEqual(effects("break-begins"));

      returnToTabAt(minutesAfter(FIFTY_TEN, WORK) + MS_PER_SECOND);

      await expect.element(countdown()).toHaveTextContent("09:59");

      returnToTabAt(minutesAfter(FIFTY_TEN, CYCLE) + HALF_MINUTE_MS);

      await expect.element(phaseHeading("work")).toBeVisible();
      await expect
        .poll(played)
        .toStrictEqual(effects("break-begins", "work-begins"));
    });

    test("a timer that starts seconds ahead of the browser's clock begins quietly", async () => {
      const played = listenForSounds();
      const { returnToTabAt } = await renderTimer(
        FIFTY_TEN,
        T - 2 * MS_PER_SECOND,
      );

      await expect.element(phaseHeading("work")).toBeVisible();

      returnToTabAt(T - MS_PER_SECOND);
      returnToTabAt(T + MS_PER_SECOND);

      await expect.element(countdown()).toHaveTextContent("49:59");
      expect(played()).toStrictEqual([]);
    });
  });
});
