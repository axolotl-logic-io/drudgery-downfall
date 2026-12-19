import { HomePins } from "@/client/features/home/home-pins.tsx";
import type { HomePin, HomeSection } from "@/shared/domain/home/home-pins.ts";
import type { HomeSectionView } from "@/shared/presentation/home/home-section-view.ts";
import preview from "../../../../.storybook/preview.tsx";

const SECTIONS: Readonly<Record<HomeSection, HomeSectionView>> = {
  vitals: {
    size: "Level 6 · 480 XP",
    body: (
      <p className="text-muted text-sm">
        Level 6 scholar — 120 XP until the next level.
      </p>
    ),
  },
  fight: {
    size: "In progress",
    body: (
      <p className="text-muted text-sm">
        Facing the Ink Golem — 14 / 30 HP remaining.
      </p>
    ),
  },
  activities: {
    size: "3 tasks today",
    body: (
      <p className="text-muted text-sm">
        Deep writing (2 open) and Household (1 open).
      </p>
    ),
  },
  daily: {
    size: "2 daily tasks",
    body: (
      <p className="text-muted text-sm">
        Draft 300 words (6-day streak) and Morning walk.
      </p>
    ),
  },
  weekly: {
    size: "1 weekly task",
    body: (
      <p className="text-muted text-sm">
        Send weekly progress note (4-week streak).
      </p>
    ),
  },
  monthly: {
    size: "1 monthly task",
    body: (
      <p className="text-muted text-sm">
        Back up Zotero library (3-month streak).
      </p>
    ),
  },
  "coming-up": {
    size: "2 prophecies",
    body: (
      <p className="text-muted text-sm">
        Submit chapter two draft in 3 days; colloquium rehearsal in 10 days.
      </p>
    ),
  },
};

const DEFAULT_PINS: readonly HomePin[] = [
  { id: "vitals", row: 0 },
  { id: "fight", row: 0 },
  { id: "activities", row: 1 },
  { id: "daily", row: 2 },
  { id: "coming-up", row: 2 },
];

const meta = preview.meta({
  title: "Features/Home/Home Pins",
  component: HomePins,
  parameters: {
    layout: "padded",
  },
  args: {
    sections: SECTIONS,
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
