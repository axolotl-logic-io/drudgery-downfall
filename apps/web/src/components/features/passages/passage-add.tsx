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
import type { EditorOptions } from "@/components/features/passages/editor-options.ts";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import { validateNewText } from "@/components/features/passages/task-editor.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import {
  type AddOutcome,
  useEntry,
} from "@/hooks/features/passages/use-entry.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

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
  function validate(value: string): ReturnType<EditorOptions["validate"]> {
    return validateNewText(contents, value);
  }
  async function add(draft: string): Promise<AddOutcome> {
    const isAdded = await onSave(
      passage,
      {
        kind: "add",
        text: draft,
        ...(isTask && cadence !== undefined && { cadence }),
      },
      { status: PASSAGE_PAGE_COPY.added(draft, passage.name) },
    );
    if (isAdded) {
      return "added";
    }
    return "refused";
  }
  const { text, problem, inputRef, change, submit } = useEntry(validate, add);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    fieldRef,
    (): HTMLInputElement | null => inputRef.current,
    [inputRef],
  );
  const problemId = useId();
  function submitEntry(event: SubmitEvent<HTMLFormElement>): void {
    reportAsyncEventFailure(submit(event));
  }
  const field = PASSAGES_COPY.addTask;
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
            inAddBox={true}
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
