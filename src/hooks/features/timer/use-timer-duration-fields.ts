import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";
import type { NativeSelectField } from "@/components/base/field.tsx";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import { durationName } from "@/hooks/features/timer/duration-name.ts";
import { useRememberedDurations } from "@/hooks/features/timer/use-remembered-durations.ts";
import { menuMinutes } from "@/util/features/timer/schedule.ts";

type DurationField = ComponentProps<typeof NativeSelectField>;

function useTimerLength(
  period: "work" | "break",
  label: string,
  initial: number,
): { minutes: number; field: DurationField } {
  const t = useTranslations();
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const minutes = chosen ?? initial;
  function choose(option: string): void {
    setChosen(Number(option));
  }
  const options = menuMinutes(period, initial, minutes).map((length) => ({
    value: length,
    label: durationName(t, length),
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
  const t = useTranslations();
  const defaults = useRememberedDurations();
  const { workMinutes, breakMinutes } = initial ?? defaults;
  const work = useTimerLength("work", t("timer.workLabel"), workMinutes);
  const rest = useTimerLength("break", t("timer.breakLabel"), breakMinutes);
  return {
    durations: { workMinutes: work.minutes, breakMinutes: rest.minutes },
    work: work.field,
    rest: rest.field,
  };
}

export { useTimerDurationFields };
