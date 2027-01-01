"use client";

import { NumberField } from "@base-ui/react/number-field";
import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Aim, Schedule } from "@/domain/features/schedules/schedule.ts";
import { AIM_TIMES, EVERY_DAY } from "@/shared/constants/schedules.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { LABEL_FOCUS } from "@/web/base/focus-classes.ts";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { SegmentedChoice } from "@/web/base/segmented-choice.tsx";
import { inboxText } from "@/web/features/schedules/schedule-text.ts";
import { longWeekdayName, weekdayName } from "@/web/shared/utils/calendar-days.ts";

interface ScheduleFieldsProps {
  readonly kind: PassageKind;
  readonly schedule: Schedule;
  readonly onChange: (schedule: Schedule) => void;
  /**
   * Gets each number of times while someone types it or holds a button down.
   * `onChange` then gets only the number that they stop at.
   */
  readonly onDraft?: (schedule: Schedule) => void;
  readonly disabled?: boolean;
}

const STEP_BUTTON =
  "grid size-target cursor-pointer place-items-center rounded-control text-primary hover:bg-row-highlight disabled:cursor-not-allowed disabled:opacity-50";

function DayChoice({
  day,
  chosen,
  disabled,
  onToggle,
}: {
  readonly day: number;
  readonly chosen: boolean;
  readonly disabled: boolean;
  readonly onToggle: (day: number) => void;
}): JSX.Element {
  function toggle(): void {
    onToggle(day);
  }
  return (
    <label
      className={mergeClasses(
        "relative grid min-h-target min-w-0 cursor-pointer place-items-center rounded-control border border-line text-sm font-medium hover:bg-row-highlight has-checked:bg-primary has-checked:text-on-primary has-disabled:cursor-not-allowed has-disabled:opacity-50",
        LABEL_FOCUS,
      )}
    >
      <input
        type="checkbox"
        aria-label={longWeekdayName(day)}
        checked={chosen}
        disabled={disabled}
        onChange={toggle}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
      />
      <span aria-hidden="true">{weekdayName(day)}</span>
    </label>
  );
}

function AimFields({
  aim,
  disabled,
  onChange,
  onDraft,
}: {
  readonly aim: Aim;
  readonly disabled: boolean;
  readonly onChange: (aim: Aim) => void;
  readonly onDraft: ((aim: Aim) => void) | undefined;
}): JSX.Element {
  const t = useTranslations();
  const legendId = useId();
  function withTimes(times: number | null): Aim {
    return { ...aim, times: Math.round(times ?? AIM_TIMES.min) };
  }
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend id={legendId} className="mb-2 p-0 text-sm font-medium">
        {t("schedule.aimField")}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <NumberField.Root
          value={aim.times}
          min={AIM_TIMES.min}
          max={AIM_TIMES.max}
          disabled={disabled}
          onValueChange={(times): void => {
            (onDraft ?? onChange)(withTimes(times));
          }}
          onValueCommitted={(times): void => {
            if (onDraft !== undefined) {
              onChange(withTimes(times));
            }
          }}
        >
          <NumberField.Group className="flex rounded-control border border-line bg-field">
            <NumberField.Decrement className={STEP_BUTTON} aria-label={t("schedule.fewer")}>
              <Icon name="minus" />
            </NumberField.Decrement>
            <NumberField.Input
              aria-label={t("schedule.times")}
              className="w-10 min-w-0 bg-transparent text-center font-semibold tabular-nums"
            />
            <NumberField.Increment className={STEP_BUTTON} aria-label={t("schedule.more")}>
              <Icon name="plus" />
            </NumberField.Increment>
          </NumberField.Group>
        </NumberField.Root>
        <span className="text-sm">{t("schedule.timesUnit", { times: aim.times })}</span>
        <SegmentedChoice
          label={t("schedule.period")}
          segments={CADENCES.map((cadence) => ({
            value: cadence,
            label: t(`schedule.per.${cadence}`),
          }))}
          value={aim.cadence}
          disabled={disabled}
          onChoose={(cadence): void => {
            onChange({ ...aim, cadence });
          }}
        />
      </div>
    </fieldset>
  );
}

/** The days that an item is for, and for a habit, how often someone aims to do it. */
function ScheduleFields({
  kind,
  schedule,
  onChange,
  onDraft,
  disabled = false,
}: ScheduleFieldsProps): JSX.Element {
  const t = useTranslations();
  const { days, aim } = schedule;
  function toggleDay(day: number): void {
    const others = days.filter((each) => each !== day);
    const next = others.length < days.length ? others : [...days, day];
    onChange({ ...schedule, days: next.toSorted((one, other) => one - other) });
  }
  return (
    <>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-medium">
          {t(kind === "habit" ? "schedule.possibleDays" : "schedule.workDays")}
        </legend>
        <div className="grid grid-cols-7 gap-1">
          {EVERY_DAY.map((day) => (
            <DayChoice
              key={day}
              day={day}
              chosen={days.includes(day)}
              disabled={disabled}
              onToggle={toggleDay}
            />
          ))}
        </div>
      </fieldset>
      {aim !== undefined && (
        <AimFields
          aim={aim}
          disabled={disabled}
          onChange={(changed): void => {
            onChange({ ...schedule, aim: changed });
          }}
          onDraft={
            onDraft &&
            ((changed): void => {
              onDraft({ ...schedule, aim: changed });
            })
          }
        />
      )}
      <FieldHint aria-live="polite">{inboxText(t, kind, schedule)}</FieldHint>
    </>
  );
}

export { ScheduleFields };
