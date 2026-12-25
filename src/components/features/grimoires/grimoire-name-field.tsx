"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { TextField } from "@/components/base/field.tsx";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";

function GrimoireNameField(
  props: Omit<ComponentProps<typeof TextField>, "hint" | "maxLength" | "name">,
): JSX.Element {
  const t = useTranslations();
  return (
    <TextField
      {...props}
      hint={t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX })}
      name="name"
    />
  );
}

export { GrimoireNameField };
