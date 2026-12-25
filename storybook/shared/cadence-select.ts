import type { ComponentProps } from "react";
import { expect, screen } from "storybook/test";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import type { SelectField } from "@/components/base/field.tsx";

const CADENCE_OPTIONS: ComponentProps<typeof SelectField>["options"] = [
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Once a week", description: "On the same day" },
  { value: "monthly", label: "Once a month", disabled: true },
];

// Opens the select and leaves its list open, so the accessibility check
// covers the list.
async function openCadenceList({
  canvas,
  userEvent,
}: PlayContext): Promise<void> {
  await userEvent.click(canvas.getByRole("combobox", { name: "Cadence" }));
  await expect(
    await screen.findByRole("listbox", { name: "Cadence" }),
  ).toBeVisible();
}

export { CADENCE_OPTIONS, openCadenceList };
