"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type SubmitEvent, useEffect, useState } from "react";
import { type ListPassage, PASSAGE_WORD, TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
  SavedQuickAdd,
} from "@/domain/features/quick-add/quick-add.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { PASSAGE_WORD_MAX, TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { DialogStepForm } from "@/web/base/dialog-steps.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import type { ValidateText } from "@/web/features/passages/task-editor.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskText } from "@/web/features/passages/use-task-text.ts";
import { GrimoireStep } from "@/web/features/quick-add/grimoire-step.tsx";
import { PassageStep } from "@/web/features/quick-add/passage-step.tsx";
import {
  NEW_PASSAGE,
  ONE_OFF,
  type PassageChoice,
  type QuickAddStep,
  type RepeatChoice,
} from "@/web/features/quick-add/quick-add-steps.ts";
import { TaskStep } from "@/web/features/quick-add/task-step.tsx";
import type { ActionNotice, ActionOutcome } from "@/web/shared/use-action.ts";

function validateQuickAdd(t: Translate, text: string): ReturnType<ValidateText> {
  const checked = TASK_TEXT.safeParse(text);
  if (!checked.success) {
    const [issue] = checked.error.issues;
    return {
      problem: t("quickAdd.problem", {
        problem: issue?.message ?? "missing",
        max: TASK_LINE_MAX,
      }),
    };
  }
  return { text: checked.data };
}

function validatePassageName(t: Translate, name: string): ReturnType<ValidateText> {
  const checked = PASSAGE_WORD.safeParse(name);
  if (!checked.success) {
    const [issue] = checked.error.issues;
    return {
      problem: t("passages.nameProblem", {
        problem: issue?.message ?? "missing",
        max: PASSAGE_WORD_MAX,
      }),
    };
  }
  return { text: checked.data };
}

interface Destination {
  readonly passageName: string;
  readonly at: { readonly passageId: ListPassage["id"] } | { readonly newPassage: string };
}

function QuickAddForm({
  grimoires,
  initialGrimoireId,
  step,
  onStep,
  onPassageMade,
  onSave,
  clearNotice,
  busy,
}: {
  readonly grimoires: readonly QuickAddGrimoire[];
  readonly initialGrimoireId: GrimoireId | undefined;
  readonly step: QuickAddStep;
  readonly onStep: (step: QuickAddStep) => void;
  readonly onPassageMade: (grimoire: GrimoireId, passage: ListPassage) => void;
  readonly onSave: (
    request: QuickAddRequest,
    outcome: ActionOutcome<SavedQuickAdd>,
  ) => Promise<boolean>;
  readonly clearNotice: () => void;
  readonly busy: boolean;
}): JSX.Element {
  const t = useTranslations();
  const [chosenGrimoire, setChosenGrimoire] = useState(initialGrimoireId);
  const [chosenPassage, setChosenPassage] = useState<PassageChoice | undefined>();
  const [repeat, setRepeat] = useState<RepeatChoice>(ONE_OFF);
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const [problem, setProblem] = useState<string | undefined>();
  const { text, invalid, inputRef, write, check, reset } = useTaskText((entered) =>
    validateQuickAdd(t, entered),
  );
  const {
    text: newName,
    invalid: nameProblem,
    inputRef: nameRef,
    write: writeNewName,
    check: checkNewName,
    reset: resetNewName,
  } = useTaskText((entered) => validatePassageName(t, entered));
  const { noticeOf } = usePassageChangeAction();
  useEffect(() => clearNotice, [clearNotice]);
  const grimoire = grimoires.find(({ id }) => id === chosenGrimoire);
  const passages = (grimoire?.passages ?? []).filter(
    ({ type }) => type === "task" || (repeat === ONE_OFF && !checkedOff),
  );
  const passageChoice: PassageChoice =
    chosenPassage === NEW_PASSAGE
      ? NEW_PASSAGE
      : ((passages.find(({ id }) => id === chosenPassage) ?? passages[0])?.id ?? NEW_PASSAGE);

  function chooseGrimoire(id: GrimoireId): void {
    setChosenGrimoire(id);
    setChosenPassage(undefined);
    setProblem(undefined);
  }
  function choosePassage(choice: PassageChoice): void {
    setChosenPassage(choice);
    setProblem(undefined);
  }
  function writeName(event: ChangeEvent<HTMLInputElement>): void {
    writeNewName(event);
    setProblem(undefined);
  }
  function changeCheckedOff(event: ChangeEvent<HTMLInputElement>): void {
    setCheckedOff(event.target.checked);
  }
  function destination(): Destination | undefined {
    if (passageChoice === NEW_PASSAGE) {
      const newPassage = checkNewName();
      if (newPassage === undefined) {
        return undefined;
      }
      return { passageName: newPassage, at: { newPassage } };
    }
    const passage = passages.find(({ id }) => id === passageChoice);
    if (passage === undefined) {
      setProblem(t("quickAdd.choosePassage"));
      return undefined;
    }
    return {
      passageName: passage.name,
      at: { passageId: passage.id },
    };
  }
  async function add(
    { id, name: grimoireName }: QuickAddGrimoire,
    { passageName, at }: Destination,
    checkedText: string,
  ): Promise<void> {
    setProblem(undefined);
    const place = { grimoire: grimoireName, passage: passageName };
    const wasSaved = await onSave(
      {
        grimoireId: id,
        ...at,
        text: checkedText,
        ...(repeat !== ONE_OFF && { cadence: repeat }),
        ...(checkedOff && { checkedOff: true }),
      },
      {
        onSaved: ({ newPassage }: SavedQuickAdd): void => {
          if (newPassage !== undefined) {
            onPassageMade(id, newPassage);
            setChosenPassage(newPassage.id);
            resetNewName();
          }
        },
        onProblem: (refusal: ShownProblem): void => {
          setProblem(refusal.text);
        },
        notice: (saved: SavedQuickAdd): ActionNotice =>
          noticeOf(
            checkedOff ? t("quickAdd.savedCheckedOff", place) : t("quickAdd.savedToPassage", place),
            saved,
          ),
      },
    );
    if (wasSaved) {
      reset();
      setRepeat(ONE_OFF);
      setCheckedOff(false);
      onStep("task");
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const checkedText = check();
    if (checkedText === undefined) {
      onStep("task");
    } else if (step === "task") {
      onStep("grimoire");
    } else if (step === "grimoire") {
      onStep("passage");
    } else if (grimoire !== undefined) {
      const chosen = destination();
      if (chosen !== undefined) {
        reportAsyncEventFailure(add(grimoire, chosen, checkedText));
      }
    }
  }
  return (
    <DialogStepForm
      data-form="quick-add"
      data-more-steps={step === "passage" ? undefined : ""}
      noValidate={true}
      onSubmit={submit}
    >
      {step === "task" && (
        <TaskStep
          text={text}
          problem={invalid}
          inputRef={inputRef}
          onWrite={write}
          repeat={repeat}
          onRepeat={setRepeat}
          checkedOff={checkedOff}
          onCheckedOff={changeCheckedOff}
        />
      )}
      {step === "grimoire" && (
        <GrimoireStep
          grimoires={grimoires}
          chosen={chosenGrimoire}
          text={text.trim()}
          onChoose={chooseGrimoire}
        />
      )}
      {step === "passage" && grimoire !== undefined && (
        <PassageStep
          grimoireName={grimoire.name}
          passages={passages}
          hint={
            passages.length < grimoire.passages.length ? t("quickAdd.onlyTaskPassages") : undefined
          }
          chosen={passageChoice}
          onChoose={choosePassage}
          newName={newName}
          nameProblem={nameProblem}
          nameRef={nameRef}
          onNewName={writeName}
          busy={busy}
        />
      )}
      {step === "passage" && problem !== undefined && <Alert>{problem}</Alert>}
    </DialogStepForm>
  );
}

export { QuickAddForm };
