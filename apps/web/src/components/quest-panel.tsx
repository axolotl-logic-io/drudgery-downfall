import type { JSX } from "react";
import { EssayTools } from "@/components/essay/essay-tools.tsx";
import { QuestPanelTabs } from "@/components/quest-panel-tabs.tsx";
import { QuestPanelTimeLeft } from "@/components/quest-panel-time-left.tsx";
import { PanelTimer } from "@/components/timer/panel-timer.tsx";
import type { EssayAddress } from "@/essays/essay-store.ts";
import type { EssayToolsView } from "@/essays/essay-words.ts";
import type { QuestId } from "@/ids.ts";

// The panel beside a quest. It shows a shortcut to the running Timer and
// the Timer, with Essay tools in a separate tab beside an essay.
function QuestPanel({
  questId,
  essay,
}: {
  readonly questId: QuestId;
  readonly essay?:
    | { readonly address: EssayAddress; readonly view: EssayToolsView }
    | undefined;
}): JSX.Element {
  const timer = <PanelTimer questId={questId} />;
  if (essay === undefined) {
    return timer;
  }
  return (
    <>
      <QuestPanelTimeLeft />
      <QuestPanelTabs
        pages={{
          essay: <EssayTools {...essay} />,
          timer,
        }}
      />
    </>
  );
}

export { QuestPanel };
