"use client";

import {
  type JSX,
  type ReactNode,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { NativeSelectField, TextField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { EssayWordGoalField } from "@/components/features/passages/essay-word-goal-field.tsx";
import { PassageMoveField } from "@/components/features/passages/passage-move-field.tsx";
import type { Settings } from "@/components/features/passages/passage-settings-contract.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { PassageSchedules } from "@/components/features/schedules/passage-schedules.tsx";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

interface FormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
  readonly saved?: boolean | string;
}
function SettingsForm({
  settings,
  goalRef,
  onSaved,
}: {
  readonly settings: Settings;
  readonly goalRef: RefObject<HTMLInputElement | null>;
  readonly onSaved: () => void;
}): JSX.Element {
  const isEssay = "essay" in settings;
  const isZotero = "zotero" in settings;
  let action:
    | typeof savePassageAction
    | typeof saveZoteroPassageSettingsAction = savePassageAction;
  if (isZotero) {
    action = saveZoteroPassageSettingsAction;
  }
  const save = useCallback(
    async (_previous: FormState, sent: FormData): Promise<FormState> => {
      const result: FormState = await action({}, sent);
      if (result.saved === true || typeof result.saved === "string") {
        onSaved();
      }
      return result;
    },
    [action, onSaved],
  );
  const { state, form, pending } = useFormAction(save, {}, (previous) => ({
    ...previous,
    error: PASSAGES_COPY.saveFailed,
  }));
  const {
    name: draftName,
    type: draftType,
    checkable: draftCheckable,
    tag: draftTag,
    wordGoal: draftWordGoal,
  } = state.draft ?? {};
  const [checkable, setCheckable] = useState(
    draftCheckable === "on" ||
      (isZotero && settings.zotero.checkmarkTag !== undefined),
  );
  let questId: GrimoireId;
  let listId: Passage["id"];
  let name: string;
  let nameLabel: string = PASSAGES_COPY.fields.name;
  let nameHint: string | undefined;
  let nameLimit: number | undefined;
  let fields: ReactNode;
  if (isEssay) {
    ({ questId, essayId: listId } = settings.essay);
    name = settings.title;
    nameLabel = ESSAY_COPY.title;
    nameLimit = PASSAGE_WORD_MAX;
    let initialGoal = "";
    if (settings.wordGoal !== null) {
      initialGoal = String(settings.wordGoal);
    }
    fields = (
      <>
        <input type="hidden" name="type" value="essay" />
        <EssayWordGoalField
          goalRef={goalRef}
          initialValue={draftWordGoal ?? initialGoal}
        />
      </>
    );
  } else if (isZotero) {
    ({ questId } = settings);
    const { zotero } = settings;
    ({ id: listId, name } = zotero.list);
    ({ name: nameLabel, nameHint } = ZOTERO);
    nameLimit = PASSAGE_WORD_MAX;
    fields = (
      <>
        <FieldHint>{ZOTERO.collection(zotero.collectionName)}</FieldHint>
        <CheckableFields
          checkable={checkable}
          tag={draftTag ?? zotero.checkmarkTag}
          onCheckable={setCheckable}
        />
      </>
    );
  } else {
    ({ questId } = settings);
    ({ id: listId, name } = settings.list);
    fields = (
      <>
        <NativeSelectField
          label={PASSAGES_COPY.fields.kind}
          name="type"
          defaultValue={draftType ?? settings.list.type}
          options={LIST_PASSAGE_KIND.options.map((type) => ({
            value: type,
            label: PASSAGES_COPY.kinds[type],
          }))}
        />
        <PassageMoveField {...settings} />
      </>
    );
  }
  return (
    <Stack gap={3}>
      <form
        {...form}
        className="grid gap-3"
        aria-label={PASSAGES_COPY.settings}
      >
        <input name="questId" type="hidden" value={questId} />
        <input name="listId" type="hidden" value={listId} />
        <TextField
          label={nameLabel}
          hint={nameHint}
          name="name"
          defaultValue={draftName ?? name}
          required={true}
          maxLength={nameLimit}
        />
        {fields}
        {state.error !== undefined && <Alert>{state.error}</Alert>}
        <DialogActions>
          {isEssay === true && (
            <DialogCancel disabled={pending}>{ESSAY_COPY.cancel}</DialogCancel>
          )}
          <Button type="submit" busy={pending} disabled={pending}>
            {PASSAGES_COPY.save}
          </Button>
        </DialogActions>
      </form>
      <PassageSchedules questId={questId} listId={listId} />
      <PassageSettingsRemove settings={settings} />
    </Stack>
  );
}

function PassageSettings(settings: Settings): JSX.Element {
  const [open, setOpen] = useState(false);
  const goalRef = useRef<HTMLInputElement>(null);
  const focusGoal = useCallback((): boolean => {
    const goal = goalRef.current;
    if (goal !== null) {
      goal.focus();
      return false;
    }
    return true;
  }, []);
  const notify = useNotification();
  const close = useCallback((): void => {
    notify(PASSAGES_COPY.saved);
    setOpen(false);
  }, [notify]);
  const isEssay = "essay" in settings;
  let closeLabel: string = PASSAGES_COPY.closeSettings;
  if (isEssay) {
    closeLabel = ESSAY_COPY.close;
  }
  return (
    <FormDialog
      title={PASSAGES_COPY.settings}
      closeLabel={closeLabel}
      open={open}
      onOpenChange={setOpen}
      onOpenAutoFocus={focusGoal}
      trigger={
        <Button variant="icon" icon="settings" label={PASSAGES_COPY.settings} />
      }
    >
      <SettingsForm settings={settings} goalRef={goalRef} onSaved={close} />
    </FormDialog>
  );
}

export { PassageSettings };
