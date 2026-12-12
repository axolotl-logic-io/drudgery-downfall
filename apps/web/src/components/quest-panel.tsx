import type { JSX } from "react";
import { EssayTools } from "@/components/essay/essay-tools.tsx";
import { QuestPanelTabs } from "@/components/quest-panel-tabs.tsx";
import { QuestPanelTimeLeft } from "@/components/quest-panel-time-left.tsx";
import { QuestTimer } from "@/components/timer/quest-timer.tsx";
import type { EssayAddress } from "@/essays/essay-store.ts";
import type { EssayToolsView } from "@/essays/essay-words.ts";
import type { QuestId, UserId } from "@/ids.ts";

// The panel beside a quest. It shows a shortcut to the running Timer and
// the Timer, with Essay tools in a separate tab beside an essay.
function QuestPanel({
  questId,
  account,
  essay,
}: {
  readonly questId: QuestId;
  readonly account: UserId;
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
          timer: <QuestTimer account={account} questId={questId} />,
        }}
      />
    </>
  );
}

export { QuestPanel };
