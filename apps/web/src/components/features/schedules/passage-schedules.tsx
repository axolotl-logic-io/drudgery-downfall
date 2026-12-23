"use client";

import { type JSX, useEffect, useRef, useState } from "react";
import {
  readPassageSchedulesAction,
  removePassageScheduleAction,
  savePassageScheduleAction,
} from "@/actions/features/schedules/schedule-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import {
  Alert,
  EmptyText,
  LoadingStatus,
} from "@/components/base/form-message.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { hoursLabel } from "@/components/features/schedules/clock-time.ts";
import { ScheduleForm } from "@/components/features/schedules/schedule-form.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY as COPY } from "@/copy/features/schedules/schedules.ts";
import type {
  PassageSchedule,
  ScheduleRequest,
} from "@/domain/features/schedules/passage-schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { answer } from "@/hooks/shared/answer.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

// The passage whose schedules these are.
interface PassageAddress {
  readonly grimoireId: GrimoireId;
  readonly passageId: string;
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
  onEdit,
  onRemove,
}: {
  readonly schedule: PassageSchedule;
  readonly disabled: boolean;
  readonly onEdit: (schedule: PassageSchedule) => void;
  readonly onRemove: (schedule: PassageSchedule) => void;
}): JSX.Element {
  const when = scheduleWhen(schedule);
  function editThis(): void {
    onEdit(schedule);
  }
  function removeThis(): void {
    onRemove(schedule);
  }
  return (
    <li
      className="flex min-h-target items-center gap-2 border-t border-line-row py-1 first:border-t-0"
      data-schedule={schedule.id}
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
        tone="danger"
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
  onBusy,
}: {
  readonly passage: PassageAddress;
  readonly onBusy: (busy: boolean) => void;
  readonly first: ScheduleResult;
}): JSX.Element {
  const [changed, setChanged] = useState<readonly PassageSchedule[]>();
  // The form shows for a new schedule, or for the one being edited.
  const [editing, setEditing] = useState<PassageSchedule | "add">();
  const [problem, setProblem] = useState<string | undefined>();
  const { busy, request } = useRequest(PASSAGES_COPY.saveFailed, setProblem);
  useEffect(() => {
    onBusy(busy);
    return (): void => {
      onBusy(false);
    };
  }, [onBusy, busy]);
  const notify = useNotification();
  const { grimoireId, passageId } = passage;
  // The form takes focus as it opens. As it closes, focus goes back to the
  // button that opened it, once that button is enabled again.
  const boxRef = useRef<HTMLDivElement>(null);
  const focusNext = useNextFocus(!busy);
  function focusForm(): void {
    focusNext(() => boxRef.current?.querySelector<HTMLElement>("form input"));
  }
  function focusOpener(opener: PassageSchedule | "add" | undefined): void {
    focusNext(() => {
      const box = boxRef.current;
      const row: HTMLElement | null | undefined =
        opener === undefined || opener === "add"
          ? undefined
          : box?.querySelector(`[data-schedule="${opener.id}"] button`);
      return row ?? box?.querySelector<HTMLElement>("[data-add-schedule]");
    });
  }
  function run(action: () => Promise<ScheduleResult>, after: () => void): void {
    reportAsyncEventFailure(
      request(async () => {
        const result = await action();
        if (result.kind === "saved") {
          setChanged(result.schedules);
          after();
        }
        return result;
      }),
    );
  }
  const edited: PassageSchedule | undefined =
    editing === "add" ? undefined : editing;
  const editedId = edited?.id;
  function save(schedule: ScheduleRequest): void {
    const done: string = editedId === undefined ? COPY.added : COPY.saved;
    run(
      () =>
        savePassageScheduleAction(grimoireId, passageId, schedule, editedId),
      () => {
        setEditing(undefined);
        focusOpener(editing);
        notify(done);
      },
    );
  }
  // Undo adds the schedule again. It can be pressed after the settings close,
  // so its answer goes to the notification and not to the form.
  async function restore({
    days,
    startMinute,
    endMinute,
    color,
  }: PassageSchedule): Promise<void> {
    const result = await answer(
      () =>
        savePassageScheduleAction(grimoireId, passageId, {
          days,
          startMinute,
          endMinute,
          color,
        }),
      COPY.restoreFailed,
    );
    if (result.kind === "problem") {
      notify(result.text, { error: true });
      return;
    }
    setChanged(result.schedules);
    notify(COPY.restored, { focus: true });
  }
  function remove(schedule: PassageSchedule): void {
    run(
      () => removePassageScheduleAction(grimoireId, passageId, schedule.id),
      () => {
        if (editing !== "add" && editing?.id === schedule.id) {
          setEditing(undefined);
        }
        // The button that removed it is gone, so the notice takes focus.
        notify(COPY.removed, {
          focus: true,
          action: { label: PASSAGES_COPY.undo, run: () => restore(schedule) },
        });
      },
    );
  }
  function add(): void {
    setProblem(undefined);
    setEditing("add");
    focusForm();
  }
  function edit(schedule: PassageSchedule): void {
    setProblem(undefined);
    setEditing(schedule);
    focusForm();
  }
  function cancel(): void {
    setProblem(undefined);
    setEditing(undefined);
    focusOpener(editing);
  }
  if (first.kind === "problem") {
    return <Alert>{COPY.loadProblem}</Alert>;
  }
  const schedules = changed ?? first.schedules;
  return (
    <div className="grid gap-3" ref={boxRef}>
      {schedules.length === 0 && (
        <div className="text-sm">
          <EmptyText>{COPY.none}</EmptyText>
        </div>
      )}
      {schedules.length > 0 && (
        <ul className="flex flex-col">
          {schedules.map((schedule) => (
            <ScheduleRow
              key={schedule.id}
              schedule={schedule}
              disabled={busy}
              onEdit={edit}
              onRemove={remove}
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
          busy={busy}
          problem={problem}
          onSave={save}
          onProblem={setProblem}
          onCancel={cancel}
        />
      )}
      {editing === undefined && (
        <Button
          className="justify-self-start"
          variant="secondary"
          icon="clock"
          disabled={busy}
          data-add-schedule=""
          onClick={add}
        >
          {COPY.add}
        </Button>
      )}
    </div>
  );
}

// A passage's schedules in its settings: each one's hours and weekdays,
// with Edit and Remove, and a form that adds or edits one. The list is read
// once the settings open in the browser.
function PassageSchedules({
  grimoireId,
  passageId,
  onBusy,
}: PassageAddress & {
  // Hears when a schedule starts and stops saving.
  readonly onBusy: (busy: boolean) => void;
}): JSX.Element {
  const [loaded, setLoaded] = useState<ScheduleResult>();
  useEffect(() => {
    let isCurrent = true;
    async function load(): Promise<void> {
      const result = await answer(
        () => readPassageSchedulesAction(grimoireId, passageId),
        COPY.loadProblem,
      );
      if (isCurrent) {
        setLoaded(result);
      }
    }
    // Only an error that Next handles, such as a redirect, gets here.
    load().catch(() => undefined);
    return (): void => {
      isCurrent = false;
    };
  }, [grimoireId, passageId]);
  return (
    <section
      aria-label={COPY.heading}
      className="grid gap-3 border-t border-line-row pt-3"
    >
      <SectionLabel as="h2">{COPY.heading}</SectionLabel>
      <p className="text-sm text-muted">{COPY.intro}</p>
      {loaded === undefined && <LoadingStatus>{COPY.loading}</LoadingStatus>}
      {loaded !== undefined && (
        <ScheduleList
          passage={{ grimoireId, passageId }}
          first={loaded}
          onBusy={onBusy}
        />
      )}
    </section>
  );
}

export { PassageSchedules };
