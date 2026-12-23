"use client";

import { type JSX, type SubmitEvent, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import {
  CLOCK_TIME,
  clockMinutes,
  clockTime,
} from "@/components/features/schedules/clock-time.ts";
import { scheduleColor } from "@/components/features/schedules/passage-schedule.ts";
import { SCHEDULE_COLORS } from "@/constants/features/schedules/schedules.ts";
import { SCHEDULES_COPY as COPY } from "@/copy/features/schedules/schedules.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
  type ScheduleColor,
  type ScheduleRequest,
} from "@/domain/features/schedules/passage-schedule.ts";

// A new schedule's hours until the user chooses others: 9:00 to 10:00 AM.
const NEW_START = "09:00";
const NEW_END = "10:00";

// The schedule a form asks for, or the problem that refuses it. The server
// checks it again.
function requested(
  form: FormData,
): { readonly schedule: ScheduleRequest } | { readonly problem: string } {
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  if (!(CLOCK_TIME.test(start) && CLOCK_TIME.test(end))) {
    return { problem: COPY.problems.times };
  }
  const { data: schedule, error } = SCHEDULE_REQUEST.safeParse({
    days: form.getAll("days").map(Number),
    startMinute: clockMinutes(start),
    endMinute: clockMinutes(end),
    color: Number(form.get("color")),
  });
  if (schedule !== undefined) {
    return { schedule };
  }
  if (error.issues[0]?.path[0] === "days") {
    return { problem: COPY.problems.days };
  }
  return { problem: COPY.problems.times };
}

function DayChoices({
  days,
}: {
  readonly days: ReadonlySet<number>;
}): JSX.Element {
  return (
    <Stack as="fieldset" gap={2}>
      <legend className="text-sm font-semibold">{COPY.days}</legend>
      <div className="flex flex-wrap gap-1">
        {COPY.weekdays.map(([day, short], index) => (
          <label
            key={day}
            className="relative flex min-h-target min-w-target cursor-pointer items-center justify-center rounded-control border border-line px-1.5 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-on-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          >
            <input
              aria-label={day}
              defaultChecked={days.has(index)}
              className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
              name="days"
              value={index}
              type="checkbox"
            />
            <span aria-hidden="true">{short}</span>
          </label>
        ))}
      </div>
    </Stack>
  );
}

function ColorChoices({
  color,
}: {
  readonly color: ScheduleColor;
}): JSX.Element {
  return (
    <Stack as="fieldset" gap={2}>
      <legend className="text-sm font-semibold">{COPY.color}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {SCHEDULE_COLORS.map((choice) => (
          <label
            key={choice}
            className="flex min-h-target cursor-pointer items-center gap-2"
            data-schedule-palette={choice}
          >
            <input
              className="m-0 size-5 shrink-0 cursor-pointer accent-primary"
              defaultChecked={choice === color}
              name="color"
              type="radio"
              value={choice}
            />
            <span
              aria-hidden="true"
              className="size-3 rounded-full bg-(--schedule-fill)"
            />
            {COPY.colors[choice]}
          </label>
        ))}
      </div>
    </Stack>
  );
}

// The hours, weekdays and header color of a new schedule or of the one
// being edited.
function ScheduleForm({
  schedule,
  count,
  pending,
  problem,
  save,
  refuse,
  cancel,
}: {
  // The schedule to edit; none for a new one.
  readonly schedule: PassageSchedule | undefined;
  readonly count: number;
  readonly pending: boolean;
  readonly problem: string | undefined;
  readonly save: (schedule: ScheduleRequest) => void;
  readonly refuse: (problem: string) => void;
  readonly cancel: () => void;
}): JSX.Element {
  let start = NEW_START;
  let end = NEW_END;
  let days = new Set<number>();
  let color = scheduleColor(count);
  let submitLabel: string = COPY.add;
  let formName: string = COPY.addForm;
  if (schedule !== undefined) {
    formName = COPY.editForm;
    start = clockTime(schedule.startMinute);
    end = clockTime(schedule.endMinute);
    days = new Set(schedule.days);
    ({ color } = schedule);
    submitLabel = COPY.save;
  }
  if (pending) {
    submitLabel = COPY.saving;
  }
  const submit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      const asked = requested(new FormData(event.currentTarget));
      if ("problem" in asked) {
        refuse(asked.problem);
      } else {
        save(asked.schedule);
      }
    },
    [refuse, save],
  );
  return (
    <form
      aria-label={formName}
      className="flex flex-col gap-4 rounded-box border border-line/50 p-3"
      onSubmit={submit}
    >
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <TextField
          label={COPY.start}
          type="time"
          name="start"
          required={true}
          defaultValue={start}
        />
        <TextField
          label={COPY.end}
          type="time"
          name="end"
          required={true}
          defaultValue={end}
        />
      </div>
      <DayChoices days={days} />
      <ColorChoices color={color} />
      {problem !== undefined && <Alert>{problem}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={cancel}>
          {COPY.cancel}
        </Button>
        <Button type="submit" busy={pending} disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export { ScheduleForm };
