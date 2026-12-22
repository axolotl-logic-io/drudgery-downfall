"use client";

import Link from "next/link";
import { type JSX, useCallback, useId, useOptimistic } from "react";
import { usePassageChangeAction } from "@/client/hooks/use-passage-changes.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { TASK_ID } from "@/shared/domain/passages/task.ts";
import type {
  ScheduleTask,
  TodayPassage,
} from "@/shared/domain/schedules/passage-schedule.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import {
  dayOfMonth,
  longMonthOf,
  longWeekdayOf,
} from "@/shared/presentation/dates/calendar-days.ts";
import { hoursLabel } from "@/shared/presentation/dates/clock-times.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { TaskCheck } from "@/shared/presentation/ui/task-check.tsx";

// The task of a scheduled passage, with the passage it sits in.
interface PlacedTask {
  readonly task: ScheduleTask;
  readonly questId: GrimoireId;
  readonly listId: string;
}

function withCheck(
  passages: readonly TodayPassage[],
  change: { readonly id: string; readonly checkedOff: boolean },
): readonly TodayPassage[] {
  return passages.map((passage) => ({
    ...passage,
    tasks: passage.tasks.map((task) => {
      if (task.id !== change.id) {
        return task;
      }
      return { ...task, checkedOff: change.checkedOff };
    }),
  }));
}

function ScheduledTaskRow({
  placed,
  busy,
  toggle,
}: {
  readonly placed: PlacedTask;
  readonly busy: boolean;
  readonly toggle: (placed: PlacedTask) => void;
}): JSX.Element {
  const checkId = useId();
  const { task } = placed;
  const change = useCallback((): void => {
    toggle(placed);
  }, [placed, toggle]);
  let label: string = HOME_COPY.checkScheduledTask(task.text);
  if (task.checkedOff) {
    label = HOME_COPY.uncheckScheduledTask(task.text);
  }
  return (
    <li className="grid min-w-0 grid-cols-row-leading items-center gap-x-1.5 border-line/40 border-t py-1">
      <TaskCheck
        checked={task.checkedOff}
        busy={busy}
        id={checkId}
        label={label}
        onChange={change}
      />
      <label
        className="wrap-anywhere min-w-0 data-[completed=true]:text-muted data-[completed=true]:line-through"
        data-completed={task.checkedOff || undefined}
        htmlFor={checkId}
      >
        {task.text}
      </label>
    </li>
  );
}

function ScheduleCard({
  passage,
  busy,
  toggle,
}: {
  readonly passage: TodayPassage;
  readonly busy: boolean;
  readonly toggle: (placed: PlacedTask) => void;
}): JSX.Element {
  const { questId, listId } = passage;
  return (
    <li
      className="min-w-0 rounded-box border border-line/50 border-t-(--schedule-fill) border-t-4"
      data-schedule-palette={passage.color}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-3 py-2">
        <h4 className="wrap-anywhere min-w-0 font-semibold">
          <Link
            className="inline-flex min-h-target items-center rounded-control underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            href={grimoirePath(questId, listId)}
          >
            {passage.name}
          </Link>
        </h4>
        <ul className="flex flex-wrap justify-end gap-x-2 text-muted text-sm">
          {passage.hours.map((hours) => (
            <li key={hours.id}>
              {hoursLabel(hours.startMinute, hours.endMinute)}
            </li>
          ))}
        </ul>
        <p className="wrap-anywhere w-full text-muted text-xs">
          {passage.grimoire}
        </p>
      </div>
      {passage.tasks.length > 0 && (
        <ul className="flex flex-col px-1">
          {passage.tasks.map((task) => (
            <ScheduledTaskRow
              busy={busy}
              key={task.id}
              placed={{ task, questId, listId }}
              toggle={toggle}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

// The passages scheduled today, one card each, in the order of their
// earliest start. Each card lists the passage's hours today, and a task
// passage lists its tasks, which can be checked off here.
function HomeSchedules({
  passages,
  date,
}: {
  readonly passages: readonly TodayPassage[];
  readonly date: string;
}): JSX.Element {
  const [shown, showCheck] = useOptimistic(passages, withCheck);
  const { run, busy } = usePassageChangeAction();
  const tasks = shown.flatMap((passage) => passage.tasks);
  const checked = tasks.filter(({ checkedOff }) => checkedOff).length;
  const toggle = useCallback(
    ({ task, questId, listId: list }: PlacedTask): void => {
      const id = TASK_ID.safeParse(task.id).data;
      const listId = PASSAGE_ID.safeParse(list).data;
      if (id === undefined || listId === undefined) {
        return;
      }
      reportAsyncEventFailure(
        run(
          {
            questId,
            listId,
            change: { kind: "check", id, checkedOff: !task.checkedOff },
          },
          {
            show: (): void => {
              showCheck({ id: task.id, checkedOff: !task.checkedOff });
            },
          },
        ),
      );
    },
    [run, showCheck],
  );

  let content: JSX.Element;
  if (shown.length === 0) {
    content = (
      <p className="py-2 ps-3 text-muted italic">{HOME_COPY.noSchedules}</p>
    );
  } else {
    content = (
      <ul className="grid @lg:grid-cols-2 items-start gap-3">
        {shown.map((passage) => (
          <ScheduleCard
            busy={busy}
            key={passage.listId}
            passage={passage}
            toggle={toggle}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="@container flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <time className="text-muted text-sm" dateTime={date}>
          {HOME_COPY.scheduleDate(
            longWeekdayOf(date),
            longMonthOf(date),
            dayOfMonth(date),
          )}
        </time>
        {tasks.length > 0 && (
          <p className="text-muted text-sm" aria-live="polite">
            {HOME_COPY.checkedOffCount(checked, tasks.length)}
          </p>
        )}
      </div>
      {content}
    </div>
  );
}

export { HomeSchedules };
