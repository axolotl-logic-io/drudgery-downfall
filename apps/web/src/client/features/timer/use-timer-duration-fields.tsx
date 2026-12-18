import { Combobox } from "@base-ui/react/combobox";
import { type ComponentProps, type JSX, useCallback, useState } from "react";
import { useRememberedDurations } from "@/client/features/timer/remembered-durations.ts";
import { SelectField } from "@/client/shared/ui/field.tsx";
import {
  menuMinutes,
  parseTimerMinutes,
  type TimerDurations,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

function useTimerLength(
  period: "work" | "break",
  label: string,
  initial: number,
): { minutes: number | undefined; field: ComponentProps<typeof SelectField> } {
  const [draft, setDraft] = useState<number | string | undefined>(undefined);
  const value = draft ?? initial;
  let inputValue = String(value);
  let minutes = parseTimerMinutes(inputValue);
  if (typeof value === "number") {
    inputValue = TIMER_COPY.minutes(value);
    minutes = value;
  }
  const options = menuMinutes(period, initial, minutes ?? initial).map(
    (length) => ({ value: length, label: TIMER_COPY.minutes(length) }),
  );
  const { contains } = Combobox.useFilter();
  const filter = useCallback(
    (
      option: { readonly label: string; readonly value: string | number },
      query: string,
    ): boolean =>
      contains(option.label, query) ||
      option.value === parseTimerMinutes(query),
    [contains],
  );
  const choose = useCallback((option: string): void => {
    setDraft(Number(option));
  }, []);
  return {
    minutes,
    field: {
      autoHighlight: true,
      label,
      hint: TIMER_COPY.minutesHint,
      value: minutes ?? null,
      options,
      inputValue,
      filter,
      onInputValueChange: setDraft,
      onValueChange: choose,
    },
  };
}

function useTimerDurationFields(initial?: TimerDurations): {
  fields: JSX.Element;
  durations: TimerDurations | undefined;
  defaults: TimerDurations;
} {
  const remembered = useRememberedDurations();
  const defaults = initial ?? remembered;
  const { minutes: workMinutes, field: work } = useTimerLength(
    "work",
    TIMER_COPY.workLabel,
    defaults.workMinutes,
  );
  const { minutes: breakMinutes, field: rest } = useTimerLength(
    "break",
    TIMER_COPY.breakLabel,
    defaults.breakMinutes,
  );
  let durations: TimerDurations | undefined;
  if (workMinutes !== undefined && breakMinutes !== undefined) {
    durations = { workMinutes, breakMinutes };
  }
  return {
    durations,
    defaults,
    fields: (
      <>
        <SelectField {...work} />
        <SelectField {...rest} />
      </>
    ),
  };
}

export { useTimerDurationFields };
