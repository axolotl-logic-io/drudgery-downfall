"use client";

import {
  type ChangeEvent,
  type JSX,
  useCallback,
  useEffect,
  useState,
} from "react";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import { SelectField } from "@/components/base/field.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import type { ValidateText } from "@/components/features/passages/task-editor.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";

type SaveQuickAdd = (
  request: QuickAddRequest,
) => Promise<ActionResult<SavedPassageChange>>;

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
  saveAction,
  onBusy,
}: {
  readonly grimoires: readonly QuickAddGrimoire[];
  readonly grimoireId: string;
  readonly saveAction: SaveQuickAdd;
  // Told as a save starts and ends, so the dialog stays open for its answer.
  readonly onBusy: (busy: boolean) => void;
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
  const passageKind = chosenPassage?.type;
  // Kept as the passage changes, like the grimoire and passage, and sent only
  // into a task passage.
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const addsCheckedOff = checkedOff && chosenPassage?.type === "task";
  const { run, busy } = useGrimoireAction(saveAction, QUICK_ADD_COPY.failed);
  const { report } = usePassageChangeAction();
  useEffect(
    () => (): void => {
      report({});
    },
    [report],
  );
  useEffect(() => {
    onBusy(busy);
  }, [busy, onBusy]);
  function changeCheckedOff(event: ChangeEvent<HTMLInputElement>): void {
    setCheckedOff(event.target.checked);
  }
  const save = useCallback(
    ({ text }: TaskDraft, refuse: Refuse): Promise<boolean> => {
      report({});
      if (chosen === undefined || chosenPassage === undefined) {
        refuse(QUICK_ADD_COPY.choosePassage);
        return Promise.resolve(false);
      }
      let request: QuickAddRequest = {
        grimoireId: chosen.id,
        passageId: chosenPassage.id,
        text,
      };
      let savedTo = QUICK_ADD_COPY.savedToPassage;
      if (addsCheckedOff) {
        request = { ...request, checkedOff: true };
        savedTo = QUICK_ADD_COPY.savedCheckedOff;
      }
      return run(request, {
        savedStatus: savedTo(chosen.name, chosenPassage.name),
        formProblem: refuse,
        report,
      });
    },
    [addsCheckedOff, chosen, chosenPassage, report, run],
  );
  return (
    <TaskComposer
      before={
        <>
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
        </>
      }
      field={{
        label: QUICK_ADD_COPY.textLabel,
        hint: QUICK_ADD_COPY.textHint,
      }}
      after={
        passageKind === "task" && (
          <ChoiceField
            type="checkbox"
            name="checkedOff"
            label={QUICK_ADD_COPY.checkedOffLabel}
            hint={QUICK_ADD_COPY.checkedOffHint}
            checked={checkedOff}
            onChange={changeCheckedOff}
          />
        )
      }
      repeat={{ save: QUICK_ADD_COPY.save, saving: QUICK_ADD_COPY.saving }}
      onSave={save}
      validate={validateQuickAdd}
    />
  );
}

export { QuickAddForm };
