import type { JSX } from "react";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import preview from "../../../.storybook/preview.tsx";

const COLORS = ["Red", "Green", "Gold"];

// A checkbox with its label and hint, and radio buttons in the same look.
const meta = preview.meta({
  component: ChoiceField,
  args: {
    label: "Already done",
    hint: "Adds the task checked off.",
    name: "done",
    type: "checkbox",
  },
});

function radioChoices(): JSX.Element {
  return (
    <fieldset className="flex flex-wrap gap-x-4">
      <legend>Color</legend>
      {COLORS.map((color) => (
        <ChoiceField
          defaultChecked={color === "Green"}
          key={color}
          label={color}
          name="color"
          type="radio"
          value={color}
        />
      ))}
    </fieldset>
  );
}

export const Unchecked = meta.story({});

export const Checked = meta.story({ args: { defaultChecked: true } });

export const WithoutHint = meta.story({ args: { hint: undefined } });

export const Disabled = meta.story({
  args: { defaultChecked: true, disabled: true },
});

export const RadioButtons = meta.story({ render: radioChoices });
