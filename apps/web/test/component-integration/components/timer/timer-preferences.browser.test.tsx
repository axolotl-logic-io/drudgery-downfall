import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { SOUNDS_COPY } from "@/shared/presentation/copy/sounds.ts";
import { THEME_COPY } from "@/shared/presentation/copy/theme.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { swatchLabel } from "../../../support/parts/appearance/browser.ts";
import {
  openPanel,
  sitePanel,
} from "../../../support/parts/site-panel/browser.ts";
import { timerPreferences } from "../../../support/parts/timer-preferences/browser.ts";
import { listenForSounds } from "../../../support/sound-test-kit.ts";
import { setViewport } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import {
  countdown,
  minutesAfter,
  phaseHeading,
  renderTimer,
  T,
} from "../../../support/timer/timer-test-kit.tsx";
import { applyTheme } from "../../themes/theme-test-kit.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../support/timer/timer-router.ts"),
);

const SCHEDULE = { workMinutes: 50, breakMinutes: 10, startMs: T } as const;
const PHONE_WIDTH = 320;
const DESKTOP_WIDTH = 1280;
const HEIGHT = 900;
const PARTWAY = 25;

function selectedAppearance(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("radio", name));
}

async function selectSiteAppearance(name: string): Promise<void> {
  const label = swatchLabel(selectedAppearance(name).element());
  await userEvent.click(label);
}

describe("Timer preferences", () => {
  beforeAll(() => commands.serveAppearancePreference());

  beforeEach(() => {
    applyTheme();
  });

  afterEach(async () => {
    if ("cookieStore" in globalThis) {
      await globalThis.cookieStore.delete("theme");
    }
  });

  test("use_case_timer_choose_appearance", async () => {
    await setViewport({ width: DESKTOP_WIDTH, height: HEIGHT });
    // A former timer-only preference must not override the shared appearance.
    localStorage.setItem("timer-appearance", "manuscript");
    const shown = await renderTimer(SCHEDULE, minutesAfter(SCHEDULE, PARTWAY));
    const initialInk = getComputedStyle(countdown().element()).color;
    await openPanel();

    await expect
      .element(selectedAppearance(THEME_COPY.themes["ivory-vellum"]))
      .toBeChecked();

    await selectSiteAppearance(THEME_COPY.themes["soot-brass"]);

    await expect
      .element(selectedAppearance(THEME_COPY.themes["soot-brass"]))
      .toBeChecked();
    expect(getComputedStyle(countdown().element()).color).not.toBe(initialInk);
    expect(getComputedStyle(countdown().element()).color).toBe(
      getComputedStyle(document.body).color,
    );
    await expect
      .poll(() => document.cookie.split("; "))
      .toContain("theme=soot-brass");
    await expect.element(countdown()).toHaveTextContent("25:00");
    await expect
      .element(page.getByText("Drudgery's Downfall · Timer", { exact: true }))
      .not.toBeInTheDocument();

    await shown.unmount();
    await renderTimer(SCHEDULE, minutesAfter(SCHEDULE, SCHEDULE.workMinutes));

    await expect.element(sitePanel()).not.toBeInTheDocument();

    await openPanel();

    await expect
      .element(selectedAppearance(THEME_COPY.themes["soot-brass"]))
      .toBeChecked();
    await expect.element(phaseHeading("Break")).toBeVisible();
    await expect.element(countdown()).toHaveTextContent("10:00");
  });

  describe("use_case_timer_copy_link", () => {
    test.each([DESKTOP_WIDTH, PHONE_WIDTH])(
      "reports the copy outcome at %i px",
      async (width: number) => {
        await setViewport({ width, height: HEIGHT });
        await renderTimer(SCHEDULE);

        await expect
          .element(page.getByRole(...named("button", TIMER_COPY.copyLink)))
          .not.toBeInTheDocument();

        await timerPreferences.open();

        await expect
          .element(timerPreferences.dialog().getByRole("radio"))
          .not.toBeInTheDocument();

        const copy = vi
          .spyOn(navigator.clipboard, "writeText")
          .mockResolvedValue();
        await timerPreferences
          .dialog()
          .getByRole(...named("button", TIMER_COPY.copyLink))
          .click();

        expect(copy).toHaveBeenCalledWith(globalThis.location.href);
        await expect
          .element(
            page.getByRole("status").filter({ hasText: TIMER_COPY.copied }),
          )
          .toBeVisible();

        copy.mockRejectedValue(new Error("Clipboard denied"));
        await timerPreferences
          .dialog()
          .getByRole(...named("button", TIMER_COPY.copyLink))
          .click();

        await expect
          .element(
            page.getByRole("alert").filter({ hasText: TIMER_COPY.copyFailed }),
          )
          .toBeVisible();
        await expect.element(countdown()).toBeVisible();
      },
    );
  });

  test("silences the Timer when Timer sounds are off in Timer preferences", async () => {
    const played = listenForSounds();
    await setViewport({ width: DESKTOP_WIDTH, height: HEIGHT });
    const { returnToTabAt } = await renderTimer(SCHEDULE, T);
    await timerPreferences.open();
    const timerSounds = timerPreferences
      .dialog()
      .getByRole(...named("switch", SOUNDS_COPY.kinds.timer));

    await expect.element(timerSounds).toBeChecked();
    await expect
      .element(
        timerPreferences
          .dialog()
          .getByRole(...named("switch", SOUNDS_COPY.kinds.experience)),
      )
      .not.toBeInTheDocument();

    await timerSounds.click();

    await expect.element(timerSounds).not.toBeChecked();

    returnToTabAt(minutesAfter(SCHEDULE, SCHEDULE.workMinutes));

    await expect.element(phaseHeading("Break")).toBeVisible();
    expect(played()).toStrictEqual([]);
  });
});
