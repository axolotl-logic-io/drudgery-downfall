import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";
import { GoalNameField } from "@/web/features/goals/goal-name-field.tsx";

const meta = preview.meta({
  component: GoalNameField,
  args: { label: t("goal.nameLabel"), defaultValue: "Thesis" },
});

export const Named = meta.story({});

export const Refused = meta.story({
  args: {
    defaultValue: "",
    error: t("goalName.nameProblem", {
      problem: "missing",
      max: GOAL_NAME_MAX,
    }),
  },
});
