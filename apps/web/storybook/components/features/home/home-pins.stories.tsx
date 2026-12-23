import { HomePins } from "@/components/features/home/home-pins.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import type { HomePin, HomeWidget } from "@/domain/features/home/home-pins.ts";
import preview from "../../../../.storybook/preview.tsx";

const WIDGETS: Readonly<Record<HomeWidget, HomeWidgetView>> = {
  vitals: {
    detail: "Level 6 · 480 XP",
    body: (
      <p className="text-sm text-muted">
        Level 6 scholar — 120 XP until the next level.
      </p>
    ),
  },
  fight: {
    detail: "In progress",
    body: (
      <p className="text-sm text-muted">
        Facing the Ink Golem — 14 / 30 HP remaining.
      </p>
    ),
  },
  activities: {
    detail: "2 scheduled",
    body: (
      <p className="text-sm text-muted">
        Thesis tasks (2 open) and Errands (1 open).
      </p>
    ),
  },
  daily: {
    detail: "Resets at midnight",
    body: (
      <p className="text-sm text-muted">
        Draft 300 words (6-day streak) and Morning walk.
      </p>
    ),
  },
  weekly: {
    detail: "Resets Sunday at midnight",
    body: (
      <p className="text-sm text-muted">
        Send weekly progress note (4-week streak).
      </p>
    ),
  },
  monthly: {
    detail: "Resets the 1st of each month",
    body: (
      <p className="text-sm text-muted">
        Back up Zotero library (3-month streak).
      </p>
    ),
  },
};

const DEFAULT_PINS: readonly HomePin[] = [
  { id: "vitals", row: 0 },
  { id: "fight", row: 0 },
  { id: "activities", row: 1 },
  { id: "daily", row: 2 },
  { id: "weekly", row: 2 },
];

const meta = preview.meta({
  component: HomePins,
  parameters: {
    layout: "padded",
  },
  args: {
    widgets: WIDGETS,
  },
});

export const PinnedDashboard = meta.story({
  args: {
    savedPins: DEFAULT_PINS,
  },
});

export const NothingPinned = meta.story({
  args: {
    savedPins: [],
  },
});
