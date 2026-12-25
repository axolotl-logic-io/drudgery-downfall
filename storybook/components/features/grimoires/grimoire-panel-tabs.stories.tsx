import preview from "#.storybook/preview.tsx";
import { ADDRESS, PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { EssayTools } from "@/components/features/essays/essay-tools.tsx";
import { GrimoirePanelTabs } from "@/components/features/grimoires/grimoire-panel-tabs.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";

// The essay, notes, and timer tabs of the grimoire side panel.
const meta = preview.meta({
  component: GrimoirePanelTabs,
  decorators: [withTimer()],
});

export const Default = meta.story({
  args: {
    pages: {
      essay: <EssayTools {...PANEL_ESSAY} />,
      notes: <EssayNotes {...PANEL_ESSAY} />,
      timer: <PanelTimer grimoireId={ADDRESS.grimoireId} />,
    },
  },
});
