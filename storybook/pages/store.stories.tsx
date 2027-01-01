import preview from "#.storybook/preview.tsx";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { CODE } from "#storybook/shared/skirmishes.ts";
import { t } from "#tests/shared/site-text.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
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
    gold: GOLD,
    health: 60,
    potions: { healing: 2, resurrection: 1 },
    skirmishCode: undefined,
  },
});

export const Default = meta.story({ decorators: [storePage(GOLD)] });

export const DuringFight = meta.story({
  decorators: [storePage(GOLD)],
  args: { skirmishCode: CODE },
});

export const TooLittleGold = meta.story({
  decorators: [storePage(LITTLE_GOLD)],
  args: { gold: LITTLE_GOLD, health: MAX_HEALTH, potions: { healing: 0, resurrection: 0 } },
});
