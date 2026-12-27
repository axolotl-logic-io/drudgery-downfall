"use client";

import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type JSX,
  type SubmitEvent,
  useEffect,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { DialogStepForm } from "@/client/base/dialog-steps.tsx";
import { Alert } from "@/client/base/form-message.tsx";
import type { Outcome } from "@/client/features/grimoires/use-grimoire-action.ts";
import type { ValidateText } from "@/client/features/passages/task-editor.ts";
import { usePassageChangeAction } from "@/client/features/passages/use-passage-changes.ts";
import { useTaskText } from "@/client/features/passages/use-task-text.ts";
import { GrimoireStep } from "@/client/features/quick-add/grimoire-step.tsx";
import { PassageStep } from "@/client/features/quick-add/passage-step.tsx";
import {
  NEW_PASSAGE,
  ONE_OFF,
  type PassageChoice,
  type QuickAddStep,
  type RepeatChoice,
} from "@/client/features/quick-add/quick-add-steps.ts";
import { TaskStep } from "@/client/features/quick-add/task-step.tsx";
import {
  type ListPassage,
  PASSAGE_WORD,
  TASK_TEXT,
} from "@/domain/features/passages/passage.ts";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
  SavedQuickAdd,
} from "@/domain/features/quick-add/quick-add.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import {
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/shared/constants/passages.ts";

function validateQuickAdd(
  t: Translate,
  text: string,
): ReturnType<ValidateText> {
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

function validatePassageName(
  t: Translate,
  name: string,
): ReturnType<ValidateText> {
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
  readonly at:
    | { readonly passageId: ListPassage["id"] }
    | { readonly newPassage: string };
}

function QuickAddForm({
  grimoires,
  grimoireId,
  step,
  onStep,
  onPassageMade,
  run,
  busy,
}: {
  readonly grimoires: readonly QuickAddGrimoire[];
  readonly grimoireId: GrimoireId | undefined;
  readonly step: QuickAddStep;
  readonly onStep: (step: QuickAddStep) => void;
  readonly onPassageMade: (grimoire: GrimoireId, passage: ListPassage) => void;
  readonly run: (
    request: QuickAddRequest,
    outcome: Outcome<SavedQuickAdd>,
  ) => Promise<boolean>;
  readonly busy: boolean;
}): JSX.Element {
  const t = useTranslations();
  const [chosenGrimoire, setChosenGrimoire] = useState(grimoireId);
  const [chosenPassage, setChosenPassage] = useState<
    PassageChoice | undefined
  >();
  const [repeat, setRepeat] = useState<RepeatChoice>(ONE_OFF);
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  const [problem, setProblem] = useState<string | undefined>();
  const { text, invalid, inputRef, write, check, reset } = useTaskText(
    (entered) => validateQuickAdd(t, entered),
  );
  const {
    text: newName,
    invalid: nameProblem,
    inputRef: nameRef,
    write: writeNewName,
    check: checkNewName,
    reset: resetNewName,
  } = useTaskText((entered) => validatePassageName(t, entered));
  const { report } = usePassageChangeAction();
  useEffect(
    () => (): void => {
      report({});
    },
    [report],
  );
  const grimoire = grimoires.find(({ id }) => id === chosenGrimoire);
  const passages = (grimoire?.passages ?? []).filter(
    ({ type }) => type === "task" || (repeat === ONE_OFF && !checkedOff),
  );
  const passageChoice: PassageChoice =
    chosenPassage === NEW_PASSAGE
      ? NEW_PASSAGE
      : ((passages.find(({ id }) => id === chosenPassage) ?? passages[0])?.id ??
        NEW_PASSAGE);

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
    report({});
    setProblem(undefined);
    const place = { grimoire: grimoireName, passage: passageName };
    const wasSaved = await run(
      {
        grimoireId: id,
        ...at,
        text: checkedText,
        ...(repeat !== ONE_OFF && { cadence: repeat }),
        ...(checkedOff && { checkedOff: true }),
      },
      {
        savedStatus: checkedOff
          ? t("quickAdd.savedCheckedOff", place)
          : t("quickAdd.savedToPassage", place),
        keep: ({ newPassage }: SavedQuickAdd): void => {
          if (newPassage !== undefined) {
            onPassageMade(id, newPassage);
            setChosenPassage(newPassage.id);
            resetNewName();
          }
        },
        formProblem: setProblem,
        report,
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
            passages.length < grimoire.passages.length
              ? t("quickAdd.onlyTaskPassages")
              : undefined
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
