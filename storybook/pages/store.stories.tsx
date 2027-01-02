import preview from "#.storybook/preview.tsx";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import { Store } from "@/web/features/potions/store.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

const GOLD = 185;
const LITTLE_GOLD = 12;

function storePage(gold: number): ReturnType<typeof signedInPage> {
  return signedInPage(<TrailBand items={[{ label: t("store.heading") }]} />, { gold });
}

const meta = preview.meta({
  component: Store,
  parameters: { layout: "fullscreen" },
  args: {
    bestiary: bestiaryOf([], ["gnome", "glutton"]),
    gold: GOLD,
    health: 60,
    potions: { healing: 2, resurrection: 1 },
  },
});

export const Default = meta.story({ decorators: [storePage(GOLD)] });

export const TooLittleGold = meta.story({
  decorators: [storePage(LITTLE_GOLD)],
  args: {
    bestiary: bestiaryOf([], ["gnome"]),
    gold: LITTLE_GOLD,
    health: MAX_HEALTH,
    potions: { healing: 0, resurrection: 0 },
  },
});

/** A new account, which needs a lure before its first fight. */
export const WithoutGold = meta.story({
  decorators: [storePage(0)],
  args: {
    bestiary: bestiaryOf([], []),
    gold: 0,
    health: MAX_HEALTH,
    potions: { healing: 0, resurrection: 0 },
  },
});
