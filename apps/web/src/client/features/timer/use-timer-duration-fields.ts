import { type ComponentProps, useCallback, useState } from "react";
import { useRememberedDurations } from "@/client/features/timer/remembered-durations.ts";
import type { NativeSelectField } from "@/client/shared/ui/field.tsx";
import {
  menuMinutes,
  type TimerDurations,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

type DurationField = ComponentProps<typeof NativeSelectField>;

// One period's length: the presets, plus the starting length when it is not
// one of them, so the field never shows blank. Until the user chooses, the
// field follows the starting length.
function useTimerLength(
  period: "work" | "break",
  label: string,
  initial: number,
): { minutes: number; field: DurationField } {
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const minutes = chosen ?? initial;
  const choose = useCallback((option: string): void => {
    setChosen(Number(option));
  }, []);
  const options = menuMinutes(period, initial, minutes).map((length) => ({
    value: length,
    label: TIMER_COPY.minutes(length),
  }));
  return {
    minutes,
    field: { label, value: minutes, options, onValueChange: choose },
  };
}

function useTimerDurationFields(initial?: TimerDurations): {
  work: DurationField;
  rest: DurationField;
  durations: TimerDurations;
} {
  const defaults = useRememberedDurations();
  const { workMinutes, breakMinutes } = initial ?? defaults;
  const work = useTimerLength("work", TIMER_COPY.workLabel, workMinutes);
  const rest = useTimerLength("break", TIMER_COPY.breakLabel, breakMinutes);
  return {
    durations: { workMinutes: work.minutes, breakMinutes: rest.minutes },
    work: work.field,
    rest: rest.field,
  };
}

export { useTimerDurationFields };
