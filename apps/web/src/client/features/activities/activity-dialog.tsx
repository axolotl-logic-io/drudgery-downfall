"use client";

import React, {
  type JSX,
  type RefObject,
  type SubmitEvent,
  use,
  useCallback,
  useId,
  useState,
} from "react";
import {
  editorFor,
  type PassageChanges,
} from "@/client/features/passages/passage-changes.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import { TextField } from "@/client/shared/ui/field.tsx";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  CLOCK_TIME,
  clockMinutes,
  clockTime,
} from "@/shared/domain/activities/activity-hours.ts";
import {
  ACTIVITY_REQUEST,
  type ActivityColor,
  activityColor,
} from "@/shared/domain/activities/activity-plan.ts";
import type { SpellChange } from "@/shared/domain/passages/spell.ts";
import { ACTIVITIES_COPY as COPY } from "@/shared/presentation/copy/activities.ts";
import { formatQuantity } from "@/shared/presentation/copy/count.ts";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import type { ActivityDialogChoice } from "./activity-dialog-choice.ts";

// A new activity's hours until the user chooses others: 9:00 to 10:00 AM.
const NEW_START = "09:00";
const NEW_END = "10:00";

// The activity a form asks for, as a change to the passage, or the problem
// that refuses it.
function requestedChange(
  form: FormData,
  choice: ActivityDialogChoice,
): { readonly change: SpellChange } | { readonly problem: string } {
  const named = editorFor("schedule").validate(String(form.get("name") ?? ""));
  if ("problem" in named) {
    return named;
  }
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  if (!(CLOCK_TIME.test(start) && CLOCK_TIME.test(end))) {
    return { problem: COPY.problems.times };
  }
  const request = ACTIVITY_REQUEST.safeParse({
    days: form.getAll("days").map(Number),
    startMinute: clockMinutes(start, "start"),
    endMinute: clockMinutes(end, "end"),
    passageIds: form.getAll("passages").map(String),
    taskIds: form.getAll("tasks").map(String),
  });
  if (!request.success) {
    const field = request.error.issues[0]?.path[0];
    if (field === "days") {
      return { problem: COPY.problems.days };
    }
    if (field === "startMinute" || field === "endMinute") {
      return { problem: COPY.problems.times };
    }
    return { problem: COPY.problems.links };
  }
  const { text } = named;
  const activity = request.data;
  if (choice.kind === "edit") {
    return { change: { kind: "activity", id: choice.item.id, text, activity } };
  }
  return { change: { kind: "add", text, activity } };
}

function LinkChoice({
  name,
  id,
  checked,
  title,
  detail,
}: {
  readonly name: "passages" | "tasks";
  readonly id: string;
  readonly checked: boolean;
  readonly title: string;
  readonly detail: string;
}): JSX.Element {
  const titleId = useId();
  const detailId = useId();
  return (
    <label className="flex min-h-target cursor-pointer items-center gap-3 px-2 py-1.5">
      <input
        aria-labelledby={titleId}
        aria-describedby={detailId}
        defaultChecked={checked}
        name={name}
        value={id}
        type="checkbox"
        className="size-6 shrink-0 accent-primary"
      />
      <span className="wrap-anywhere min-w-0">
        <strong id={titleId} className="block">
          {title}
        </strong>
        <small id={detailId} className="text-muted">
          {detail}
        </small>
      </span>
    </label>
  );
}

// The task passages and tasks the activity links, as checkboxes.
function LinkedWork({
  choices,
  passageIds,
  taskIds,
}: {
  readonly choices: readonly ActivityChoice[];
  readonly passageIds: ReadonlySet<string>;
  readonly taskIds: ReadonlySet<string>;
}): JSX.Element {
  const headingId = useId();
  const tasks = choices.flatMap((choice) =>
    choice.tasks.map((task) => ({
      ...task,
      source: COPY.source(choice.grimoire, choice.name),
    })),
  );
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3"
    >
      <h3 id={headingId} className="font-heading font-semibold">
        {COPY.linkedWork}
      </h3>
      <p className="text-muted text-sm">{COPY.linkIntro}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-sm">
          {COPY.wholePassages}
        </legend>
        {choices.length === 0 && (
          <p className="text-muted text-sm">{COPY.noActivePassages}</p>
        )}
        {choices.length > 0 && (
          <div className="flex max-h-56 flex-col divide-y divide-line/50 overflow-y-auto rounded-control border border-line/50 bg-field">
            {choices.map((choice) => (
              <LinkChoice
                key={choice.id}
                name="passages"
                id={choice.id}
                checked={passageIds.has(choice.id)}
                title={choice.name}
                detail={`${choice.grimoire}${COPY.separator}${formatQuantity(choice.tasks.length, "task", "tasks")}`}
              />
            ))}
          </div>
        )}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-sm">
          {COPY.individualTasks}
        </legend>
        {tasks.length === 0 && (
          <p className="text-muted text-sm">{COPY.noActiveTasks}</p>
        )}
        {tasks.length > 0 && (
          <div className="flex max-h-56 flex-col divide-y divide-line/50 overflow-y-auto rounded-control border border-line/50 bg-field">
            {tasks.map((task) => (
              <LinkChoice
                key={task.id}
                name="tasks"
                id={task.id}
                checked={taskIds.has(task.id)}
                title={task.text}
                detail={task.source}
              />
            ))}
          </div>
        )}
      </fieldset>
    </section>
  );
}

// The activity's name, hours, weekdays and color, then its linked work,
// once the choices are read.
function ActivityForm({
  choice,
  color,
  save,
  pending,
  problem,
}: {
  readonly choice: ActivityDialogChoice;
  readonly color: ActivityColor;
  readonly save: (form: FormData) => void;
  readonly pending: boolean;
  readonly problem: string | undefined;
}): JSX.Element {
  const choices = use(choice.choices);
  let name = "";
  let start = NEW_START;
  let end = NEW_END;
  let days = new Set<number>();
  let passageIds: readonly string[] = [];
  let taskIds: readonly string[] = [];
  let submitLabel: string = COPY.add;
  let pendingLabel: string = COPY.adding;
  if (choice.kind === "add") {
    name = choice.text;
  } else {
    name = choice.item.text;
    submitLabel = COPY.save;
    pendingLabel = COPY.saving;
    const { activity } = choice.item;
    if (activity !== undefined) {
      start = clockTime(activity.startMinute);
      end = clockTime(activity.endMinute);
      days = new Set(activity.days);
      ({ passageIds, taskIds } = activity);
    }
  }
  const submit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      // The dialog sits inside the add box's form in React's tree.
      event.preventDefault();
      event.stopPropagation();
      save(new FormData(event.currentTarget));
    },
    [save],
  );
  if (choices === undefined) {
    return <Alert>{COPY.choicesProblem}</Alert>;
  }
  if (pending) {
    submitLabel = pendingLabel;
  }
  return (
    <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <TextField
            label={COPY.name}
            autoComplete="off"
            maxLength={editorFor("schedule").maxLength}
            name="name"
            required={true}
            defaultValue={name}
          />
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
              hint={COPY.endHint}
              type="time"
              name="end"
              required={true}
              defaultValue={end}
            />
          </div>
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
          <p
            className="flex items-center gap-2 text-muted text-sm"
            data-activity-palette={color}
          >
            <span
              className="size-3 rounded-full bg-(--activity-fill)"
              aria-hidden="true"
            />
            {COPY.color(COPY.colors[color])}
          </p>
        </div>
        <LinkedWork
          choices={choices}
          passageIds={new Set(passageIds)}
          taskIds={new Set(taskIds)}
        />
      </div>
      {problem !== undefined && <Alert>{problem}</Alert>}
      <DialogActions>
        <DialogCancel disabled={pending}>{COPY.cancel}</DialogCancel>
        <Button type="submit" busy={pending} disabled={pending}>
          {submitLabel}
        </Button>
      </DialogActions>
    </form>
  );
}

// Adds an activity to a Schedule passage or edits one of its activities.
// A refusal stays in the dialog. A saved change closes it and publishes its
// feedback and Undo through the passage's changes. Closing gives focus back
// to the control that opened the dialog, or else to fallback.
function ActivityDialog({
  choice,
  list,
  contents,
  run,
  fallback,
  onAdded,
  onClose,
}: {
  readonly choice: ActivityDialogChoice;
  readonly list: Passage;
  readonly contents: readonly Spell[];
  readonly run: PassageChanges["runOn"];
  readonly fallback: RefObject<HTMLElement | null>;
  // Called when an activity is added.
  readonly onAdded: () => void;
  readonly onClose: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string>();
  let title = COPY.addTitle(list.name);
  let color = activityColor(contents.length);
  if (choice.kind === "edit") {
    title = COPY.editTitle;
    color = choice.item.activity?.color ?? color;
  }
  const saveForm = useCallback(
    async (form: FormData): Promise<void> => {
      const requested = requestedChange(form, choice);
      if ("problem" in requested) {
        setProblem(requested.problem);
        return;
      }
      setProblem(undefined);
      setPending(true);
      let status: string | undefined;
      if (requested.change.kind === "add") {
        status = COPY.added(requested.change.text);
      }
      const saved = await run(list, requested.change, {
        status,
        formProblem: setProblem,
      }).finally(() => {
        setPending(false);
      });
      if (saved) {
        setOpen(false);
        if (requested.change.kind === "add") {
          onAdded();
        }
      }
    },
    [choice, list, onAdded, run],
  );
  const save = useCallback(
    (form: FormData): void => {
      reportAsyncEventFailure(saveForm(form));
    },
    [saveForm],
  );
  const closed = useCallback((): false => {
    if (choice.opener?.isConnected === true) {
      choice.opener.focus();
    } else {
      fallback.current?.focus();
    }
    onClose();
    return false;
  }, [choice, fallback, onClose]);
  return (
    <FormDialog
      title={title}
      wide={true}
      closeLabel={COPY.close}
      closeDisabled={pending}
      open={open}
      onOpenChange={setOpen}
      trigger={null}
      onCloseAutoFocus={closed}
    >
      <React.Suspense
        fallback={<p className="text-muted">{COPY.loadingChoices}</p>}
      >
        <ActivityForm
          choice={choice}
          color={color}
          save={save}
          pending={pending}
          problem={problem}
        />
      </React.Suspense>
    </FormDialog>
  );
}

export { ActivityDialog };
