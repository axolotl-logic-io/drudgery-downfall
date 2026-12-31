import preview from "#.storybook/preview.tsx";
import { CODE } from "#storybook/shared/skirmishes.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { Store } from "@/web/features/potions/store.tsx";

const meta = preview.meta({
  component: Store,
  args: {
    gold: 185,
    health: 60,
    potions: { healing: 2, resurrection: 1 },
    skirmishCode: undefined,
  },
});

export const Stocked = meta.story({});

export const InSkirmish = meta.story({ args: { skirmishCode: CODE } });

export const TooLittleGold = meta.story({
  args: { gold: 12, health: MAX_HEALTH, potions: { healing: 0, resurrection: 0 } },
});

export const WithoutHealth = meta.story({ args: { health: 0 } });
