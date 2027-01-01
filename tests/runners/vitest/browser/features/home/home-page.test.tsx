import { describe, expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { NEW_HOME } from "#storybook/shared/home.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { GOALS_PATH, NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";

const ACTIVITY = {
  experience: experienceOf(NO_EVENTS, 0),
  health: MAX_HEALTH,
  potions: { healing: 0, resurrection: 0 },
  skirmish: undefined,
};

async function renderHome(pins: readonly HomePin[]): Promise<void> {
  await renderInSite(
    inPageFrame(<HomePage activity={ACTIVITY} fight={undefined} home={{ ...NEW_HOME, pins }} />),
  );
}

function pinned(): Locator {
  return page.getByRole(...named("region", t("home.pinned")));
}

describe("Home for a new account", () => {
  test("starts with only the Menu, which alone says where to start a goal", async () => {
    await renderHome(NEW_HOME.pins);
    const menu = pinned().getByRole(...named("region", t("home.widgets.inbox.name")));
    const links = menu.getByRole("link");

    await expect.element(pinned().getByRole("region")).toHaveLength(1);
    await expect.element(links).toHaveLength(2);
    await expect.element(links.first()).toHaveAttribute("href", NEW_GOAL_PATH);
    await expect.element(links.last()).toHaveAttribute("href", GOALS_PATH);
    await expect.element(page.getByRole("link")).toHaveLength(2);
  });

  test("says only how to pin a widget once the Menu is unpinned", async () => {
    await renderHome([]);

    await expect
      .element(
        pinned().getByText(
          t("home.noPins", { button: t("goalOverview.pinAction"), list: t("home.all") }),
        ),
      )
      .toBeVisible();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
  });
});
