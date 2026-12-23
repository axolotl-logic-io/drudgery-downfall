// The installed app's colors, which a manifest can't read from the themes,
// are the page backgrounds that the themes show.

import { formatHex } from "culori";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Theme } from "@/components/features/appearance/themes.ts";
import { APP_COLORS } from "@/components/features/site/web-app.ts";
import { applyTheme } from "./theme-test-kit.ts";

let probe: HTMLElement;

describe("the installed app's colors", () => {
  beforeEach(() => {
    probe = document.createElement("div");
    probe.style.backgroundColor = "var(--background)";
    document.body.append(probe);
  });

  afterEach(() => {
    probe.remove();
  });

  test.each<{ theme: Theme; color: string }>([
    { theme: "ivory-vellum", color: APP_COLORS.lightBackground },
    { theme: "espresso-leather", color: APP_COLORS.darkBackground },
  ])("match the $theme background", ({ theme, color }) => {
    applyTheme(theme);
    const shown = getComputedStyle(probe).backgroundColor;

    // As hex codes, whichever notation each uses.
    expect(formatHex(shown)).toBe(formatHex(color));
  });
});
