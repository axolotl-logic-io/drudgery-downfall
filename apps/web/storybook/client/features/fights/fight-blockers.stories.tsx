import { FightBlockers } from "@/client/features/fights/fight-blockers.tsx";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import preview from "../../../../.storybook/preview.tsx";

// The reasons a fight can't start, each with a link to clear it when one exists.
const meta = preview.meta({
  title: "Features/Fights/Fight Blockers",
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
