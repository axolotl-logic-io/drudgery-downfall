"use client";

import type { ComponentProps, JSX } from "react";
import { TextField } from "@/components/base/field.tsx";
import { GRIMOIRES_COPY } from "@/copy/features/grimoires/grimoires.ts";

function GrimoireNameField(
  props: Omit<ComponentProps<typeof TextField>, "hint" | "maxLength" | "name">,
): JSX.Element {
  return <TextField {...props} hint={GRIMOIRES_COPY.nameHint} name="name" />;
}

export { GrimoireNameField };
