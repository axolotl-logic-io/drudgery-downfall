"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { MOTIVATION_MAX } from "@/shared/constants/goals.ts";
import { TextAreaField } from "@/web/base/field.tsx";

function GoalWhyField(
  props: Omit<ComponentProps<typeof TextAreaField>, "label" | "maxLength" | "name" | "required">,
): JSX.Element {
  const t = useTranslations();
  return (
    <TextAreaField
      rows={3}
      {...props}
      label={t("goalWhy.label")}
      maxLength={MOTIVATION_MAX}
      name="motivation"
      required={true}
    />
  );
}

export { GoalWhyField };
