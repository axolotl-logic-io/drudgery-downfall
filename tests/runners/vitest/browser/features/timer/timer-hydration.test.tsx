import type { JSX } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { SiteWrapper } from "#tests/runners/vitest/browser/shared/site-wrapper-test-kit.tsx";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { TimerDisplay } from "@/web/features/timer/timer-display.tsx";
import { countdown, minutesAfter, T } from "./timer-test-kit.tsx";

const SCHEDULE: TimerSchedule = { workMinutes: 50, breakMinutes: 10, startMs: T };

function timerPage(): JSX.Element {
  return (
    <SiteWrapper>
      <TimerDisplay renderedAt={minutesAfter(SCHEDULE, 5)} schedule={SCHEDULE} />
    </SiteWrapper>
  );
}

describe("the timer in the page's HTML", () => {
  test("shows the server's time, then follows the device's clock", async () => {
    vi.spyOn(Date, "now").mockReturnValue(minutesAfter(SCHEDULE, 6));
    const errors = vi.spyOn(console, "error").mockReturnValue(undefined);
    const onRecoverableError = vi.fn();
    const container = document.createElement("div");
    container.append(document.createRange().createContextualFragment(renderToString(timerPage())));
    document.body.append(container);

    await expect.element(countdown()).toHaveTextContent("45:00");

    const root = hydrateRoot(container, timerPage(), { onRecoverableError });
    try {
      await expect.element(countdown()).toHaveTextContent("44:00");
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(errors).not.toHaveBeenCalled();
    } finally {
      root.unmount();
      container.remove();
    }
  });
});
