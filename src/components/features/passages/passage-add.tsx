"use client";

import {
  type JSX,
  type RefObject,
  type SubmitEvent,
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
  type ValidateText,
  validateNewText,
} from "@/components/features/passages/task-editor.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useTaskText } from "@/hooks/features/passages/use-task-text.ts";
import { useFieldIds } from "@/hooks/shared/use-field-ids.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

// The page's add box, which adds tasks one after another: Enter or its button
// adds the text, then empties the field and keeps focus in it, so the next task
// can follow at once. A refused text stays, with the reason. fieldRef gives the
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
  const {
    text,
    setText,
    invalid,
    problem,
    setProblem,
    inputRef,
    write,
    check,
  } = useTaskText(validate);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    fieldRef,
    (): HTMLInputElement | null => inputRef.current,
    [inputRef],
  );
  async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const checked = check();
    if (checked === undefined) {
      return;
    }
    inputRef.current?.focus();
    const wasSaved = await onSave(
      passage.id,
      {
        kind: "add",
        text: checked,
        ...(isTask && cadence !== undefined && { cadence }),
      },
      {
        status: PASSAGE_PAGE_COPY.added(checked, passage.name),
        formProblem: setProblem,
      },
    );
    if (wasSaved) {
      // Keep what was typed while the task saved.
      setText((current) => (current === text ? "" : current));
    }
    if (document.activeElement === document.body) {
      inputRef.current?.focus();
    }
  }
  function submitEntry(event: SubmitEvent<HTMLFormElement>): void {
    reportAsyncEventFailure(submit(event));
  }
  const error = invalid ?? problem;
  const { errorId, wiring } = useFieldIds({ error });
  const field = PASSAGES_COPY.wordsOf(passage.type).addTask;
  return (
    <AddBox aria-label={field} onSubmit={submitEntry}>
      <AddBoxRow icon="plus" cadence={isTask}>
        <AddBoxField
          {...wiring}
          ref={inputRef}
          aria-label={field}
          placeholder={field}
          value={text}
          onChange={write}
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
      {error !== undefined && <AddBoxError id={errorId}>{error}</AddBoxError>}
    </AddBox>
  );
}

export { PassageAdd };
