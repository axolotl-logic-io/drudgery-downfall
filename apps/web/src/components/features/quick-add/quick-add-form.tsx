"use client";

import {
  type ChangeEvent,
  type JSX,
  useCallback,
  useEffect,
  useId,
  useState,
} from "react";
import { SelectField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { GrimoireActionResult } from "@/domain/features/grimoires/grimoire-action.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
} from "@/domain/features/passages/quick-add.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { usePassageDestination } from "@/hooks/features/passages/use-passage-destination.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { checkQuickAddText } from "@/util/features/passages/quick-add.ts";

type SaveQuickAdd = (
  request: QuickAddRequest,
) => Promise<GrimoireActionResult<SavedPassageChange>>;

function validateQuickAdd(text: string): ReturnType<EditorOptions["validate"]> {
  const checked = checkQuickAddText(text);
  if ("problem" in checked) {
    return { problem: QUICK_ADD_COPY.problem(checked.problem) };
  }
  return checked;
}

// Whether a task is added checked off, as done already, which only a task
// list offers.
function QuickAddCheckedOff({
  checked,
  onChange,
}: {
  readonly checked: boolean;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}): JSX.Element {
  const hintId = useId();
  return (
    <Stack gap={1}>
      <label className="flex min-h-target cursor-pointer items-center gap-2">
        <input
          aria-describedby={hintId}
          checked={checked}
          className="m-0 size-6 shrink-0 cursor-pointer accent-accent"
          name="checkedOff"
          onChange={onChange}
          type="checkbox"
        />
        <span>{QUICK_ADD_COPY.checkedOffLabel}</span>
      </label>
      <FieldHint id={hintId}>{QUICK_ADD_COPY.checkedOffHint}</FieldHint>
    </Stack>
  );
}

// The text to add and the list to add it to, in a quest Quick Add offers.
// Into a task list, the task can be added checked off.
// Saving shows where the text went beside the button and clears the text
// at once; a refusal brings the text back, unless a new one has been
// started, and says why.
function QuickAddForm({
  quests,
  questId,
  saveAction,
}: {
  readonly quests: readonly QuickAddGrimoire[];
  readonly questId: string;
  readonly saveAction: SaveQuickAdd;
}): JSX.Element {
  const {
    questId: chosenId,
    quest: chosen,
    scroll: chosenPassage,
    chooseGrimoire,
    passageField,
  } = usePassageDestination<
    QuickAddGrimoire["passages"][number],
    QuickAddGrimoire
  >(quests, questId);
  const { value: listId } = passageField;
  const passageKind = chosenPassage?.type;
  // Kept as the list changes, like the quest and list, and sent only into
  // a task list.
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const addsCheckedOff = checkedOff && chosenPassage?.type === "task";
  const { run } = useGrimoireAction(saveAction, QUICK_ADD_COPY.failed);
  const show = useNotification();
  const { report } = usePassageChangeAction();
  useEffect(
    () => (): void => {
      show(undefined);
    },
    [show],
  );
  const changeCheckedOff = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setCheckedOff(event.target.checked);
    },
    [],
  );
  const save = useCallback(
    ({ text }: TaskDraft, refuse: Refuse): Promise<boolean> => {
      let request: QuickAddRequest = { questId: chosenId, listId, text };
      let savedTo = QUICK_ADD_COPY.savedToPassage;
      if (addsCheckedOff) {
        request = { ...request, checkedOff: true };
        savedTo = QUICK_ADD_COPY.savedCheckedOff;
      }
      show(undefined);
      return run(request, {
        savedStatus: savedTo(chosen?.name ?? "", chosenPassage?.name ?? ""),
        formProblem: refuse,
        report,
      });
    },
    [
      addsCheckedOff,
      chosen,
      chosenId,
      chosenPassage,
      listId,
      report,
      run,
      show,
    ],
  );
  return (
    <TaskComposer
      before={
        <>
          <SelectField
            label={QUICK_ADD_COPY.grimoireLabel}
            name="questId"
            onValueChange={chooseGrimoire}
            value={chosenId}
            options={quests.map((each) => grimoireOption(each))}
          />
          <SelectField
            label={QUICK_ADD_COPY.passageLabel}
            name="listId"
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
          <QuickAddCheckedOff
            checked={checkedOff}
            onChange={changeCheckedOff}
          />
        )
      }
      repeat={{ save: QUICK_ADD_COPY.save, saving: QUICK_ADD_COPY.saving }}
      save={save}
      validate={validateQuickAdd}
    />
  );
}

export { QuickAddForm };
