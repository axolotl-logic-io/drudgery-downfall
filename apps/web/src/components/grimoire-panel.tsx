import type { JSX } from "react";
import { EssayNotes } from "@/components/essay/essay-notes.tsx";
import { EssayTools } from "@/components/essay/essay-tools.tsx";
import { GrimoirePanelTabs } from "@/components/grimoire-panel-tabs.tsx";
import { GrimoirePanelTimeLeft } from "@/components/grimoire-panel-time-left.tsx";
import { PanelTimer } from "@/components/timer/panel-timer.tsx";
import type { EssayNote } from "@/essays/essay-note-store.ts";
import type { EssayAddress } from "@/essays/essay-store.ts";
import type { EssayToolsView } from "@/essays/essay-words.ts";
import type { GrimoireId } from "@/ids.ts";

// The panel beside a quest. It shows a shortcut to the running Timer and
// the Timer, with Essay tools and the essay's notes in their own tabs beside
// an essay.
function GrimoirePanel({
  questId,
  essay,
}: {
  readonly questId: GrimoireId;
  readonly essay?:
    | {
        readonly address: EssayAddress;
        readonly view: EssayToolsView;
        readonly notes: readonly EssayNote[];
      }
    | undefined;
}): JSX.Element {
  const timer = <PanelTimer questId={questId} />;
  if (essay === undefined) {
    return timer;
  }
  return (
    <>
      <GrimoirePanelTimeLeft />
      <GrimoirePanelTabs
        pages={{
          essay: <EssayTools {...essay} />,
          notes: <EssayNotes {...essay} />,
          timer,
        }}
      />
    </>
  );
}

export { GrimoirePanel };
