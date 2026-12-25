import preview from "#.storybook/preview.tsx";
import { CREATED_AT } from "#storybook/shared/grimoire-entries.ts";
import { headerFrame } from "#storybook/shared/header-frame.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { t } from "#tests/shared/site-text.ts";
import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

const THESIS: Grimoire = {
  id: THESIS_ID,
  name: "Thesis",
  createdAt: CREATED_AT,
  status: "active",
  sharing: { kind: "private" },
};

const meta = preview.meta({
  component: TrailBand,
  args: { items: [grimoireOverviewBreadcrumb(t, THESIS)] },
  decorators: [headerFrame],
});

export const Private = meta.story({});

export const Shared = meta.story({
  args: {
    items: [
      grimoireOverviewBreadcrumb(t, { ...THESIS, sharing: { kind: "shared" } }),
    ],
  },
});

export const Joined = meta.story({
  args: {
    items: [
      grimoireOverviewBreadcrumb(t, {
        ...THESIS,
        sharing: { kind: "joined", owner: "Ada Lovelace" },
      }),
    ],
  },
});

export const Deleted = meta.story({
  args: {
    items: [grimoireOverviewBreadcrumb(t, { ...THESIS, status: "deleted" })],
  },
});
