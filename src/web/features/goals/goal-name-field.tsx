"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";
import { TextField } from "@/web/base/field.tsx";

function GoalNameField(
  props: Omit<ComponentProps<typeof TextField>, "hint" | "maxLength" | "name">,
): JSX.Element {
  const t = useTranslations();
  return (
    <TextField {...props} hint={t("forms.characterLimit", { max: GOAL_NAME_MAX })} name="name" />
  );
}

export { GoalNameField };
