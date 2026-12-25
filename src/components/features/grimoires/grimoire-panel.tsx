import type { JSX } from "react";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { EssayTools } from "@/components/features/essays/essay-tools.tsx";
import { GrimoirePanelTabs } from "@/components/features/grimoires/grimoire-panel-tabs.tsx";
import { GrimoirePanelTimeLeft } from "@/components/features/grimoires/grimoire-panel-time-left.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

function GrimoirePanel({
  grimoireId,
  essay,
}: {
  readonly grimoireId: GrimoireId;
  readonly essay?:
    | {
        readonly address: EssayAddress;
        readonly view: EssayToolsView;
        readonly notes: readonly EssayNote[];
      }
    | undefined;
}): JSX.Element {
  const timer = <PanelTimer grimoireId={grimoireId} />;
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
