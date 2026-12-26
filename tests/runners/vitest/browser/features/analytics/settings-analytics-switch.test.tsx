import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { setAnalyticsAction } from "@/actions/features/analytics/analytics-setting-action.ts";
import { AnalyticsSettings } from "@/components/features/analytics/settings-analytics.tsx";
import {
  isUsageOn,
  stopUsage,
} from "@/components/features/analytics/usage-queue.ts";

async function renderSwitch(isOn: boolean): Promise<Locator> {
  await renderInSite(<AnalyticsSettings isOn={isOn} isAdmin={false} />);
  return page.getByRole(...named("switch", t("analytics.switchLabel")));
}

describe("the analytics switch", () => {
  test("shows the saved choice, with its hint", async () => {
    const choice = await renderSwitch(false);

    await expect.element(choice).not.toBeChecked();
    await expect
      .element(choice)
      .toHaveAccessibleDescription(t("analytics.switchHint"));
  });

  test("changes at once and keeps the choice when it's saved", async () => {
    const save = holdAction(vi.mocked(setAnalyticsAction));
    const choice = await renderSwitch(true);

    await choice.click();

    await expect(save.called).resolves.toStrictEqual([false]);
    await expect.element(choice).not.toBeChecked();

    save.answer({ kind: "saved" });
    stopUsage();
    vi.mocked(setAnalyticsAction).mockResolvedValueOnce({ kind: "saved" });
    await choice.click();

    await expect.element(choice).toBeChecked();
    await expect.poll(isUsageOn).toBe(true);
    expect(vi.mocked(setAnalyticsAction).mock.lastCall).toStrictEqual([true]);
  });

  test.for([
    {
      name: "the server can't save it",
      fail: (): void => {
        vi.mocked(setAnalyticsAction).mockResolvedValueOnce({
          kind: "problem",
        });
      },
    },
    {
      name: "the server can't be reached",
      fail: (): void => {
        vi.mocked(setAnalyticsAction).mockRejectedValueOnce(
          new Error("No answer"),
        );
      },
    },
  ])("goes back and says so when $name", async ({ fail }) => {
    fail();
    const choice = await renderSwitch(true);

    await choice.click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("analytics.switchFailed"));
    await expect.element(choice).toBeChecked();
  });
});
