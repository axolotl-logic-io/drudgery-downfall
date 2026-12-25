import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS } from "#storybook/shared/essays.ts";
import { THESIS_ENTRY } from "#storybook/shared/grimoire-entries.ts";
import { headerFrame } from "#storybook/shared/header-frame.tsx";
import { THESIS_TRAIL } from "#storybook/shared/trails.ts";
import { grimoireOverviewBreadcrumb } from "@/components/features/grimoires/grimoire-overview-breadcrumb.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/components/features/site/breadcrumb.ts";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

const ESSAY_TITLE = "Chapter two draft";
const LONG_TITLE =
  "Chapter two: the argument for a longer, more careful account of the sources";
const ESSAY_SETTINGS: JSX.Element = (
  <div className="ms-auto shrink-0">
    <PassageSettings essay={ADDRESS} title={ESSAY_TITLE} wordGoal={null} />
  </div>
);
const SINGLE: readonly Breadcrumb[] = [{ label: TIMER_COPY.heading }];
const NESTED: readonly Breadcrumb[] = [...THESIS_TRAIL, { label: ESSAY_TITLE }];
// A shared grimoire's own page, with its marks and controls.
const WITH_DETAILS: readonly Breadcrumb[] = [
  ...THESIS_TRAIL.slice(0, -1),
  grimoireOverviewBreadcrumb(THESIS_ENTRY.grimoire),
];
const WITH_ACTION: readonly Breadcrumb[] = [
  ...THESIS_TRAIL,
  { label: ESSAY_TITLE, action: ESSAY_SETTINGS },
];
const LONG: readonly Breadcrumb[] = [...THESIS_TRAIL, { label: LONG_TITLE }];

// The trail band in a page's header: the links to the pages above the
// current page, then the current page's name.
const meta = preview.meta({
  component: TrailBand,
  args: { items: NESTED },
  decorators: [headerFrame],
});

export const TopLevel = meta.story({ args: { items: SINGLE } });

export const Nested = meta.story({});

export const WithDetails = meta.story({ args: { items: WITH_DETAILS } });

export const WithAction = meta.story({ args: { items: WITH_ACTION } });

export const LongTitle = meta.story({ args: { items: LONG } });
