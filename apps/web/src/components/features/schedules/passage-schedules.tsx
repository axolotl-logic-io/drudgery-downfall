"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type JSX,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/features/schedules/schedule-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { hoursLabel } from "@/components/features/schedules/clock-times.ts";
import { ScheduleForm } from "@/components/features/schedules/schedule-form.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY as COPY } from "@/copy/features/schedules/schedules.ts";
import type {
  PassageSchedule,
  ScheduleRequest,
} from "@/domain/features/schedules/passage-schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

// The passage whose schedules these are.
interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: string;
}

type ScheduleResult = Awaited<ReturnType<typeof readPassageSchedulesAction>>;

// A schedule's hours and weekdays, such as "9:00 AM–11:00 AM · Mon, Wed".
function scheduleWhen(schedule: PassageSchedule): string {
  return COPY.when(
    hoursLabel(schedule.startMinute, schedule.endMinute),
    COPY.dayList(schedule.days),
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
      className="flex min-h-target items-center gap-2 border-t border-line/40 py-1 first:border-t-0"
      data-schedule-palette={schedule.color}
    >
      <span
        aria-hidden="true"
        className="size-3 shrink-0 rounded-full bg-(--schedule-fill)"
      />
      <span className="min-w-0 grow wrap-anywhere">{when}</span>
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
  // The form shows for a new schedule, or for the one being edited.
  const [editing, setEditing] = useState<PassageSchedule | "add">();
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
        let result: ScheduleResult;
        try {
          result = await action();
        } catch (error) {
          unstable_rethrow(error);
          result = { ok: false, message: PASSAGES_COPY.saveFailed };
        }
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
  let edited: PassageSchedule | undefined;
  if (editing !== "add") {
    edited = editing;
  }
  const editedId = edited?.id;
  const save = useCallback(
    (schedule: ScheduleRequest): void => {
      let done: string = COPY.added;
      if (editedId !== undefined) {
        done = COPY.saved;
      }
      run(
        () => savePassageScheduleAction(questId, listId, schedule, editedId),
        done,
        () => {
          setEditing(undefined);
        },
      );
    },
    [editedId, questId, listId, run],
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
    setEditing("add");
  }, []);
  const edit = useCallback((schedule: PassageSchedule): void => {
    setProblem(undefined);
    setEditing(schedule);
  }, []);
  const cancel = useCallback((): void => {
    setProblem(undefined);
    setEditing(undefined);
  }, []);
  if (!first.ok) {
    return <Alert>{COPY.loadProblem}</Alert>;
  }
  const schedules = changed ?? first.schedules;
  return (
    <>
      {schedules.length === 0 && (
        <p className="text-sm text-muted italic">{COPY.none}</p>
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
          key={editedId ?? "add"}
          schedule={edited}
          count={schedules.length}
          pending={pending}
          problem={problem}
          save={save}
          refuse={setProblem}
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
    let isCurrent = true;
    async function load(): Promise<void> {
      let result: ScheduleResult;
      try {
        result = await readPassageSchedulesAction(questId, listId);
      } catch {
        result = { ok: false, message: COPY.loadProblem };
      }
      if (isCurrent) {
        setLoaded(result);
      }
    }
    load().catch(() => undefined);
    return (): void => {
      isCurrent = false;
    };
  }, [questId, listId]);
  return (
    <section
      aria-label={COPY.heading}
      className="grid gap-3 border-t border-line/30 pt-3"
    >
      <SectionLabel as="h2">{COPY.heading}</SectionLabel>
      <p className="text-sm text-muted">{COPY.intro}</p>
      {loaded === undefined && (
        <p className="text-sm text-muted">{COPY.loading}</p>
      )}
      {loaded !== undefined && (
        <ScheduleList passage={{ questId, listId }} first={loaded} />
      )}
    </section>
  );
}

export { PassageSchedules };
