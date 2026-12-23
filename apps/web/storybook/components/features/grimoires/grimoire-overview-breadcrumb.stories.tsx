import type { ComponentType, JSX } from "react";
import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import preview from "../../../../.storybook/preview.tsx";
import { CREATED_AT } from "../../../fixtures/grimoire-entries.ts";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const THESIS: Grimoire = {
  id: THESIS_ID,
  name: "Thesis",
  createdAt: CREATED_AT,
  status: "active",
  life: false,
  sharing: { kind: "private" },
};

// A header's frame, so the band takes the header's full width.
function headerFrame(Story: ComponentType): JSX.Element {
  return (
    <header className="flex w-full min-w-0">
      <Story />
    </header>
  );
}

// A grimoire's name in the trail band of its overview, with its marks, its
// members link, and its settings.
const meta = preview.meta({
  component: TrailBand,
  tags: ["autodocs"],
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
