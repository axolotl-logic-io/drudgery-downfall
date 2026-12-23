import { FightBlockers } from "@/components/features/fights/fight-blockers.tsx";
import { STREAKS_ID } from "@/components/features/home/streaks-id.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import preview from "../../../../.storybook/preview.tsx";

// The reasons a fight can't start, each with a link to clear it when one exists.
const meta = preview.meta({
  component: FightBlockers,
  tags: ["autodocs"],
});

export const Blockers = meta.story({
  render: () => (
    <FightBlockers
      blockers={[
        {
          text: FIGHTS_COPY.noHealth,
          action: { label: FIGHTS_COPY.healAction, href: `/#${STREAKS_ID}` },
        },
        {
          text: "Add a task to a grimoire to give the fight a target.",
          action: undefined,
        },
      ]}
    />
  ),
});
