"use client";

import {
  type JSX,
  type SubmitEvent,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/schedules/schedule-actions.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { TextField } from "@/client/shared/ui/field.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { PassageSchedule } from "@/shared/contracts/schedules.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  SCHEDULE_COLORS,
  type ScheduleColor,
  scheduleColor,
} from "@/shared/domain/schedules/passage-schedule.ts";
import {
  CLOCK_TIME,
  clockMinutes,
  clockTime,
} from "@/shared/domain/schedules/schedule-hours.ts";
import { SCHEDULES_COPY as COPY } from "@/shared/presentation/copy/schedules.ts";
import { hoursLabel } from "@/shared/presentation/dates/clock-times.ts";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import { SectionLabel } from "@/shared/presentation/ui/section-label.tsx";

// A new schedule's hours until the user chooses others: 9:00 to 10:00 AM.
const NEW_START = "09:00";
const NEW_END = "10:00";

// The passage whose schedules these are.
interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: string;
}

type ScheduleResult = Awaited<ReturnType<typeof readPassageSchedulesAction>>;

// The form shows for a new schedule, or for the one being edited.
type Editing =
  | { readonly kind: "add" }
  | { readonly kind: "edit"; readonly schedule: PassageSchedule };

// A schedule's hours and weekdays, such as "9:00 AM–11:00 AM · Mon, Wed".
function scheduleWhen(schedule: PassageSchedule): string {
  return COPY.when(
    hoursLabel(schedule.startMinute, schedule.endMinute),
    COPY.dayList(schedule.days),
  );
}

// The id of the schedule being edited, if any.
function editedId(editing: Editing | undefined): string | undefined {
  if (editing?.kind === "edit") {
    return editing.schedule.id;
  }
  return undefined;
}

// The schedule a form asks for, or the problem that refuses it. The server
// checks it again.
function requested(form: FormData):
  | {
      readonly schedule: Omit<PassageSchedule, "id" | "color"> & {
        readonly color: number;
      };
    }
  | { readonly problem: string } {
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  if (!(CLOCK_TIME.test(start) && CLOCK_TIME.test(end))) {
    return { problem: COPY.problems.times };
  }
  const days = form.getAll("days").map(Number);
  if (days.length === 0) {
    return { problem: COPY.problems.days };
  }
  const startMinute = clockMinutes(start);
  const endMinute = clockMinutes(end);
  if (startMinute >= endMinute) {
    return { problem: COPY.problems.times };
  }
  const color = Number(form.get("color"));
  return { schedule: { days, startMinute, endMinute, color } };
}

function DayChoices({
  days,
}: {
  readonly days: ReadonlySet<number>;
}): JSX.Element {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold text-sm">{COPY.days}</legend>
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
    </fieldset>
  );
}

function ColorChoices({
  color,
}: {
  readonly color: ScheduleColor;
}): JSX.Element {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold text-sm">{COPY.color}</legend>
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
    </fieldset>
  );
}

// The hours, weekdays and header color of a new schedule or of the one
// being edited.
function ScheduleForm({
  editing,
  count,
  pending,
  problem,
  save,
  cancel,
}: {
  readonly editing: Editing;
  readonly count: number;
  readonly pending: boolean;
  readonly problem: string | undefined;
  readonly save: (form: FormData) => void;
  readonly cancel: () => void;
}): JSX.Element {
  let start = NEW_START;
  let end = NEW_END;
  let days = new Set<number>();
  let color = scheduleColor(count);
  let submitLabel: string = COPY.add;
  let formName: string = COPY.addForm;
  if (editing.kind === "edit") {
    formName = COPY.editForm;
    const { schedule } = editing;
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
      save(new FormData(event.currentTarget));
    },
    [save],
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

function ScheduleRow({
  schedule,
  disabled,
  edit,
  remove,
}: {
  readonly schedule: PassageSchedule;
  readonly disabled: boolean;
  readonly edit: (schedule: PassageSchedule) => void;
  readonly remove: (schedule: PassageSchedule) => void;
}): JSX.Element {
  const when = scheduleWhen(schedule);
  const editThis = useCallback((): void => {
    edit(schedule);
  }, [edit, schedule]);
  const removeThis = useCallback((): void => {
    remove(schedule);
  }, [remove, schedule]);
  return (
    <li
      className="flex min-h-target items-center gap-2 border-line/40 border-t py-1 first:border-t-0"
      data-schedule-palette={schedule.color}
    >
      <span
        aria-hidden="true"
        className="size-3 shrink-0 rounded-full bg-(--schedule-fill)"
      />
      <span className="wrap-anywhere min-w-0 grow">{when}</span>
      <Button
        variant="icon"
        icon="pencil"
        label={COPY.edit(when)}
        disabled={disabled}
        onClick={editThis}
      />
      <Button
        variant="icon"
        icon="trash"
        label={COPY.remove(when)}
        disabled={disabled}
        onClick={removeThis}
      />
    </li>
  );
}

function ScheduleList({
  passage,
  first,
}: {
  readonly passage: PassageAddress;
  readonly first: ScheduleResult;
}): JSX.Element {
  const [changed, setChanged] = useState<readonly PassageSchedule[]>();
  const [editing, setEditing] = useState<Editing>();
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [pending, startWork] = useTransition();
  const notify = useNotification();
  const { questId, listId } = passage;
  const run = useCallback(
    (
      action: () => Promise<ScheduleResult>,
      done: string,
      after?: () => void,
    ): void => {
      setProblem(undefined);
      startWork(async () => {
        const result = await action();
        if (!result.ok) {
          setProblem(result.message);
          return;
        }
        setChanged(result.schedules);
        after?.();
        notify(done);
      });
    },
    [notify],
  );
  const save = useCallback(
    (form: FormData): void => {
      const asked = requested(form);
      if ("problem" in asked) {
        setProblem(asked.problem);
        return;
      }
      const id = editedId(editing);
      let done: string = COPY.added;
      if (id !== undefined) {
        done = COPY.saved;
      }
      run(
        () => savePassageScheduleAction(questId, listId, asked.schedule, id),
        done,
        () => {
          setEditing(undefined);
        },
      );
    },
    [editing, questId, listId, run],
  );
  const remove = useCallback(
    (schedule: PassageSchedule): void => {
      run(
        () => removePassageScheduleAction(questId, listId, schedule.id),
        COPY.removed,
      );
    },
    [questId, listId, run],
  );
  const add = useCallback((): void => {
    setProblem(undefined);
    setEditing({ kind: "add" });
  }, []);
  const edit = useCallback((schedule: PassageSchedule): void => {
    setProblem(undefined);
    setEditing({ kind: "edit", schedule });
  }, []);
  const cancel = useCallback((): void => {
    setProblem(undefined);
    setEditing(undefined);
  }, []);
  if (!first.ok) {
    return <Alert>{COPY.loadProblem}</Alert>;
  }
  const schedules = changed ?? first.schedules;
  const formKey = editedId(editing) ?? "add";
  return (
    <>
      {schedules.length === 0 && (
        <p className="text-muted text-sm italic">{COPY.none}</p>
      )}
      {schedules.length > 0 && (
        <ul className="flex flex-col">
          {schedules.map((schedule) => (
            <ScheduleRow
              key={schedule.id}
              schedule={schedule}
              disabled={pending}
              edit={edit}
              remove={remove}
            />
          ))}
        </ul>
      )}
      {editing === undefined && problem !== undefined && (
        <Alert>{problem}</Alert>
      )}
      {editing !== undefined && (
        <ScheduleForm
          key={formKey}
          editing={editing}
          count={schedules.length}
          pending={pending}
          problem={problem}
          save={save}
          cancel={cancel}
        />
      )}
      {editing === undefined && (
        <Button
          className="justify-self-start"
          variant="secondary"
          icon="clock"
          disabled={pending}
          onClick={add}
        >
          {COPY.add}
        </Button>
      )}
    </>
  );
}

// A passage's schedules in its settings: each one's hours and weekdays,
// with Edit and Remove, and a form that adds or edits one. The list is read
// once the settings open in the browser.
function PassageSchedules({ questId, listId }: PassageAddress): JSX.Element {
  const [loaded, setLoaded] = useState<ScheduleResult>();
  useEffect(() => {
    let active = true;
    async function load(): Promise<void> {
      let result: ScheduleResult;
      try {
        result = await readPassageSchedulesAction(questId, listId);
      } catch {
        result = { ok: false, message: COPY.loadProblem };
      }
      if (active) {
        setLoaded(result);
      }
    }
    load().catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [questId, listId]);
  return (
    <section
      aria-label={COPY.heading}
      className="grid gap-3 border-line/30 border-t pt-3"
    >
      <SectionLabel as="h2">{COPY.heading}</SectionLabel>
      <p className="text-muted text-sm">{COPY.intro}</p>
      {loaded === undefined && (
        <p className="text-muted text-sm">{COPY.loading}</p>
      )}
      {loaded !== undefined && (
        <ScheduleList passage={{ questId, listId }} first={loaded} />
      )}
    </section>
  );
}

export { PassageSchedules };
