import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { named } from "#tests/shared/stable/named.ts";
import { SoundChoices } from "@/components/features/sounds/sound-choices.tsx";
import { SOUND_PREFERENCES_KEY } from "@/components/features/sounds/sound-effects.ts";
import { SOUNDS_COPY } from "@/copy/features/sounds/sounds.ts";

describe("a sound choice that the browser refuses to store", () => {
  test("shows until another tab changes the stored choices", async () => {
    const write = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
    await render(<SoundChoices />);
    const timer = page.getByRole(...named("switch", SOUNDS_COPY.kinds.timer));
    const experience = page.getByRole(
      ...named("switch", SOUNDS_COPY.kinds.experience),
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
