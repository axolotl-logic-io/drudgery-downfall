import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SoundChoices } from "@/components/features/sounds/sound-choices.tsx";
import { SOUND_PREFERENCES_KEY } from "@/components/features/sounds/sound-effects.ts";

describe("a sound choice that the browser refuses to store", () => {
  test("shows until another tab changes the stored choices", async () => {
    const write = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
    await render(<SoundChoices />);
    const timer = page.getByRole(...named("switch", t("sounds.kinds.timer")));
    const experience = page.getByRole(
      ...named("switch", t("sounds.kinds.experience")),
    );
    try {
      await timer.click();

      await expect.element(timer).not.toBeChecked();
      expect(write).toHaveBeenCalledTimes(1);
    } finally {
      write.mockRestore();
    }

    localStorage.setItem(
      SOUND_PREFERENCES_KEY,
      JSON.stringify({ timer: true, experience: false }),
    );
    globalThis.dispatchEvent(
      new StorageEvent("storage", { key: SOUND_PREFERENCES_KEY }),
    );

    await expect.element(timer).toBeChecked();
    await expect.element(experience).not.toBeChecked();
  });
});
