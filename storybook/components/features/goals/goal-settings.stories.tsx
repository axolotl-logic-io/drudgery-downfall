import Link from "next/link";
import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { GoalSettings } from "@/web/features/goals/goal-settings.tsx";

const MEMBERS_LINK: JSX.Element = (
  <Link
    href={goalPath(THESIS_ID, "members")}
    {...buttonAppearance({
      variant: "icon",
      label: t("goalMembers.heading"),
    })}
  >
    <Icon name="people" size="choice" />
  </Link>
);

const meta = preview.meta({
  component: GoalSettings,
  parameters: {
    layout: "centered",
  },
  args: {
    goal: { id: THESIS_ID, name: "Thesis", motivation: "Finish my degree.", status: "active" },
    membersLink: MEMBERS_LINK,
  },
});

export const Active = meta.story({});

export const Open = meta.story({
  play: playOpen("dialog", t("goal.settings")),
});

export const Postponed = meta.story({
  args: {
    goal: { id: THESIS_ID, name: "Learn Piano", status: "postponed" },
  },
});

export const Completed = meta.story({
  args: {
    goal: { id: THESIS_ID, name: "First Marathon", status: "completed" },
  },
});

export const Deleted = meta.story({
  args: {
    goal: { id: THESIS_ID, name: "Old Drafts", status: "deleted" },
  },
});
