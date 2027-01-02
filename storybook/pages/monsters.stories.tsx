import preview from "#.storybook/preview.tsx";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { MINOTAUR } from "#storybook/shared/skirmishes.ts";
import { GLUTTON, GNOME, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { MONSTERS } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import type { FightChoicesView } from "@/shared/features/fights/fight-choices-view.ts";
import { MonsterList } from "@/web/features/fights/monster-list.tsx";

const SLAYINGS: ReadonlyMap<Monster, number> = new Map([
  [GNOME, 4],
  [GLUTTON, 1],
  [TROGLODYTE, 0],
  [MINOTAUR, 0],
]);

const VIEW: FightChoicesView = {
  monsters: [...SLAYINGS].map(([monster, slayings]) => ({ monster, locked: false, slayings })),
  locked: MONSTERS.filter((monster) => !SLAYINGS.has(monster)),
  work: { checkOffs: 8, words: 420 },
  obstacle: undefined,
};

function modePage(mode: "live" | "correspondence"): ReturnType<typeof sitePage> {
  return sitePage(
    HOME,
    { label: t("fights.heading"), href: FIGHT_PATH },
    { label: t(`fights.modes.${mode}.name`), isWide: mode === "correspondence" },
  );
}

const meta = preview.meta({
  component: MonsterList,
  parameters: { layout: "fullscreen" },
  args: { mode: "live", view: VIEW },
});

export const Live = meta.story({ decorators: [modePage("live")] });

export const Correspondence = meta.story({
  decorators: [modePage("correspondence")],
  args: { mode: "correspondence" },
});

export const WithoutHealth = meta.story({
  decorators: [modePage("live")],
  args: { view: { ...VIEW, obstacle: "no-health" } },
});

/** A new account, which has no lure yet. */
export const WithoutLures = meta.story({
  decorators: [modePage("live")],
  args: { view: { ...VIEW, monsters: [], locked: MONSTERS } },
});
