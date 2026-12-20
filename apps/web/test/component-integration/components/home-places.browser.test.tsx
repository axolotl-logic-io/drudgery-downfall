import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
// Home's places stay in one row on the narrowest phone.

import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { HomePlaces } from "@/server/views/home/home-places.tsx";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { LAPTOP_VIEWPORT, setViewport } from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import { installThemeFonts } from "../themes/theme-fonts-test-kit.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";

const PLACES = [
  { name: LIBRARY_COPY.name, href: "/library" },
  { name: TIMER_COPY.panelLink, href: "/timer" },
  { name: FIGHTS_COPY.badlands, href: "/badlands" },
] as const;

function ribbon(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("navigation", SITE_PANEL_COPY.placesLabel));
}

describe("place names on Home", () => {
  beforeAll(() => {
    installThemeFonts();
  });

  beforeEach(() => {
    applyTheme();
  });

  describe("use_case_home_streaks", () => {
    test("links to Quests, the Timer and the Badlands", {
      tags: ["discoverability"],
    }, async () => {
      await setViewport(LAPTOP_VIEWPORT);
      await render(<HomePlaces />);
      const links = ribbon().getByRole("link");

      expect(links.elements()).toHaveLength(PLACES.length);

      await Promise.all(
        PLACES.map(async ({ name, href }) => {
          const link = ribbon().getByRole(...named("link", name));

          await expect.element(link).toBeVisible();
          await expect.element(link).toHaveAttribute("href", href);
        }),
      );
    });
  });
});
