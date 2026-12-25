"use client";

import {
  type JSX,
  type RefObject,
  type SubmitEvent,
  useId,
  useImperativeHandle,
  useState,
} from "react";
import {
  AddBox,
  AddBoxError,
  AddBoxField,
  AddBoxRow,
} from "@/components/base/add-box.tsx";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { CadenceMenu } from "@/components/features/passages/cadence-menu.tsx";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import {
  type ValidateText,
  validateNewText,
} from "@/components/features/passages/task-editor.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { useEntry } from "@/hooks/features/passages/use-entry.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

type TaskGroup = (
  tasks: readonly Task[],
  label: string,
  order?: "reorderable" | "fixed",
) => JSX.Element | null;

// The page's add box. It keeps a draft of its own, and fieldRef gives the
// page its field to return focus to.
function PassageAdd({
  passage,
  contents,
  fieldRef,
  onSave,
  busy,
}: {
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly fieldRef: RefObject<HTMLInputElement | null>;
  readonly onSave: PassageChanges["runOn"];
  readonly busy: boolean;
}): JSX.Element {
  const isTask = passage.type === "task";
  const [cadence, setCadence] = useState<Cadence | undefined>();
  const wide = useIsWideScreen();
  function validate(value: string): ReturnType<ValidateText> {
    return validateNewText(contents, value);
  }
  const { text, problem, inputRef, change, submit } = useEntry({
    validate,
    onAdd: (draft: string, refuse: Refuse): Promise<boolean> =>
      onSave(
        passage.id,
        {
          kind: "add",
          text: draft,
          ...(isTask && cadence !== undefined && { cadence }),
        },
        {
          status: PASSAGE_PAGE_COPY.added(draft, passage.name),
          formProblem: refuse,
        },
      ),
  });
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    fieldRef,
    (): HTMLInputElement | null => inputRef.current,
    [inputRef],
  );
  const problemId = useId();
  function submitEntry(event: SubmitEvent<HTMLFormElement>): void {
    reportAsyncEventFailure(submit(event));
  }
  const field = PASSAGES_COPY.wordsOf(passage.type).addTask;
  const describedBy: string | undefined =
    problem === undefined ? undefined : problemId;
  return (
    <AddBox aria-label={field} onSubmit={submitEntry}>
      <AddBoxRow icon="plus" cadence={isTask}>
        <AddBoxField
          ref={inputRef}
          aria-label={field}
          aria-describedby={describedBy}
          aria-invalid={problem !== undefined || undefined}
          placeholder={field}
          value={text}
          onChange={change}
        />
        {isTask && (
          <CadenceMenu
            className="justify-start max-sm:col-span-2"
            align={wide ? "end" : "start"}
            cadence={cadence}
            onChange={setCadence}
            inputRef={inputRef}
            disabled={busy}
          />
        )}
        <Button type="submit" busy={busy}>
          {PASSAGE_PAGE_COPY.add}
        </Button>
      </AddBoxRow>
      {problem !== undefined && (
        <AddBoxError id={problemId}>{problem}</AddBoxError>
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
      {group(open, name, "reorderable")}
      {done.length > 0 && (
        <PassageSection title={PASSAGES_COPY.done} count={done.length}>
          {group(done, PASSAGES_COPY.done)}
        </PassageSection>
      )}
    </>
  );
}

export { PassageAdd, PassageTaskGroups };
