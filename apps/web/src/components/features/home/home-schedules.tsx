"use client";

import Link from "next/link";
import { type JSX, useCallback, useId, useOptimistic } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Stack } from "@/components/base/stack.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import {
  dayOfMonth,
  longMonthOf,
  longWeekdayOf,
} from "@/components/features/home/calendar-days.ts";
import { withCheck } from "@/components/features/passages/with-check.ts";
import { hoursLabel } from "@/components/features/schedules/clock-times.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import type {
  ScheduleTask,
  TodayPassage,
} from "@/domain/features/schedules/passage-schedule.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// The task of a scheduled passage, with the passage it sits in.
interface PlacedTask {
  readonly task: ScheduleTask;
  readonly questId: GrimoireId;
  readonly listId: string;
}

function withPassageCheck(
  passages: readonly TodayPassage[],
  change: Parameters<typeof withCheck>[1],
): readonly TodayPassage[] {
  return passages.map((passage) => ({
    ...passage,
    tasks: withCheck(passage.tasks, change),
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
    <li className="grid min-w-0 grid-cols-row-leading items-center gap-x-1.5 border-t border-line/40 py-1">
      <TaskCheck
        checked={task.checkedOff}
        busy={busy}
        id={checkId}
        label={label}
        onChange={change}
      />
      <label
        className="min-w-0 wrap-anywhere data-[completed=true]:text-muted data-[completed=true]:line-through"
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
      className="min-w-0 rounded-box border border-t-4 border-line/50 border-t-(--schedule-fill)"
      data-schedule-palette={passage.color}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-3 py-2">
        <h4 className="min-w-0 font-semibold wrap-anywhere">
          <Link
            className="inline-flex min-h-target items-center rounded-control underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            href={grimoirePath(questId, listId)}
          >
            {passage.name}
          </Link>
        </h4>
        <ul className="flex flex-wrap justify-end gap-x-2 text-sm text-muted">
          {passage.hours.map((hours) => (
            <li key={hours.id}>
              {hoursLabel(hours.startMinute, hours.endMinute)}
            </li>
          ))}
        </ul>
        <p className="w-full text-xs wrap-anywhere text-muted">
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
  const [shown, showCheck] = useOptimistic(passages, withPassageCheck);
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
      const change = {
        kind: "check",
        id,
        checkedOff: !task.checkedOff,
      } as const;
      reportAsyncEventFailure(
        run(
          { questId, listId, change },
          {
            savedStatus: PASSAGES_COPY.changed(change),
            show: (): void => {
              showCheck(change);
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
      <ul className="grid items-start gap-3 @lg:grid-cols-2">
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
    <Stack gap={3} className="@container">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <time className="text-sm text-muted" dateTime={date}>
          {HOME_COPY.scheduleDate(
            longWeekdayOf(date),
            longMonthOf(date),
            dayOfMonth(date),
          )}
        </time>
        {tasks.length > 0 && (
          <p className="text-sm text-muted" aria-live="polite">
            {HOME_COPY.checkedOffCount(checked, tasks.length)}
          </p>
        )}
      </div>
      {content}
    </Stack>
  );
}

export { HomeSchedules };
