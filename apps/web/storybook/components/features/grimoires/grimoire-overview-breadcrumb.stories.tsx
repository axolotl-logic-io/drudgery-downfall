import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import preview from "../../../../.storybook/preview.tsx";
import { CREATED_AT } from "../../../fixtures/grimoire-entries.ts";
import { headerFrame } from "../../../fixtures/header-frame.tsx";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const THESIS: Grimoire = {
  id: THESIS_ID,
  name: "Thesis",
  createdAt: CREATED_AT,
  status: "active",
  sharing: { kind: "private" },
};

// A grimoire's name in the trail band of its overview, with its marks, its
// members link, and its settings.
const meta = preview.meta({
  component: TrailBand,
  args: { items: [grimoireOverviewBreadcrumb(THESIS)] },
  decorators: [headerFrame],
});

export const Private = meta.story({});

export const Shared = meta.story({
  args: {
    items: [
      grimoireOverviewBreadcrumb({ ...THESIS, sharing: { kind: "shared" } }),
    ],
  },
});

export const Joined = meta.story({
  args: {
    items: [
      grimoireOverviewBreadcrumb({
        ...THESIS,
        sharing: { kind: "joined", owner: "Ada Lovelace" },
      }),
    ],
  },
});

export const Deleted = meta.story({
  args: {
    items: [grimoireOverviewBreadcrumb({ ...THESIS, status: "deleted" })],
  },
});
