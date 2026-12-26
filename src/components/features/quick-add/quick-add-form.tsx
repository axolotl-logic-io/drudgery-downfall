"use client";

import { useTranslations } from "next-intl";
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
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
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
import type { Translate } from "@/i18n/translate.ts";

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
  const t = useTranslations();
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
  const [checkedOff, setCheckedOff] = useState<boolean>(false);
  function validate(entered: string): ReturnType<ValidateText> {
    return validateQuickAdd(t, entered);
  }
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
  } = useTaskText(validate);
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
      setProblem(t("quickAdd.choosePassage"));
      return;
    }
    let request: QuickAddRequest = {
      grimoireId: chosen.id,
      passageId: chosenPassage.id,
      text: checked,
    };
    let savedTo: "quickAdd.savedToPassage" | "quickAdd.savedCheckedOff" =
      "quickAdd.savedToPassage";
    if (addsCheckedOff) {
      request = { ...request, checkedOff: true };
      savedTo = "quickAdd.savedCheckedOff";
    }
    inputRef.current?.focus();
    setText("");
    const wasSaved = await run(request, {
      savedStatus: t(savedTo, {
        grimoire: chosen.name,
        passage: chosenPassage.name,
      }),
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
      <Stack
        as="form"
        data-form="quick-add"
        gap={3}
        noValidate={true}
        onSubmit={submit}
      >
        <SelectField
          label={t("passages.fields.grimoire")}
          name="grimoireId"
          onValueChange={chooseGrimoire}
          value={chosenId}
          options={grimoires.map((each) => grimoireOption(t, each))}
        />
        <SelectField
          label={t("passages.fields.passage")}
          name="passageId"
          {...passageField}
        />
        <TextField
          label={t("taskWords.task")}
          hint={t("forms.characterLimit", { max: TASK_LINE_MAX })}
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
            label={t("quickAdd.checkedOffLabel")}
            hint={t("quickAdd.checkedOffHint")}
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
              {t("quickAdd.save")}
            </span>
            <span
              aria-hidden={!busy}
              className="col-start-2 row-start-1 aria-hidden:invisible"
            >
              {t("quickAdd.saving")}
            </span>
          </Button>
        </div>
      </Stack>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </>
  );
}

export { QuickAddForm };
