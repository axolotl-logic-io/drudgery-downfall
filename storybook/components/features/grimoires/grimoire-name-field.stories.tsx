import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GRIMOIRE_NAME_MAX } from "@/shared/constants/grimoires.ts";
import { GrimoireNameField } from "@/web/features/grimoires/grimoire-name-field.tsx";

const meta = preview.meta({
  component: GrimoireNameField,
  args: { label: t("grimoire.nameLabel"), defaultValue: "Thesis" },
});

export const Named = meta.story({});

export const Refused = meta.story({
  args: {
    defaultValue: "",
    error: t("grimoireName.nameProblem", {
      problem: "missing",
      max: GRIMOIRE_NAME_MAX,
    }),
  },
});
