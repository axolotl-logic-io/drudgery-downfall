"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useId, useRef, useState } from "react";
import type { FinishedTask, HistoryChanges } from "@/domain/features/goals/goal-history.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Heading, TextLink } from "@/web/base/typography.tsx";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

// A date field takes two digits as the year 26, which puts the task out of sight.
const EARLIEST_DAY = "2000-01-01";

function FinishedDayForm({
  task: { text, finishedOn },
  today,
  onSave,
  onClose,
}: {
  readonly task: FinishedTask;
  readonly today: LocalDate;
  readonly onSave: (date: LocalDate) => void;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useTranslations();
  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const date = new FormData(event.currentTarget).get("finishedOn");
    if (typeof date === "string" && date !== "") {
      onSave(date);
    }
    onClose();
  }
  return (
    <form className="flex flex-wrap items-end gap-2 pb-2" onSubmit={save}>
      <TextField
        label={t("goalHistory.dayOf", { text })}
        name="finishedOn"
        type="date"
        min={EARLIEST_DAY}
        max={today}
        defaultValue={finishedOn}
        required={true}
      />
      <Button type="submit" variant="secondary">
        {t("goalHistory.save")}
      </Button>
      <Button variant="link" onClick={onClose}>
        {t("goalHistory.cancel")}
      </Button>
    </form>
  );
}

function FinishedRow({
  goalId,
  task,
  today,
  changes,
}: {
  readonly goalId: GoalId;
  readonly task: FinishedTask;
  readonly today: LocalDate;
  readonly changes: HistoryChanges;
}): JSX.Element {
  const t = useTranslations();
  const changeRef = useRef<HTMLButtonElement>(null);
  const [isChanging, setIsChanging] = useState(false);
  const { id, text, finishedOn } = task;
  return (
    <li data-finished={id}>
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="flex min-w-0 flex-1 basis-60 items-start gap-2 py-2">
          <Icon name="check" tone="primary" />
          <span className="min-w-0">
            <TextLink
              href={goalPath(goalId, id)}
              quiet={true}
              className="inline-flex min-h-6 items-center wrap-anywhere"
            >
              {text}
            </TextLink>
            <span className="block text-sm text-muted">
              {t("goalHistory.finishedOn", { day: dayName(finishedOn) })}
            </span>
          </span>
        </span>
        <Button
          ref={changeRef}
          variant="link"
          size="sm"
          aria-label={t("goalHistory.changeDayOf", { text })}
          aria-expanded={isChanging}
          onClick={(): void => {
            setIsChanging((shown) => !shown);
          }}
        >
          {t("goalHistory.changeDay")}
        </Button>
        <Button
          variant="link"
          size="sm"
          aria-label={t("goalHistory.putBackNamed", { text })}
          onClick={(): void => {
            changes.putBack(id);
          }}
        >
          {t("goalHistory.putBack")}
        </Button>
      </div>
      {isChanging === true && (
        <FinishedDayForm
          task={task}
          today={today}
          onSave={(date): void => {
            changes.finishOn(id, date);
          }}
          onClose={(): void => {
            setIsChanging(false);
            changeRef.current?.focus();
          }}
        />
      )}
    </li>
  );
}

/** The tasks that someone finished in one week, latest first. */
function FinishedTasks({
  goalId,
  tasks,
  today,
  changes,
}: {
  readonly goalId: GoalId;
  readonly tasks: readonly FinishedTask[];
  readonly today: LocalDate;
  readonly changes: HistoryChanges;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <div>
      <Heading as="h3" size="group" id={headingId}>
        {t("goalHistory.finished")}
      </Heading>
      <ul aria-labelledby={headingId} className="divide-y divide-line-row">
        {tasks.map((task) => (
          <FinishedRow key={task.id} goalId={goalId} task={task} today={today} changes={changes} />
        ))}
      </ul>
    </div>
  );
}

export { FinishedTasks };
