import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type {
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import SettingsPage from "@/app/settings/page.tsx";
import { playSound } from "@/components/features/sounds/sound-effects.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { SOUNDS_COPY } from "@/copy/features/sounds/sounds.ts";
import { effects, listenForSounds } from "../../../support/sound-test-kit.ts";
import { chooseOption } from "../../../support/stable/combobox.browser.ts";
import { named } from "../../../support/stable/named.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "../../accounts/current-user-test-kit.ts";
import { inPageFrame } from "../page-frame-test-kit.tsx";

const actions = vi.hoisted(() => ({
  setTimeZoneAction: vi.fn<typeof setTimeZoneAction>(),
  signOutAction: vi.fn<typeof signOutAction>(),
  signOutEverywhereAction: vi.fn<typeof signOutEverywhereAction>(),
}));
vi.mock(
  import("@/actions/features/accounts/settings-actions.ts"),
  () => actions,
);
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../accounts/current-user-test-kit.ts"),
);

describe("the Settings page", () => {
  beforeEach(() => {
    signInAs(SIGNED_IN_USER);
  });

  test("one kind of sound can be turned off without the other, and the browser keeps the choice", async () => {
    const played = listenForSounds();
    const screen = await render(inPageFrame(await SettingsPage()));

    const timer = page.getByRole(...named("switch", SOUNDS_COPY.kinds.timer));
    const experience = page.getByRole(
      ...named("switch", SOUNDS_COPY.kinds.experience),
    );

    await expect.element(timer).toBeChecked();
    await expect.element(experience).toBeChecked();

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

  test("the time zone field starts at the user's time zone and saves the one chosen", async () => {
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

  test("a time zone saved by its old name shows and saves by its current one", async () => {
    signInAs({ ...SIGNED_IN_USER, timeZone: "Asia/Calcutta" });
    actions.setTimeZoneAction.mockResolvedValue({ kind: "saved" });
    await render(inPageFrame(await SettingsPage()));

    await expect
      .element(page.getByRole(...named("combobox", ACCOUNT_COPY.timeZoneLabel)))
      .toHaveValue("Asia/Kolkata");

    await page.getByRole(...named("button", ACCOUNT_COPY.saveTimeZone)).click();

    await expect
      .element(page.getByText(ACCOUNT_COPY.timeZoneSaved))
      .toBeVisible();

    const [, form] = actions.setTimeZoneAction.mock.calls[0] ?? [];

    expect(form?.get("timeZone")).toBe("Asia/Kolkata");
  });
});
