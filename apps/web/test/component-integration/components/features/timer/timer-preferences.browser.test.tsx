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
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { swatchLabel } from "../../../../support/parts/appearance/browser.ts";
import { sitePanel } from "../../../../support/parts/site-panel/browser.ts";
import { setViewport } from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";
import {
  countdown,
  minutesAfter,
  phaseHeading,
  progressShown,
  renderTimer,
  T,
} from "../../../../support/timer/timer-test-kit.tsx";
import { applyTheme } from "../../../themes/theme-test-kit.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/timer/timer-router-test-kit.ts"),
);

const SCHEDULE = { workMinutes: 50, breakMinutes: 10, startMs: T } as const;
const DESKTOP_WIDTH = 1280;
const HEIGHT = 900;
const PARTWAY = 25;
const HALF_PASSED = 0.5;
const FRACTION_DIGITS = 2;

function selectedAppearance(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("radio", name));
}

async function selectSiteAppearance(name: string): Promise<void> {
  const label = swatchLabel(selectedAppearance(name).element());
  await userEvent.click(label);
}

describe("the Timer's appearance", () => {
  beforeAll(() => commands.serveAppearancePreference());

  beforeEach(() => {
    applyTheme();
  });

  afterEach(async () => {
    if ("cookieStore" in globalThis) {
      await globalThis.cookieStore.delete("theme");
    }
  });

  test("choosing a theme recolors the Timer at once, and the choice stays when the Timer opens again", async () => {
    await setViewport({ width: DESKTOP_WIDTH, height: HEIGHT });
    // A former timer-only preference must not override the shared appearance.
    localStorage.setItem("timer-appearance", "manuscript");
    const shown = await renderTimer(SCHEDULE, minutesAfter(SCHEDULE, PARTWAY));
    const initialInk = getComputedStyle(countdown().element()).color;
    await sitePanel.open();

    await expect
      .element(selectedAppearance(THEME_COPY.themes.light))
      .toBeChecked();

    await selectSiteAppearance(THEME_COPY.themes.dark);

    await expect
      .element(selectedAppearance(THEME_COPY.themes.dark))
      .toBeChecked();
    expect(getComputedStyle(countdown().element()).color).not.toBe(initialInk);
    expect(getComputedStyle(countdown().element()).color).toBe(
      getComputedStyle(document.body).color,
    );
    await expect
      .poll(() => document.cookie.split("; "))
      .toContain("theme=dark");
    await expect.element(countdown()).toHaveTextContent("25:00");
    expect(progressShown()).toBeCloseTo(HALF_PASSED, FRACTION_DIGITS);
    await expect
      .element(page.getByText("Drudgery's Downfall · Timer", { exact: true }))
      .not.toBeInTheDocument();

    await shown.unmount();
    await renderTimer(SCHEDULE, minutesAfter(SCHEDULE, SCHEDULE.workMinutes));

    await expect.element(sitePanel.dialog()).not.toBeInTheDocument();

    await sitePanel.open();

    await expect
      .element(selectedAppearance(THEME_COPY.themes.dark))
      .toBeChecked();
    await expect.element(phaseHeading("Break")).toBeVisible();
    await expect.element(countdown()).toHaveTextContent("10:00");
  });
});
