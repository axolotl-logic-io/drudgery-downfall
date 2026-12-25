"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  type RefObject,
  useRef,
  useState,
} from "react";
import { removeEssayAction } from "@/actions/features/essays/essay-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { removeZoteroPassageAction } from "@/actions/features/zotero/zotero-actions.ts";
import { saveZoteroPassageSettingsAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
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
import { announceOn } from "@/components/features/passages/arrival-note.ts";
import { EssayWordGoalField } from "@/components/features/passages/essay-word-goal-field.tsx";
import { PassageMoveField } from "@/components/features/passages/passage-move-field.tsx";
import type {
  EssaySettings,
  ListPassageSettings,
  Settings,
  ZoteroSettings,
} from "@/components/features/passages/passage-settings-contract.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import {
  LIST_PASSAGE_KIND,
  type PassageFormResult,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import type { Translate } from "@/i18n/translate.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

interface FormState {
  readonly error?: string;
  readonly nameProblem?: string;
}

function savePassageSettings(
  t: Translate,
  sent: FormData,
): Promise<PassageFormResult> {
  function send(): Promise<PassageFormResult> {
    return savePassageAction(sent);
  }
  const destination = GRIMOIRE_ID.safeParse(sent.get("destination")).data;
  if (destination === undefined || destination === sent.get("grimoireId")) {
    return send();
  }
  const path = grimoirePath(destination, String(sent.get("passageId")));
  return announceOn(path, t("passages.moved"), send);
}

function SettingsDialog({
  grimoireId,
  passageId,
  name,
  nameLabel,
  nameHint,
  closeLabel,
  focusRef,
  action,
  removal,
  children,
}: {
  readonly grimoireId: GrimoireId;
  readonly passageId: PassageId;
  readonly name: string;
  readonly nameLabel: string;
  readonly nameHint?: string;
  readonly closeLabel?: string;
  readonly focusRef?: RefObject<HTMLInputElement | null>;
  readonly action: (sent: FormData) => Promise<PassageFormResult>;
  readonly removal?: Pick<
    Parameters<typeof PassageSettingsRemove>[0],
    "label" | "copy"
  > & {
    readonly remove: () => Promise<ActionResult>;
  };
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<FormState | undefined>();
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  const notify = useNotification();
  const { busy: removing, request } = useRequest(t("passages.removeFailed"));
  async function save(
    _previous: FormState,
    sent: FormData,
  ): Promise<FormState> {
    const result = await action(sent);
    if (result.kind === "saved") {
      notify(t("passages.saved"));
      setOpen(false);
      return {};
    }
    if (result.kind === "name-problem") {
      focusNext(() => nameRef.current);
    }
    return result;
  }
  function current(answer: FormState): FormState {
    return answer === dismissed ? {} : answer;
  }
  const { state, form, busy } = useFormAction(save, {}, (previous) => ({
    ...current(previous),
    error: t("passages.saveFailed"),
  }));
  const { error, nameProblem } = current(state);
  const isBusy = busy || removing;
  function changeOpen(isOpen: boolean): void {
    if (isOpen) {
      setDismissed(state);
    }
    setOpen(isOpen);
  }
  return (
    <FormDialog
      title={t("passages.settings")}
      closeLabel={closeLabel ?? t("passages.closeSettings")}
      closeDisabled={isBusy}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={(): boolean => {
        focusRef?.current?.focus();
        return focusRef === undefined;
      }}
      trigger={
        <Button variant="icon" icon="settings" label={t("passages.settings")} />
      }
    >
      <Stack gap={3}>
        <form
          {...form}
          className="grid gap-3"
          aria-label={t("passages.settings")}
        >
          <input name="grimoireId" type="hidden" value={grimoireId} />
          <input name="passageId" type="hidden" value={passageId} />
          <TextField
            ref={nameRef}
            label={nameLabel}
            hint={
              nameHint ?? t("forms.characterLimit", { max: PASSAGE_WORD_MAX })
            }
            name="name"
            defaultValue={name}
            required={true}
            error={nameProblem}
          />
          {children}
          {error !== undefined && <Alert>{error}</Alert>}
          <DialogActions>
            <DialogCancel disabled={isBusy}>
              {t("passages.cancel")}
            </DialogCancel>
            <Button type="submit" busy={busy}>
              {t("passages.save")}
            </Button>
          </DialogActions>
        </form>
        {removal !== undefined && (
          <PassageSettingsRemove
            label={removal.label}
            copy={removal.copy}
            onConfirm={(): void => {
              reportAsyncEventFailure(request(removal.remove));
            }}
            busy={removing}
          />
        )}
      </Stack>
    </FormDialog>
  );
}

function EssaySettingsDialog({
  essay,
  title,
  wordGoal,
}: EssaySettings): JSX.Element {
  const t = useTranslations();
  const { grimoireId, essayId } = essay;
  const goalRef = useRef<HTMLInputElement>(null);
  function save(sent: FormData): Promise<PassageFormResult> {
    return savePassageSettings(t, sent);
  }
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={essayId}
      name={title}
      nameLabel={t("essay.title")}
      closeLabel={t("essay.close")}
      focusRef={goalRef}
      action={save}
      removal={{
        label: t("essay.removeEssay"),
        copy: {
          title: t("essay.removeTitle"),
          description: t("essay.removeConfirm"),
          confirm: t("essay.removeEssay"),
          cancel: t("essay.cancel"),
        },
        remove: (): Promise<ActionResult> =>
          announceOn(grimoirePath(grimoireId), t("passages.removed"), () =>
            removeEssayAction(essay),
          ),
      }}
    >
      <input type="hidden" name="type" value="essay" />
      <EssayWordGoalField
        goalRef={goalRef}
        initialValue={wordGoal === null ? "" : String(wordGoal)}
      />
    </SettingsDialog>
  );
}

function ZoteroSettingsDialog({
  grimoireId,
  zotero: { passage, collectionName, checkable },
}: ZoteroSettings): JSX.Element {
  const t = useTranslations();
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={passage.id}
      name={passage.name}
      nameLabel={t("zotero.settings.name")}
      nameHint={`${t("zotero.settings.nameHint")} ${t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}`}
      action={saveZoteroPassageSettingsAction}
      removal={{
        label: t("zotero.settings.remove"),
        copy: {
          title: t("zotero.settings.removeConfirm.title"),
          description: t("zotero.settings.removeConfirm.description"),
          confirm: t("zotero.settings.removeConfirm.confirm"),
          cancel: t("zotero.settings.removeConfirm.cancel"),
        },
        remove: (): Promise<ActionResult> =>
          announceOn(
            grimoirePath(grimoireId),
            t("zotero.settings.removed"),
            () => removeZoteroPassageAction(grimoireId, passage.id),
          ),
      }}
    >
      <FieldHint>
        {t("zotero.settings.collection", { name: collectionName })}
      </FieldHint>
      <CheckableFields defaultChecked={checkable} />
    </SettingsDialog>
  );
}

function ListSettingsDialog(settings: ListPassageSettings): JSX.Element {
  const t = useTranslations();
  const { grimoireId, passage } = settings;
  function save(sent: FormData): Promise<PassageFormResult> {
    return savePassageSettings(t, sent);
  }
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={passage.id}
      name={passage.name}
      nameLabel={t("passages.fields.name")}
      action={save}
    >
      <NativeSelectField
        label={t("passages.fields.kind")}
        name="type"
        defaultValue={passage.type}
        options={LIST_PASSAGE_KIND.options.map((type) => ({
          value: type,
          label: t(`passages.kinds.${type}`),
        }))}
      />
      <PassageMoveField {...settings} />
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
  return <ListSettingsDialog {...settings} />;
}

export { PassageSettings };
