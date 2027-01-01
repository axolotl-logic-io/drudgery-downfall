"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type RefObject, type SubmitEvent, useRef } from "react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import {
  moveEssayAction,
  saveEssayAction,
} from "@/actions/features/essays/essay-settings-actions.ts";
import {
  moveZoteroPassageAction,
  removeZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { announceOn } from "@/web/features/passages/arrival-note.ts";
import { EssayWordGoalField } from "@/web/features/passages/essay-word-goal-field.tsx";
import { LabelsDialog } from "@/web/features/passages/labels-dialog.tsx";
import { PartMoveDialog } from "@/web/features/passages/part-move-dialog.tsx";
import type {
  EssaySettings,
  MoveSettings,
  Settings,
  ZoteroSettings,
} from "@/web/features/passages/passage-settings-contract.ts";
import { PassageSettingsRemove } from "@/web/features/passages/passage-settings-remove.tsx";
import { DaysField } from "@/web/features/schedules/days-field.tsx";
import { CheckableFields } from "@/web/features/zotero/checkable-fields.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

function SettingsDialog({
  title,
  goalId,
  partField,
  partId,
  name,
  nameLabel,
  nameHint,
  closeLabel,
  focusRef,
  action,
  move,
  goalName,
  destinations,
  removal,
  children,
}: {
  readonly title: string;
  readonly goalId: GoalId;
  /** The form field that holds the essay's or the Zotero List's ID. */
  readonly partField: "essayId" | "passageId";
  readonly partId: PassageId;
  readonly name: string;
  readonly nameLabel: string;
  readonly nameHint?: string;
  readonly closeLabel?: string;
  readonly focusRef?: RefObject<HTMLInputElement | null>;
  readonly action: (sent: FormData) => Promise<ActionResult>;
  readonly move: (destination: GoalId) => Promise<ActionResult>;
  readonly removal: Pick<Parameters<typeof PassageSettingsRemove>[0], "label" | "copy"> & {
    readonly remove: () => Promise<ActionResult>;
  };
  readonly children: ReactNode;
} & MoveSettings): JSX.Element {
  const t = useTranslations();
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  const { busy: removing, start: startRemoving } = useAction(t("passages.removeFailed"));
  const { frame, busy, sending, problem, submitted, start } = useFormDialog(
    t("passages.saveFailed"),
    { blocked: removing },
  );
  const isNameRefused = problem?.field === "name";
  function save(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const sent = new FormData(form);
    start(() => action(sent), {
      onProblem: ({ field }: ShownProblem): void => {
        if (field === "name") {
          focusNext(() => nameRef.current);
        }
      },
      notice: t("passages.saved"),
    });
  }
  return (
    <FormDialog
      title={title}
      closeLabel={closeLabel ?? t("passages.closeSettings")}
      {...frame}
      initialFocus={(): boolean => {
        focusRef?.current?.focus();
        return focusRef === undefined;
      }}
      trigger={<Button variant="icon" icon="settings" label={title} />}
    >
      <Stack gap={3}>
        <form className="grid gap-3" aria-label={title} onSubmit={save}>
          <input name="goalId" type="hidden" value={goalId} />
          <input name={partField} type="hidden" value={partId} />
          <TextField
            ref={nameRef}
            label={nameLabel}
            hint={nameHint ?? t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}
            name="name"
            defaultValue={name}
            required={true}
            error={isNameRefused ? problem.text : undefined}
          />
          {children}
          {problem !== undefined && !isNameRefused && <Alert>{problem.text}</Alert>}
          <DialogActions>
            <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
            <Button type="submit" busy={sending}>
              {t("passages.save")}
            </Button>
          </DialogActions>
        </form>
        <PartMoveDialog
          id={partId}
          name={name}
          goalName={goalName}
          destinations={destinations}
          move={move}
          disabled={busy}
        />
        <PassageSettingsRemove
          label={removal.label}
          copy={removal.copy}
          onConfirm={(): void => {
            startRemoving(removal.remove);
          }}
          busy={removing}
        />
      </Stack>
    </FormDialog>
  );
}

function EssaySettingsDialog({
  essay,
  title,
  wordGoal,
  workDays,
  ...places
}: EssaySettings): JSX.Element {
  const t = useTranslations();
  const { goalId, essayId } = essay;
  const goalRef = useRef<HTMLInputElement>(null);
  return (
    <SettingsDialog
      {...places}
      title={t("essay.settings")}
      goalId={goalId}
      partField="essayId"
      partId={essayId}
      name={title}
      nameLabel={t("essay.title")}
      closeLabel={t("essay.close")}
      focusRef={goalRef}
      action={saveEssayAction}
      move={(destination): Promise<ActionResult> => moveEssayAction({ ...essay, destination })}
      removal={{
        label: t("essay.removeEssay"),
        copy: {
          title: t("essay.removeTitle"),
          description: t("essay.removeConfirm"),
          confirm: t("essay.removeEssay"),
          cancel: t("essay.cancel"),
        },
        remove: (): Promise<ActionResult> =>
          announceOn(goalPath(goalId), t("passages.removed"), () => removeEssayAction(essay)),
      }}
    >
      <EssayWordGoalField
        goalRef={goalRef}
        initialValue={wordGoal === null ? "" : String(wordGoal)}
      />
      <DaysField kind="essay" days={workDays} />
    </SettingsDialog>
  );
}

function ZoteroSettingsDialog({
  goalId,
  zotero: { passage, collectionName, checkable, workDays },
  ...places
}: ZoteroSettings): JSX.Element {
  const t = useTranslations();
  return (
    <SettingsDialog
      {...places}
      title={t("zotero.settings.title")}
      goalId={goalId}
      partField="passageId"
      partId={passage.id}
      name={passage.name ?? ""}
      nameLabel={t("zotero.settings.name")}
      nameHint={`${t("zotero.settings.nameHint")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}`}
      action={saveZoteroPassageSettingsAction}
      move={(destination): Promise<ActionResult> =>
        moveZoteroPassageAction({ goalId, passageId: passage.id, destination })
      }
      removal={{
        label: t("zotero.settings.remove"),
        copy: {
          title: t("zotero.settings.removeConfirm.title"),
          description: t("zotero.settings.removeConfirm.description"),
          confirm: t("zotero.settings.removeConfirm.confirm"),
          cancel: t("zotero.settings.removeConfirm.cancel"),
        },
        remove: (): Promise<ActionResult> =>
          announceOn(goalPath(goalId), t("zotero.settings.removed"), () =>
            removeZoteroPassageAction({ goalId, passageId: passage.id }),
          ),
      }}
    >
      <FieldHint>{t("zotero.settings.collection", { name: collectionName })}</FieldHint>
      <CheckableFields defaultChecked={checkable} />
      <DaysField kind="zotero-collection" days={workDays} />
    </SettingsDialog>
  );
}

function PassageSettings(settings: Settings): JSX.Element {
  if ("essay" in settings) {
    return <EssaySettingsDialog {...settings} />;
  }
  if ("zotero" in settings) {
    return <ZoteroSettingsDialog {...settings} />;
  }
  return <LabelsDialog {...settings} />;
}

export { PassageSettings };
