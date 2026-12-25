import preview from "#.storybook/preview.tsx";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanelTabs } from "@/components/features/grimoires/grimoire-panel-tabs.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000593");

// The essay, notes, and timer tabs of the grimoire side panel.
const meta = preview.meta({
  component: GrimoirePanelTabs,
  decorators: [withTimer()],
});

export const Default = meta.story({
  args: {
    pages: {
      essay: (
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-heading font-semibold">Chapter Two Draft</p>
          <p className="text-muted">1,420 words across 3 sections</p>
        </div>
      ),
      notes: (
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-heading font-semibold">Field Notes</p>
          <p className="text-muted">
            Cross-check parish register folio 14r before revising section 2.
          </p>
        </div>
      ),
      timer: <PanelTimer grimoireId={GRIMOIRE} />,
    },
  },
});

export const EmptyPages = meta.story({
  args: {
    pages: {
      essay: <p className="text-sm text-muted">{ESSAY_COPY.empty}</p>,
      notes: <p className="text-sm text-muted">{ESSAY_COPY.notes.empty}</p>,
      timer: <p className="text-sm text-muted">{TIMER_COPY.idle}</p>,
    },
  },
});
