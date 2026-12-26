import preview from "#.storybook/preview.tsx";
import { ADDRESS, PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayNotes } from "@/client/features/essays/essay-notes.tsx";
import { EssayPanelTabs } from "@/client/features/essays/essay-panel-tabs.tsx";
import { EssayTools } from "@/client/features/essays/essay-tools.tsx";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";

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
