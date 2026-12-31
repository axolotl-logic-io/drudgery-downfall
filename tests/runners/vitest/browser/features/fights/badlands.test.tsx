import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { GLUTTON, GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { FIGHT_ID, type FightInProgress } from "@/domain/features/fights/fight.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { Badlands } from "@/web/features/fights/badlands.tsx";

const FLED_FIGHT: FightInProgress = {
  id: FIGHT_ID.parse("6a12f405-0462-4ef5-b12a-fdec8273ed22"),
  monster: GLUTTON,
  hitPointsLeft: GLUTTON.hitPoints,
};

const VIEW: BadlandsView = {
  fight: undefined,
  skirmish: undefined,
  work: { recurring: 1, oneOff: 0, words: 0 },
  needsHealing: false,
  fightMonsters: {
    withinReach: [GNOME, GLUTTON].map((monster) => ({
      monster,
      locked: false,
      slayings: 0,
    })),
    lockedCircles: [],
  },
  skirmishMonsters: { withinReach: [], lockedCircles: [] },
};

describe("fighting after fleeing", () => {
  test.each([GLUTTON, GNOME])(
    "a fight with the $name removes the notification about the fight that was fled",
    async (monster) => {
      vi.mocked(changeFightAction).mockResolvedValue({ kind: "saved" });
      const badlands = await renderInSite(<Badlands view={{ ...VIEW, fight: FLED_FIGHT }} />);
      await page.getByRole(...named("button", t("fights.flee"))).click();
      await badlands.rerender(<Badlands view={VIEW} />);
      const undo = page.getByRole(...named("button", t("passages.undo")));
      await expect.element(undo).toBeVisible();

      await page
        .getByRole(...named("button", t("fights.fightMonster", { monster: monster.name })))
        .click();
      const fight: FightInProgress = {
        id: FIGHT_ID.parse("4c9f2361-9eb4-4397-9ae5-db5cef52582b"),
        monster,
        hitPointsLeft: monster.hitPoints,
      };
      await badlands.rerender(<Badlands view={{ ...VIEW, fight }} />);

      await expect.element(undo).not.toBeInTheDocument();
    },
  );

  test("undoing the flee keeps its confirmation", async () => {
    vi.mocked(changeFightAction).mockResolvedValue({ kind: "saved" });
    const badlands = await renderInSite(<Badlands view={{ ...VIEW, fight: FLED_FIGHT }} />);
    await page.getByRole(...named("button", t("fights.flee"))).click();
    await badlands.rerender(<Badlands view={VIEW} />);
    await page.getByRole(...named("button", t("passages.undo"))).click();
    const undone = page.getByText(t("fights.fleeUndone"));
    await expect.element(undone).toBeVisible();

    await badlands.rerender(<Badlands view={{ ...VIEW, fight: FLED_FIGHT }} />);

    await expect.element(undone).toBeVisible();
  });
});
