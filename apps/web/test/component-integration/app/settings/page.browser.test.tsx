import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type {
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/accounts/settings.ts";
import SettingsPage from "@/app/settings/page.tsx";
import { playSound } from "@/client/shared/sound-effects.ts";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { SOUNDS_COPY } from "@/shared/presentation/copy/sounds.ts";
import { effects, listenForSounds } from "../../../support/sound-test-kit.ts";
import { chooseOption } from "../../../support/stable/combobox.browser.ts";
import { named } from "../../../support/stable/named.ts";
import { SIGNED_IN_USER, signInAs } from "../../auth/current-user-test-kit.ts";
import { inPageFrame } from "../page-frame-test-kit.tsx";

const actions = vi.hoisted(() => ({
  setTimeZoneAction: vi.fn<typeof setTimeZoneAction>(),
  signOutAction: vi.fn<typeof signOutAction>(),
  signOutEverywhereAction: vi.fn<typeof signOutEverywhereAction>(),
}));
vi.mock(import("@/actions/accounts/settings.ts"), () => actions);
vi.mock(
  import("@/server/auth/current-user.ts"),
  () => import("../../auth/current-user-test-kit.ts"),
);

describe("Settings", () => {
  beforeEach(() => {
    signInAs(SIGNED_IN_USER);
  });

  test("use_case_choose_sounds", async () => {
    const played = listenForSounds();
    const screen = await render(inPageFrame(await SettingsPage()));

    await expect
      .element(page.getByRole(...named("heading", SOUNDS_COPY.heading)))
      .toBeVisible();

    const timer = page.getByRole(...named("switch", SOUNDS_COPY.kinds.timer));
    const experience = page.getByRole(
      ...named("switch", SOUNDS_COPY.kinds.experience),
    );

    await expect.element(timer).toBeChecked();
    await expect.element(experience).toBeChecked();
    await expect
      .element(experience)
      .toHaveAccessibleDescription(SOUNDS_COPY.hints.experience);

    await experience.click();

    await expect.element(experience).not.toBeChecked();
    await expect.element(timer).toBeChecked();

    playSound("work-begins");
    playSound("small-gain");

    expect(played()).toStrictEqual(effects("work-begins"));

    // The browser keeps the choices for the next page.
    await screen.unmount();
    await render(inPageFrame(await SettingsPage()));

    await expect
      .element(page.getByRole(...named("switch", SOUNDS_COPY.kinds.experience)))
      .not.toBeChecked();
    await expect
      .element(page.getByRole(...named("switch", SOUNDS_COPY.kinds.timer)))
      .toBeChecked();
  });

  test("use_case_set_time_zone", async () => {
    signInAs({ ...SIGNED_IN_USER, timeZone: "America/Chicago" });
    actions.setTimeZoneAction.mockResolvedValue({ kind: "saved" });
    await render(inPageFrame(await SettingsPage()));
    const field = page.getByRole(
      ...named("combobox", ACCOUNT_COPY.timeZoneLabel),
    );

    await expect.element(field).toHaveValue("America/Chicago");

    await chooseOption(field, "Europe/Lisbon");
    await page.getByRole(...named("button", ACCOUNT_COPY.saveTimeZone)).click();

    await expect
      .element(page.getByText(ACCOUNT_COPY.timeZoneSaved))
      .toBeVisible();

    const [, form] = actions.setTimeZoneAction.mock.calls[0] ?? [];

    expect(form?.get("timeZone")).toBe("Europe/Lisbon");
  });
});
