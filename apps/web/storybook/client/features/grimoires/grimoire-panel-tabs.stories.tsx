import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { GrimoirePanelTabs } from "@/client/features/grimoires/grimoire-panel-tabs.tsx";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID, USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import preview from "../../../../.storybook/preview.tsx";

const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000593");
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000594");
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

// The essay, notes, and timer tabs of the grimoire side panel.
const meta = preview.meta({
  component: GrimoirePanelTabs,
  tags: ["autodocs"],
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <TimerContext
        value={{
          account: ACCOUNT,
          schedule: undefined,
          history: [],
          start: startTimer,
        }}
      >
        <Story />
      </TimerContext>
    ),
  ],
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
      timer: <PanelTimer questId={GRIMOIRE} />,
    },
  },
});

export const EmptyPages = meta.story({
  args: {
    pages: {
      essay: <p className="text-muted text-sm">{ESSAY_COPY.empty}</p>,
      notes: <p className="text-muted text-sm">{ESSAY_COPY.notes.empty}</p>,
      timer: <p className="text-muted text-sm">{TIMER_COPY.idle}</p>,
    },
  },
});
