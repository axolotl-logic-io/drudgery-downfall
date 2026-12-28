import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  effects,
  listenForSounds,
} from "#tests/runners/vitest/browser/shared/sound-test-kit.ts";
import { nextRenderingUpdate } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { setPrioritizeAction } from "@/actions/features/priorities/priority-actions.ts";
import SettingsPage from "@/app/settings/page.tsx";
import { playSound } from "@/client/features/sounds/sound-effects.ts";

vi.mock(
  import("@/server/features/analytics/analytics-settings-reads.ts"),
  () => ({
    readAnalyticsSettings: vi.fn(() =>
      Promise.resolve({ isAnalyticsOn: false, isAdmin: true }),
    ),
  }),
);

describe("the Settings page", () => {
  beforeEach(() => {
    signInAs(SIGNED_IN_USER);
  });

  test("one kind of sound can be turned off without the other, and the browser keeps the choice", async () => {
    const played = listenForSounds();
    const screen = await renderInSite(inPageFrame(await SettingsPage()));

    const timer = page.getByRole(...named("switch", t("sounds.kinds.timer")));
    const experience = page.getByRole(
      ...named("switch", t("sounds.kinds.experience")),
    );

    await expect.element(timer).toBeChecked();
    await expect.element(experience).toBeChecked();

    await experience.click();

    await expect.element(experience).not.toBeChecked();
    await expect.element(timer).toBeChecked();

    playSound("work-begins");
    playSound("small-gain");

    expect(played()).toStrictEqual(effects("work-begins"));

    await screen.unmount();
    await renderInSite(inPageFrame(await SettingsPage()));

    await expect
      .element(page.getByRole(...named("switch", t("sounds.kinds.experience"))))
      .not.toBeChecked();
    await expect
      .element(page.getByRole(...named("switch", t("sounds.kinds.timer"))))
      .toBeChecked();
  });

  test("the time zone field starts at the user's time zone and saves the one chosen", async () => {
    signInAs({ ...SIGNED_IN_USER, timeZone: "America/Chicago" });
    const save = holdAction(vi.mocked(setTimeZoneAction));
    await renderInSite(inPageFrame(await SettingsPage()));
    const field = page.getByRole(
      ...named("combobox", t("account.timeZoneLabel")),
    );

    await expect.element(field).toHaveValue("America/Chicago");

    await chooseOption(field, "Europe/Lisbon");
    const button = page.getByRole(
      ...named("button", t("account.saveTimeZone")),
    );
    await button.click();
    const [, form] = await save.called;
    await nextRenderingUpdate();
    save.answer({ kind: "saved" });

    await expect
      .element(page.getByText(t("account.timeZoneSaved")))
      .toBeVisible();

    expect(form.get("timeZone")).toBe("Europe/Lisbon");
    await expect.element(button).toHaveFocus();
  });

  test("a time zone saved by its old name shows and saves by its current one", async () => {
    signInAs({ ...SIGNED_IN_USER, timeZone: "Asia/Calcutta" });
    vi.mocked(setTimeZoneAction).mockResolvedValue({ kind: "saved" });
    await renderInSite(inPageFrame(await SettingsPage()));

    await expect
      .element(page.getByRole(...named("combobox", t("account.timeZoneLabel"))))
      .toHaveValue("Asia/Kolkata");

    await page.getByRole(...named("button", t("account.saveTimeZone"))).click();

    await expect
      .element(page.getByText(t("account.timeZoneSaved")))
      .toBeVisible();

    const [, form] = vi.mocked(setTimeZoneAction).mock.calls[0] ?? [];

    expect(form?.get("timeZone")).toBe("Asia/Kolkata");
  });

  test("the Prioritize section shows what is saved for the account, and can turn it off", async () => {
    signInAs({ ...SIGNED_IN_USER, isPrioritizeOn: true });
    vi.mocked(setPrioritizeAction).mockResolvedValue({ kind: "saved" });
    await renderInSite(inPageFrame(await SettingsPage()));
    const choice = page.getByRole(
      ...named("switch", t("priorities.switchLabel")),
    );

    await expect.element(choice).toBeChecked();

    await choice.click();

    await expect.element(choice).not.toBeChecked();
    expect(vi.mocked(setPrioritizeAction).mock.calls).toStrictEqual([[false]]);
  });

  test("the Analytics section comes after Prioritize and shows what is saved for the account", async () => {
    await renderInSite(inPageFrame(await SettingsPage()));
    const section = page.getByRole(...named("region", t("analytics.heading")));

    await expect
      .element(section.getByText(t("analytics.explanation")))
      .toBeVisible();
    await expect
      .element(
        section.getByRole(...named("switch", t("analytics.switchLabel"))),
      )
      .not.toBeChecked();
    await expect
      .element(
        section.getByRole(...named("button", t("analytics.exportAllButton"))),
      )
      .toBeVisible();
    expect(
      page
        .getByRole("heading", { level: 2 })
        .elements()
        .map(({ textContent }) => textContent),
    ).toStrictEqual([
      t("account.nameHeading"),
      t("sounds.heading"),
      t("account.timeZoneHeading"),
      t("priorities.heading"),
      t("analytics.heading"),
      t("settings.security"),
    ]);
  });
});
