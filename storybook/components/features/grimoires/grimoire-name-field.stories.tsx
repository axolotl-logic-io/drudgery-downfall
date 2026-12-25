import preview from "#.storybook/preview.tsx";
import { GrimoireNameField } from "@/components/features/grimoires/grimoire-name-field.tsx";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
} from "@/copy/features/grimoires/grimoires.ts";

// A grimoire's name, as Grimoire settings asks for it.
const meta = preview.meta({
  component: GrimoireNameField,
  args: { label: GRIMOIRE_COPY.nameLabel, defaultValue: "Thesis" },
});

export const Named = meta.story({});

export const Refused = meta.story({
  args: { defaultValue: "", error: GRIMOIRES_COPY.needsName },
});
