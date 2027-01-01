import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";
import type { TimerDurations } from "@/domain/features/timer/schedule.ts";
import { menuMinutes } from "@/shared/features/timer/schedule.ts";
import type { NativeSelectField } from "@/web/base/field.tsx";
import { durationName } from "@/web/features/timer/duration-name.ts";
import { useRememberedDurations } from "@/web/features/timer/use-remembered-durations.ts";

type DurationField = ComponentProps<typeof NativeSelectField>;

function useTimerLength(
  period: "work" | "break",
  label: string,
  initial: number,
  shortest = 0,
): { minutes: number; field: DurationField } {
  const t = useTranslations();
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const minutes = chosen ?? initial;
  function choose(option: string): void {
    setChosen(Number(option));
  }
  const options = menuMinutes(period, initial, minutes)
    .filter((length) => length >= shortest)
    .map((length) => ({ value: length, label: durationName(t, length) }));
  return {
    minutes,
    field: { label, value: minutes, options, onValueChange: choose },
  };
}

function useTimerDurationFields(
  initial?: TimerDurations,
  shortestWorkMinutes?: number,
): {
  work: DurationField;
  rest: DurationField;
  durations: TimerDurations;
} {
  const t = useTranslations();
  const defaults = useRememberedDurations();
  const { workMinutes, breakMinutes } = initial ?? defaults;
  const work = useTimerLength("work", t("timer.workLabel"), workMinutes, shortestWorkMinutes);
  const rest = useTimerLength("break", t("timer.breakLabel"), breakMinutes);
  return {
    durations: { workMinutes: work.minutes, breakMinutes: rest.minutes },
    work: work.field,
    rest: rest.field,
  };
}

export { useTimerDurationFields };
