import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import { SKIRMISH_CODE, SKIRMISH_ID } from "@/domain/features/skirmishes/skirmish.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { FightCard } from "@/web/features/fights/fight-card.tsx";

const FIGHT: SkirmishInProgress = {
  id: SKIRMISH_ID.parse("6a12f405-0462-4ef5-b12a-fdec8273ed22"),
  code: SKIRMISH_CODE.parse("7KQ4MX"),
  monster: GNOME,
  mode: "correspondence",
  hitPointsLeft: GNOME.hitPoints,
  isHost: true,
  fighterCount: 1,
};
const NEXT_FIGHT: SkirmishInProgress = {
  ...FIGHT,
  id: SKIRMISH_ID.parse("4c9f2361-9eb4-4397-9ae5-db5cef52582b"),
};

type FightCardView = ComponentProps<typeof FightCard>["view"];

const FIGHTING: FightCardView = { fight: FIGHT, finished: undefined, needsHealing: false };
const FLED: FightCardView = {
  ...FIGHTING,
  fight: undefined,
  finished: {
    id: FIGHT.id,
    monster: GNOME,
    result: {
      outcome: "fled",
      experience: 0,
      health: 0,
      endedAt: new Date("2026-03-02T09:00:00Z"),
    },
  },
};

const flee = page.getByRole(...named("button", t("fights.flee")));
const undo = page.getByRole(...named("button", t("passages.undo")));

describe("fleeing a fight", () => {
  test("feedback and Undo belong to the fight that was fled", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValueOnce({ kind: "saved" });
    const card = await renderInSite(<FightCard view={FIGHTING} />);
    await flee.click();

    await card.rerender(<FightCard view={FLED} />);
    const status = page.getByRole("status").filter({
      hasText: t("fights.result.fled", { monster: GNOME.name }),
    });

    await expect.element(status).toBeVisible();
    await expect.element(undo).toBeEnabled();

    await card.rerender(<FightCard view={{ ...FIGHTING, fight: NEXT_FIGHT }} />);

    await expect.element(status).not.toBeInTheDocument();
    await expect.element(undo).not.toBeInTheDocument();
  });

  test("undoing the flee keeps its confirmation", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValue({ kind: "saved" });
    const card = await renderInSite(<FightCard view={FIGHTING} />);
    await flee.click();
    await card.rerender(<FightCard view={FLED} />);
    await undo.click();
    const undone = page.getByText(t("fights.fleeUndone"));
    await expect.element(undone).toBeVisible();

    await card.rerender(<FightCard view={FIGHTING} />);

    await expect.element(undone).toBeVisible();
  });

  test("a host who fights with others confirms first, and can't undo it", async () => {
    vi.mocked(changeSkirmishAction).mockResolvedValue({ kind: "saved" });
    vi.mocked(changeSkirmishAction).mockClear();
    const card = await renderInSite(
      <FightCard view={{ ...FIGHTING, fight: { ...FIGHT, fighterCount: 2 } }} />,
    );
    await flee.click();
    expect(changeSkirmishAction).not.toHaveBeenCalled();

    await page.getByRole(...named("button", t("skirmish.hostFlee.confirm"))).click();
    await card.rerender(<FightCard view={FLED} />);

    expect(changeSkirmishAction).toHaveBeenCalledWith({ kind: "flee", skirmish: FIGHT.id });
    await expect
      .element(
        page.getByRole("status").filter({
          hasText: t("fights.result.fled", { monster: GNOME.name }),
        }),
      )
      .toBeVisible();
    await expect.element(undo).not.toBeInTheDocument();
  });
});
