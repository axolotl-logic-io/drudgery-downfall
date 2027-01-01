import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS } from "#storybook/shared/essays.ts";
import { THESIS_ENTRY } from "#storybook/shared/goal-entries.ts";
import { headerFrame } from "#storybook/shared/header-frame.tsx";
import { THESIS_TRAIL } from "#storybook/shared/trails.ts";
import { t } from "#tests/shared/site-text.ts";
import { goalOverviewBreadcrumb } from "@/web/features/goals/goal-overview-breadcrumb.tsx";
import { PassageSettings } from "@/web/features/passages/passage-settings.tsx";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

const ESSAY_TITLE = "Chapter two draft";
const LONG_TITLE = "Chapter two: the argument for a longer, more careful account of the sources";
const ESSAY_SETTINGS: JSX.Element = (
  <div className="ms-auto shrink-0">
    <PassageSettings
      essay={ADDRESS}
      title={ESSAY_TITLE}
      wordGoal={null}
      workDays={[]}
      goalName={THESIS_ENTRY.goal.name}
      destinations={[]}
    />
  </div>
);
const SINGLE: readonly Breadcrumb[] = [{ label: t("timer.heading") }];
const NESTED: readonly Breadcrumb[] = [...THESIS_TRAIL, { label: ESSAY_TITLE }];
const WITH_DETAILS: readonly Breadcrumb[] = [
  ...THESIS_TRAIL.slice(0, -1),
  goalOverviewBreadcrumb(t, THESIS_ENTRY.goal),
];
const WITH_ACTION: readonly Breadcrumb[] = [
  ...THESIS_TRAIL,
  { label: ESSAY_TITLE, action: ESSAY_SETTINGS },
];
const LONG: readonly Breadcrumb[] = [...THESIS_TRAIL, { label: LONG_TITLE }];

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
