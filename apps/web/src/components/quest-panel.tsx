import Link from "next/link";
import type { JSX } from "react";
import { EssayTools } from "@/components/essay/essay-tools.tsx";
import { QuestPanelTabs } from "@/components/quest-panel-tabs.tsx";
import { QuestPanelTimeLeft } from "@/components/quest-panel-time-left.tsx";
import { QuestTimer } from "@/components/timer/quest-timer.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import type { EssayAddress } from "@/essays/essay-store.ts";
import type { EssayToolsView } from "@/essays/essay-words.ts";
import type { QuestId, UserId } from "@/ids.ts";
import { QUEST_MEMBERS_COPY } from "@/ui/copy/quest-members.ts";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";

// The panel beside a quest. It shows a shortcut to the running Timer and
// tabs for Quest and Timer, with Essay tools first beside an essay.
function QuestPanel({
  questId,
  people,
  account,
  essay,
}: {
  readonly questId: QuestId;
  readonly account: UserId;
  // How many are in the quest, the owner included.
  readonly people: number;
  readonly essay?:
    | { readonly address: EssayAddress; readonly view: EssayToolsView }
    | undefined;
}): JSX.Element {
  let essayTools: JSX.Element | undefined;
  if (essay !== undefined) {
    essayTools = <EssayTools {...essay} />;
  }
  return (
    <>
      <QuestPanelTimeLeft account={account} questId={questId} />
      <QuestPanelTabs
        pages={{
          essay: essayTools,
          quest: (
            <Link
              href={`/quests/${questId}?section=members`}
              className="grid min-h-(--target-size) grid-cols-control-row items-center gap-3 rounded-control border border-line/70 bg-surface/50 px-3 py-2 no-underline hover:border-primary"
            >
              <Icon name="people" className="shrink-0 text-primary" />
              <span className="grid min-w-0">
                <span className="font-heading font-semibold">
                  {QUEST_MEMBERS_COPY.heading}
                </span>{" "}
                <span className="text-muted text-xs">
                  {QUEST_OVERVIEW_COPY.membersHint(people)}
                </span>
              </span>
              <Icon className="shrink-0 text-muted" name="chevron-right" />
            </Link>
          ),
          timer: <QuestTimer account={account} questId={questId} />,
        }}
      />
    </>
  );
}

export { QuestPanel };
