"use client";

import { type JSX, type SubmitEvent, useCallback, useId } from "react";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import type { useEntry } from "@/client/shared/use-entry.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import {
  PassageEmpty,
  PassageSection,
} from "@/shared/presentation/passages/passage-heading.tsx";
import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";

type TaskGroup = (
  items: readonly Task[],
  label: string,
  reorder?: boolean,
) => JSX.Element | null;

function PassageAdd({
  type,
  entry: { text, problem, inputRef, change, submit },
  cadence,
  setCadence,
  busy,
}: {
  readonly type: Passage["type"];
  readonly entry: ReturnType<typeof useEntry>;
  readonly cadence: Cadence | undefined;
  readonly setCadence: (value: Cadence | undefined) => void;
  readonly busy: boolean;
}): JSX.Element {
  const problemId = useId();
  const submitEntry = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      reportAsyncEventFailure(submit(event));
    },
    [submit],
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
  type,
  contents,
  name,
  group,
}: {
  readonly type: Passage["type"];
  readonly contents: readonly Task[];
  readonly name: string;
  readonly group: TaskGroup;
}): JSX.Element {
  const open = contents.filter(({ checkedOff }) => !checkedOff);
  const done = contents.filter(({ checkedOff }) => checkedOff);
  return (
    <>
      {contents.length === 0 && (
        <PassageEmpty>{PASSAGE_PAGE_COPY.empty(type)}</PassageEmpty>
      )}
      {group(open, name, true)}
      {done.length > 0 && (
        <PassageSection title={PASSAGES_COPY.done} count={done.length}>
          {group(done, PASSAGES_COPY.done)}
        </PassageSection>
      )}
    </>
  );
}

export { PassageAdd, PassageTaskGroups };
