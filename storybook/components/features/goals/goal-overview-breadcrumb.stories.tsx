import preview from "#.storybook/preview.tsx";
import { CREATED_AT } from "#storybook/shared/goal-entries.ts";
import { headerFrame } from "#storybook/shared/header-frame.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { t } from "#tests/shared/site-text.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { goalOverviewBreadcrumb } from "@/web/features/goals/goal-overview-breadcrumb.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

const THESIS: Goal = {
  id: THESIS_ID,
  name: "Thesis",
  createdAt: CREATED_AT,
  status: "active",
  sharing: { kind: "private" },
};

const meta = preview.meta({
  component: TrailBand,
  args: { items: [goalOverviewBreadcrumb(t, THESIS)] },
  decorators: [headerFrame],
});

export const Private = meta.story({});

export const Shared = meta.story({
  args: {
    items: [goalOverviewBreadcrumb(t, { ...THESIS, sharing: { kind: "shared" } })],
  },
});

export const Joined = meta.story({
  args: {
    items: [
      goalOverviewBreadcrumb(t, {
        ...THESIS,
        sharing: { kind: "joined", owner: "Ada Lovelace" },
      }),
    ],
  },
});

export const Deleted = meta.story({
  args: {
    items: [goalOverviewBreadcrumb(t, { ...THESIS, status: "deleted" })],
  },
});
