"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type RefObject, useId } from "react";
import { Button } from "@/client/base/button.tsx";
import { DialogChoice, DialogStepFoot } from "@/client/base/dialog-steps.tsx";
import { TextField } from "@/client/base/field.tsx";
import { FieldHint } from "@/client/base/field-hint.tsx";
import {
  NEW_PASSAGE,
  type PassageChoice,
} from "@/client/features/quick-add/quick-add-steps.ts";
import type { ListPassage } from "@/domain/features/passages/passage.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

function PassageStep({
  grimoireName,
  passages,
  hint,
  chosen,
  onChoose,
  newName,
  nameProblem,
  nameRef,
  onNewName,
  busy,
}: {
  readonly grimoireName: string;
  readonly passages: readonly ListPassage[];
  readonly hint: string | undefined;
  readonly chosen: PassageChoice;
  readonly onChoose: (choice: PassageChoice) => void;
  readonly newName: string;
  readonly nameProblem: string | undefined;
  readonly nameRef: RefObject<HTMLInputElement | null>;
  readonly onNewName: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly busy: boolean;
}): JSX.Element {
  const t = useTranslations();
  const groupId = useId();
  const isNew = chosen === NEW_PASSAGE;
  const isFirst = passages.length === 0;
  return (
    <>
      {isFirst ? (
        <p className="text-sm font-medium wrap-anywhere">
          {t("quickAdd.firstPassage", { grimoire: grimoireName })}
        </p>
      ) : (
        <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-medium wrap-anywhere">
            {t("quickAdd.passageLegend", { grimoire: grimoireName })}
          </legend>
          {passages.map((passage) => (
            <DialogChoice<PassageChoice>
              key={passage.id}
              group={groupId}
              value={passage.id}
              checked={passage.id === chosen}
              icon={`list-${passage.type}`}
              name={passage.name}
              hint={t(`grimoireOverview.newPassage.tiles.${passage.type}`)}
              onChoose={onChoose}
            />
          ))}
          <DialogChoice<PassageChoice>
            group={groupId}
            value={NEW_PASSAGE}
            checked={isNew}
            icon="plus"
            name={t("quickAdd.newPassage")}
            onChoose={onChoose}
          />
        </fieldset>
      )}
      {hint !== undefined && <FieldHint>{hint}</FieldHint>}
      {isNew && (
        <TextField
          autoComplete="off"
          data-step-start={isFirst || undefined}
          label={t("passages.fields.name")}
          hint={t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}
          name="newPassage"
          value={newName}
          onChange={onNewName}
          error={nameProblem}
          ref={nameRef}
        />
      )}
      <DialogStepFoot>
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
      </DialogStepFoot>
    </>
  );
}

export { PassageStep };
