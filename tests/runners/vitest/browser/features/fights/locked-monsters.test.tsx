import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { GLUTTON, GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { wordsInTag } from "#tests/shared/words-in-tag.ts";
import { FIGHT_MODES } from "@/shared/constants/fights.ts";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import { lurePath } from "@/shared/features/lures/lure-path.ts";
import { MonsterList } from "@/web/features/fights/monster-list.tsx";

const WORK = { checkOffs: 2, words: 0 };

describe.for(FIGHT_MODES)("the monsters to choose from for a %s fight", (mode) => {
  test("lead from a locked one to its lure in the Store", async () => {
    await renderInSite(
      <MonsterList
        mode={mode}
        view={{
          monsters: [{ monster: GNOME, locked: false, slayings: 0 }],
          locked: [GLUTTON],
          work: WORK,
          obstacle: undefined,
        }}
      />,
    );

    await expect.element(page.getByRole(...named("heading", GLUTTON.name))).toBeVisible();
    await expect
      .element(page.getByRole(...named("link", t("store.lureNamed", { monster: GLUTTON.name }))))
      .toHaveAttribute("href", lurePath(GLUTTON.id));
    await expect
      .element(page.getByRole(...named("link", t("fights.fightMonster", { monster: GNOME.name }))))
      .toBeVisible();
    await expect
      .element(
        page.getByRole(...named("link", t("fights.fightMonster", { monster: GLUTTON.name }))),
      )
      .not.toBeInTheDocument();
  });

  test("lead someone without a lure to the Store, and say how to earn gold", async () => {
    await renderInSite(
      <MonsterList
        mode={mode}
        view={{ monsters: [], locked: [GNOME, GLUTTON], work: WORK, obstacle: undefined }}
      />,
    );

    const notice = t.markup("fights.firstLure", { link: (text) => text });

    await expect.element(page.getByText(notice)).toBeVisible();
    await expect
      .element(page.getByRole(...named("link", wordsInTag(t.raw("fights.firstLure"), "link"))))
      .toHaveAttribute("href", STORE_PATH);
  });
});
