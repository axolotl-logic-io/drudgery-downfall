import { fn } from "storybook/test";
import { TimerDurationFields } from "@/client/features/timer/timer-duration-fields.tsx";
import preview from "../../../../.storybook/preview.tsx";

function minuteChoices(
  minutes: readonly string[],
): readonly { readonly value: string; readonly label: string }[] {
  return minutes.map((each) => ({ value: each, label: `${each} minutes` }));
}

const MINUTES = minuteChoices(["15", "25", "45", "50"]);
const BREAKS = minuteChoices(["5", "10", "15"]);
const onValueChange = fn();

// The work and break length fields that set a timer's schedule.
const meta = preview.meta({
  title: "Features/Timer/Timer Duration Fields",
  component: TimerDurationFields,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
});

export const DurationFields = meta.story({
  render: () => (
    <div className="grid w-72 gap-3">
      <TimerDurationFields
        rest={{
          label: "Break",
          options: BREAKS,
          value: "5",
          onValueChange,
        }}
        work={{
          label: "Work",
          options: MINUTES,
          value: "25",
          onValueChange,
        }}
      />
    </div>
  ),
});
