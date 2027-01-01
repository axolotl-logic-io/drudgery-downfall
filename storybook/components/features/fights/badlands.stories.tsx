import preview from "#.storybook/preview.tsx";
import { Badlands } from "@/web/features/fights/badlands.tsx";

const meta = preview.meta({
  component: Badlands,
  args: { needsHealing: false },
});

export const ChooseMode = meta.story({});

export const WithoutHealth = meta.story({ args: { needsHealing: true } });
