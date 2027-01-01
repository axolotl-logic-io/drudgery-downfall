import preview from "#.storybook/preview.tsx";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { MINOTAUR } from "#storybook/shared/skirmishes.ts";
import { t } from "#tests/shared/site-text.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import { fightModePath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

const VIEW = { obstacle: undefined, work: { recurring: 3, oneOff: 5, words: 420 } };

function startPage(mode: "live" | "correspondence"): ReturnType<typeof sitePage> {
  return sitePage(
    { label: t("fights.heading"), href: FIGHT_PATH },
    { label: t(`fights.modes.${mode}.name`), href: fightModePath(mode) },
    { label: t("skirmish.startHeading") },
  );
}

const meta = preview.meta({
  component: StartSkirmish,
  parameters: { layout: "fullscreen" },
  args: { mode: "live", monster: MINOTAUR, view: VIEW },
});

export const Live = meta.story({ decorators: [startPage("live")] });

export const Correspondence = meta.story({
  decorators: [startPage("correspondence")],
  args: { mode: "correspondence" },
});

export const DuringFight = meta.story({
  decorators: [startPage("live")],
  args: { view: { ...VIEW, obstacle: "fighting" } },
});
