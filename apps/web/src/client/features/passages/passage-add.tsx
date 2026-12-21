"use client";

import {
  type JSX,
  type SubmitEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import type { useDateDialogs } from "@/client/features/passages/date-dialog-state.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import type { useEntry } from "@/client/shared/use-entry.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import { splitPast } from "@/shared/domain/passages/dates.ts";
import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { PassageSection } from "@/shared/presentation/passages/passage-heading.tsx";
import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

type TaskGroup = (
  items: readonly Task[],
  label: string,
  reorder?: boolean,
) => JSX.Element | null;

function PassageAdd({
  type,
  entry: { text, problem, inputRef, change, submit },
  addInDialog,
  cadence,
  setCadence,
  busy,
}: {
  readonly type: Passage["type"];
  readonly entry: ReturnType<typeof useEntry>;
  // Opens the passage's Add dialog with the text, for passages whose
  // tasks need more than text, or undefined to add the text at once.
  readonly addInDialog:
    | ((text: string, opener: HTMLElement | null) => void)
    | undefined;
  readonly cadence: Cadence | undefined;
  readonly setCadence: (value: Cadence | undefined) => void;
  readonly busy: boolean;
}): JSX.Element {
  const problemId = useId();
  const submitEntry = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      if (addInDialog === undefined) {
        reportAsyncEventFailure(submit(event));
      } else {
        event.preventDefault();
        addInDialog(text.trim(), inputRef.current);
      }
    },
    [addInDialog, inputRef, submit, text],
  );
  const field = PASSAGES_COPY.addTask;
  let describedBy: string | undefined;
  if (problem !== undefined) {
    describedBy = problemId;
  }
  return (
    <AddBox aria-label={field} onSubmit={submitEntry}>
      <AddBoxRow icon="plus" cadence={type === "task"}>
        <AddBoxField
          ref={inputRef}
          aria-label={field}
          aria-describedby={describedBy}
          aria-invalid={problem !== undefined || undefined}
          placeholder={field}
          value={text}
          onChange={change}
        />
        {type === "task" && (
          <CadenceMenu
            inAddBox={true}
            cadence={cadence}
            onChange={setCadence}
            inputRef={inputRef}
            disabled={busy}
          />
        )}
        <Button type="submit" disabled={busy}>
          {PASSAGE_PAGE_COPY.add}
        </Button>
      </AddBoxRow>
      {problem !== undefined && (
        <AddBoxHint
          id={problemId}
          className="font-medium text-danger"
          role="alert"
        >
          {problem}
        </AddBoxHint>
      )}
    </AddBox>
  );
}

function PassageTaskGroups({
  contents,
  name,
  type,
  today,
  fresh,
  pastOpen,
  setPastOpen,
  group,
}: {
  readonly contents: readonly Task[];
  readonly name: string;
  readonly type: Passage["type"];
  readonly today: LocalDate | undefined;
  readonly fresh: ReturnType<typeof useDateDialogs>["fresh"];
  readonly pastOpen: boolean;
  readonly setPastOpen: (value: boolean) => void;
  readonly group: TaskGroup;
}): JSX.Element {
  const passageRef = useRef<HTMLDivElement>(null);
  const pastHeadingId = useId();
  useEffect(() => {
    if (fresh !== undefined) {
      passageRef.current
        ?.querySelector('[data-date-mark][data-fresh="true"]')
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [fresh]);
  const togglePast = useCallback(
    (event: SyntheticEvent<HTMLDetailsElement>): void => {
      setPastOpen(event.currentTarget.open);
    },
    [setPastOpen],
  );
  const isDate = type === "date";
  let datesByDay: ReturnType<typeof splitPast<Task>> | undefined;
  if (isDate && today !== undefined) {
    datesByDay = splitPast(contents, today);
  }
  const open = contents.filter(({ checkedOff }) => !checkedOff);
  const done = contents.filter(({ checkedOff }) => checkedOff);
  return (
    <>
      {datesByDay !== undefined && (
        <div ref={passageRef}>
          {datesByDay.past.length > 0 && (
            <details
              aria-labelledby={pastHeadingId}
              className="group/past mb-1 border-line/60 border-b border-dashed pb-1"
              open={pastOpen}
              onToggle={togglePast}
            >
              <summary
                {...buttonAppearance({
                  variant: "item",
                  className: "list-none [&::-webkit-details-marker]:hidden",
                })}
                id={pastHeadingId}
              >
                <Icon
                  className="group-open/past:rotate-90 motion-safe:transition-transform"
                  name="chevron-right"
                />
                {DATES_COPY.pastCount(datesByDay.past.length)}
              </summary>
              {group(datesByDay.past, DATES_COPY.past)}
            </details>
          )}
          {group(datesByDay.coming, name)}
        </div>
      )}
      {!isDate && group(open, name, true)}
      {!isDate && done.length > 0 && (
        <PassageSection title={PASSAGES_COPY.done} count={done.length}>
          {group(done, PASSAGES_COPY.done)}
        </PassageSection>
      )}
    </>
  );
}

export { PassageAdd, PassageTaskGroups };
