"use client";

import {
  type ChangeEvent,
  type JSX,
  type SubmitEvent,
  useEffect,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import { SelectField, TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { ValidateText } from "@/components/features/passages/task-editor.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
} from "@/domain/features/quick-add/quick-add.ts";
import type { Outcome } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";
import { useTaskText } from "@/hooks/features/passages/use-task-text.ts";

function validateQuickAdd(text: string): ReturnType<ValidateText> {
  const checked = TASK_TEXT.safeParse(text);
  if (!checked.success) {
    const [issue] = checked.error.issues;
    return { problem: QUICK_ADD_COPY.problem(issue?.message) };
  }
  return { text: checked.data };
}

// The text to add and the passage to add it to, in a grimoire Quick Add offers.
// Into a task passage, the task can be added checked off.
// Saving shows where the text went beside the button and clears the text
// at once; a refusal brings the text back, unless a new one has been
// started, and says why.
function QuickAddForm({
  grimoires,
  grimoireId,
  run,
  busy,
}: {
  readonly grimoires: readonly QuickAddGrimoire[];
  readonly grimoireId: string;
  readonly run: (
    request: QuickAddRequest,
    outcome: Outcome<SavedPassageChange>,
  ) => Promise<boolean>;
  readonly busy: boolean;
}): JSX.Element {
  const {
    grimoireId: chosenId,
    grimoire: chosen,
    passage: chosenPassage,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<
    QuickAddGrimoire["passages"][number],
    QuickAddGrimoire
  >(grimoires, grimoireId);
  // Kept as the passage changes, like the grimoire and passage, and sent only
  // into a task passage.
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const addsCheckedOff = checkedOff && chosenPassage?.type === "task";
  const {
    text,
    setText,
    invalid,
    problem,
    setProblem,
    inputRef,
    write,
    check,
  } = useTaskText(validateQuickAdd);
  const { report } = usePassageChangeAction();
  useEffect(
    () => (): void => {
      report({});
    },
    [report],
  );
  function changeCheckedOff(event: ChangeEvent<HTMLInputElement>): void {
    setCheckedOff(event.target.checked);
  }
  async function add(checked: string): Promise<void> {
    report({});
    if (chosen === undefined || chosenPassage === undefined) {
      setProblem(QUICK_ADD_COPY.choosePassage);
      return;
    }
    let request: QuickAddRequest = {
      grimoireId: chosen.id,
      passageId: chosenPassage.id,
      text: checked,
    };
    let savedTo = QUICK_ADD_COPY.savedToPassage;
    if (addsCheckedOff) {
      request = { ...request, checkedOff: true };
      savedTo = QUICK_ADD_COPY.savedCheckedOff;
    }
    inputRef.current?.focus();
    setText("");
    const wasSaved = await run(request, {
      savedStatus: savedTo(chosen.name, chosenPassage.name),
      formProblem: setProblem,
      report,
    });
    if (!wasSaved) {
      setText((newer) => newer || text);
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const checked = check();
    if (checked !== undefined) {
      reportAsyncEventFailure(add(checked));
    }
  }
  return (
    <>
      <Stack as="form" gap={3} noValidate={true} onSubmit={submit}>
        <SelectField
          label={QUICK_ADD_COPY.grimoireLabel}
          name="grimoireId"
          onValueChange={chooseGrimoire}
          value={chosenId}
          options={grimoires.map((each) => grimoireOption(each))}
        />
        <SelectField
          label={QUICK_ADD_COPY.passageLabel}
          name="passageId"
          {...passageField}
        />
        <TextField
          label={QUICK_ADD_COPY.textLabel}
          hint={QUICK_ADD_COPY.textHint}
          autoComplete="off"
          name="text"
          value={text}
          onChange={write}
          error={invalid}
          ref={inputRef}
        />
        {chosenPassage?.type === "task" && (
          <ChoiceField
            type="checkbox"
            name="checkedOff"
            label={QUICK_ADD_COPY.checkedOffLabel}
            hint={QUICK_ADD_COPY.checkedOffHint}
            checked={checkedOff}
            onChange={changeCheckedOff}
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            busy={busy}
            className="grid grid-cols-quick-add-action before:col-start-1 before:row-start-1"
            type="submit"
          >
            <span
              aria-hidden={busy}
              className="col-span-2 col-start-1 row-start-1 aria-hidden:invisible"
            >
              {QUICK_ADD_COPY.save}
            </span>
            <span
              aria-hidden={!busy}
              className="col-start-2 row-start-1 aria-hidden:invisible"
            >
              {QUICK_ADD_COPY.saving}
            </span>
          </Button>
        </div>
      </Stack>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </>
  );
}

export { QuickAddForm };
