"use client";

import { useTranslations } from "next-intl";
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
} from "@/client/base/add-box.tsx";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import {
  type ValidateText,
  validateNewText,
} from "@/client/features/passages/task-editor.ts";
import type { PassageChanges } from "@/client/features/passages/use-passage-changes.ts";
import { useTaskText } from "@/client/features/passages/use-task-text.ts";
import { itemWords } from "@/client/shared/features/passages/item-words.ts";
import { useFieldIds } from "@/client/shared/use-field-ids.ts";
import { useIsWideScreen } from "@/client/shared/use-wide-screen.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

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
  const t = useTranslations();
  const isTask = passage.type === "task";
  const [cadence, setCadence] = useState<Cadence | undefined>();
  const wide = useIsWideScreen();
  function validate(value: string): ReturnType<ValidateText> {
    return validateNewText(t, contents, value);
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
        status: t("passagePage.added", {
          text: checked,
          passage: passage.name,
        }),
        formProblem: setProblem,
      },
    );
    if (wasSaved) {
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
  const field = t(`${itemWords(passage.type)}.addTask`);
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
          {t("passagePage.add")}
        </Button>
      </AddBoxRow>
      {error !== undefined && <AddBoxError id={errorId}>{error}</AddBoxError>}
    </AddBox>
  );
}

export { PassageAdd };
