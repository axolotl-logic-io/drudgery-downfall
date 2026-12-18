import type { JSX } from "react";
import { EssayNotes } from "@/client/features/essays/essay-notes.tsx";
import { GrimoirePanelTabs } from "@/client/features/grimoires/grimoire-panel-tabs.tsx";
import { GrimoirePanelTimeLeft } from "@/client/features/grimoires/grimoire-panel-time-left.tsx";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { EssayTools } from "@/server/views/essays/essay-tools.tsx";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { EssayNote } from "@/shared/contracts/essays/essay-note.ts";
import type { EssayToolsView } from "@/shared/domain/essays/essay-words.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";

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
