"use client";

import {
  type JSX,
  type SubmitEvent,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import { TextField } from "@/components/base/field.tsx";
import { LABEL_FOCUS } from "@/components/base/focus-classes.ts";
import { Alert } from "@/components/base/form-message.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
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

// A weekday is a label over an unseen checkbox. Forced colors replace its
// fill, so there a chosen day takes the system's own highlight.
const DAY_LABEL =
  "relative flex min-h-target min-w-target cursor-pointer items-center justify-center rounded-control border border-line px-1.5 text-xs has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary forced-colors:has-checked:bg-system-highlight forced-colors:has-checked:text-system-highlight-text";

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
          <label key={day} className={mergeClasses(DAY_LABEL, LABEL_FOCUS)}>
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
          <ChoiceField
            key={choice}
            type="radio"
            name="color"
            value={choice}
            defaultChecked={choice === color}
            label={
              <>
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full bg-(--schedule-fill)"
                  data-schedule-palette={choice}
                />
                {COPY.colors[choice]}
              </>
            }
          />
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
  busy,
  problem,
  onSave,
  onProblem,
  onCancel,
}: {
  // The schedule to edit; none for a new one.
  readonly schedule: PassageSchedule | undefined;
  readonly count: number;
  readonly busy: boolean;
  readonly problem: string | undefined;
  readonly onSave: (schedule: ScheduleRequest) => void;
  readonly onProblem: (problem: string) => void;
  readonly onCancel: () => void;
}): JSX.Element {
  const formRef = useRef<HTMLFormElement>(null);
  // The form sits in the settings dialog, which listens on the document.
  // Escape closes only the form, or nothing while the form saves.
  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (!busy) {
        onCancel();
      }
    }
  });
  useEffect(() => {
    const form = formRef.current;
    form?.addEventListener("keydown", closeOnEscape);
    return (): void => {
      form?.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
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
  if (busy) {
    submitLabel = COPY.saving;
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const asked = requested(new FormData(event.currentTarget));
    if ("problem" in asked) {
      onProblem(asked.problem);
    } else {
      onSave(asked.schedule);
    }
  }
  return (
    <form
      aria-label={formName}
      ref={formRef}
      className="flex flex-col gap-4 rounded-box border border-line-soft p-3"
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
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {COPY.cancel}
        </Button>
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export { ScheduleForm };
