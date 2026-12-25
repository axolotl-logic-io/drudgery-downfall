import preview from "#.storybook/preview.tsx";
import { ADDRESS, PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { EssayPanelTabs } from "@/components/features/essays/essay-panel-tabs.tsx";
import { EssayTools } from "@/components/features/essays/essay-tools.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";

const meta = preview.meta({
  component: EssayPanelTabs,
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
