"use client";

import {
  type ChangeEvent,
  type JSX,
  type ReactNode,
  useCallback,
  useState,
  useTransition,
} from "react";
import { removeEssayAction } from "@/actions/essays/essay-actions.ts";
import { saveListAction } from "@/actions/scrolls/list-actions.ts";
import {
  discardZoteroChangesAction,
  removeZoteroListAction,
  saveZoteroListSettingsAction,
} from "@/actions/zotero/zotero-actions.ts";
import { FormDialog } from "@/components/form-dialog.tsx";
import { questOption } from "@/components/scroll-destination.ts";
import { Button, SettingsButton } from "@/components/ui/button.tsx";
import { ConfirmDialog } from "@/components/ui/confirm-dialog.tsx";
import { DialogActions } from "@/components/ui/dialog-actions.tsx";
import { SelectField, TextField } from "@/components/ui/field.tsx";
import { FieldHint } from "@/components/ui/field-hint.tsx";
import { Alert, Notice } from "@/components/ui/form-message.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import { useFormAction } from "@/components/use-form-action.ts";
import { withUpdateFeedback } from "@/errors/action-error.ts";
import type { EssayAddress } from "@/essays/essay-store.ts";
import type { QuestId } from "@/ids.ts";
import { ITEM_LIST_TYPE, LIST_WORD_MAX } from "@/lists/list.ts";
import type { MoveQuest } from "@/lists/list-move-choices.ts";
import type { List } from "@/lists/list-store.ts";
import { ESSAY_COPY } from "@/ui/copy/essay.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { ZOTERO_COPY } from "@/ui/copy/zotero.ts";
import type { ZoteroList } from "@/zotero/zotero-list-store.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

interface ZoteroSettings {
  readonly questId: QuestId;
  readonly zotero: ZoteroList;
}

type Settings =
  | ImprintScrollSettings
  | { readonly essay: EssayAddress; readonly title: string }
  | ZoteroSettings;

interface FormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
  readonly saved?: boolean | string;
}
interface ImprintScrollSettings {
  readonly questId: QuestId;
  readonly list: List;
  // The quests the list can move to, its own among them.
  readonly quests: readonly MoveQuest[];
  // How many items the list holds, for the move's notice.
  readonly count: number;
}

function ListMoveSettings({
  questId,
  list,
  quests,
  count,
}: ImprintScrollSettings): JSX.Element | null {
  const [chosenQuest, setChosenQuest] = useState<string | undefined>(undefined);
  const destination = chosenQuest ?? questId;
  const source = quests.find(({ id }) => id === questId);
  if (source === undefined) {
    return null;
  }
  const target = quests.find(({ id }) => id === destination);
  return (
    <>
      <SelectField
        label={LISTS_COPY.fields.quest}
        name="destination"
        value={destination}
        onValueChange={setChosenQuest}
        options={quests.map((quest) =>
          questOption(quest, !quest.active && quest.id !== questId),
        )}
      />
      {target !== undefined && target.id !== source.id && (
        <Notice>
          {LISTS_COPY.listLeaves(list, source.name, target.name, count)}
        </Notice>
      )}
    </>
  );
}

// The checkbox that makes a list checkable, and the tag field it shows.
function CheckableFields({
  checkable,
  tag,
  onCheckable,
  offHint = ZOTERO_COPY.setup.checkableHint,
}: {
  readonly checkable: boolean;
  readonly tag: string | undefined;
  readonly onCheckable: (checkable: boolean) => void;
  // The hint while the list isn't checkable.
  readonly offHint?: string;
}): JSX.Element {
  let hint = offHint;
  if (checkable) {
    hint = ZOTERO_COPY.setup.checkableHint;
  }
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      onCheckable(event.target.checked);
    },
    [onCheckable],
  );
  return (
    <fieldset className="flex flex-col gap-1 border-0 p-0">
      <label className="flex min-h-(--target-size) items-center gap-2">
        <input
          type="checkbox"
          name="checkable"
          checked={checkable}
          onChange={change}
        />
        <span>{ZOTERO_COPY.setup.checkable}</span>
      </label>
      <FieldHint>{hint}</FieldHint>
      {checkable === true && (
        <TextField
          label={ZOTERO_COPY.setup.tag}
          hint={ZOTERO_COPY.setup.tagHint}
          name="tag"
          defaultValue={tag}
          required={true}
          maxLength={100}
        />
      )}
    </fieldset>
  );
}

function SettingsConfirmation({
  label,
  copy,
  confirm,
  busy,
  danger = false,
}: {
  readonly label: string;
  readonly copy: {
    readonly title: string;
    readonly description: string;
    readonly confirm: string;
    readonly cancel: string;
  };
  readonly confirm: () => void;
  readonly busy: boolean;
  readonly danger?: boolean;
}): JSX.Element {
  let variant: "danger" | "primary" = "primary";
  if (danger === true) {
    variant = "danger";
  }
  return (
    <ConfirmDialog
      trigger={
        <Button className="justify-self-start" variant="quiet" disabled={busy}>
          {label}
        </Button>
      }
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirm}
      cancelLabel={copy.cancel}
      variant={variant}
      onConfirm={confirm}
    />
  );
}

function RemoveSettings({
  settings,
}: {
  readonly settings: Settings;
}): JSX.Element | null {
  const [working, startWork] = useTransition();
  const notify = useNotification();
  const change = useCallback(
    (discardWaiting: boolean): void => {
      notify(undefined);
      startWork(async () => {
        const next = await withUpdateFeedback(
          async () => {
            if ("essay" in settings) {
              return {
                ok: false,
                message: await removeEssayAction(settings.essay),
              };
            }
            if ("zotero" in settings) {
              const {
                questId,
                zotero: { list },
              } = settings;
              if (discardWaiting) {
                return await discardZoteroChangesAction(questId, list.id);
              }
              return await removeZoteroListAction(questId, list.id);
            }
            return { ok: false };
          },
          (message: string) => ({ ok: false, message }),
        );
        notify(next.message, { error: !next.ok });
      });
    },
    [notify, settings],
  );
  const discard = useCallback((): void => {
    change(true);
  }, [change]);
  const remove = useCallback((): void => {
    change(false);
  }, [change]);

  let destructive: ReactNode;
  if ("essay" in settings) {
    destructive = (
      <SettingsConfirmation
        label={ESSAY_COPY.removeEssay}
        copy={{
          title: ESSAY_COPY.removeEssay,
          description: ESSAY_COPY.removeConfirm,
          confirm: ESSAY_COPY.removeEssay,
          cancel: ESSAY_COPY.cancel,
        }}
        confirm={remove}
        busy={working}
        danger={true}
      />
    );
  } else if ("zotero" in settings) {
    const { zotero } = settings;
    destructive = (
      <>
        {zotero.pending > 0 && (
          <SettingsConfirmation
            label={ZOTERO.discard}
            copy={ZOTERO.discardConfirm}
            confirm={discard}
            busy={working}
          />
        )}
        <SettingsConfirmation
          label={ZOTERO.remove}
          copy={ZOTERO.removeConfirm}
          confirm={remove}
          busy={working}
          danger={true}
        />
      </>
    );
  } else {
    return null;
  }
  return <div className="flex flex-wrap items-center gap-3">{destructive}</div>;
}

function SettingsForm({
  settings,
  onSaved,
}: {
  readonly settings: Settings;
  readonly onSaved: () => void;
}): JSX.Element {
  const isZotero = "zotero" in settings;
  let action: typeof saveListAction | typeof saveZoteroListSettingsAction =
    saveListAction;
  if (isZotero) {
    action = saveZoteroListSettingsAction;
  }
  const save = useCallback(
    async (_previous: FormState, form: FormData): Promise<FormState> => {
      const result = await action({}, form);
      if (result.saved === true || typeof result.saved === "string") {
        onSaved();
      }
      return result;
    },
    [action, onSaved],
  );
  const { state, nativeAction, submit, pending, problem } = useFormAction(
    save,
    {},
    true,
  );
  const {
    name: draftName,
    type: draftType,
    checkable: draftCheckable,
    tag: draftTag,
  } = state.draft ?? {};
  const [checkable, setCheckable] = useState(
    draftCheckable === "on" ||
      (isZotero && settings.zotero.checkmarkTag !== undefined),
  );
  let questId: QuestId;
  let listId: List["id"];
  let name: string;
  let nameLabel: string = LISTS_COPY.fields.name;
  let nameHint: string | undefined;
  let nameLimit: number | undefined;
  let fields: ReactNode;
  if ("essay" in settings) {
    ({ questId, essayId: listId } = settings.essay);
    name = settings.title;
    nameLabel = ESSAY_COPY.title;
    nameLimit = LIST_WORD_MAX;
    fields = <input type="hidden" name="type" value="essay" />;
  } else if (isZotero) {
    ({ questId } = settings);
    const { zotero } = settings;
    ({ id: listId, name } = zotero.list);
    ({ name: nameLabel, nameHint } = ZOTERO);
    nameLimit = LIST_WORD_MAX;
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
        <SelectField
          label={LISTS_COPY.fields.type}
          name="type"
          defaultValue={draftType ?? settings.list.type}
          options={ITEM_LIST_TYPE.options.map((type) => ({
            value: type,
            label: LISTS_COPY.types[type],
          }))}
        />
        <ListMoveSettings {...settings} />
      </>
    );
  }
  const error = problem ?? state.error;
  return (
    <div className="flex flex-col gap-3">
      <form
        action={nativeAction}
        onSubmit={submit}
        className="grid gap-3"
        aria-label={LISTS_COPY.settings}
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
        {error !== undefined && <Alert>{error}</Alert>}
        <DialogActions>
          <Button type="submit" aria-busy={pending} disabled={pending}>
            {LISTS_COPY.save}
          </Button>
        </DialogActions>
      </form>
      <RemoveSettings settings={settings} />
    </div>
  );
}

function ScrollSettings(settings: Settings): JSX.Element {
  const [open, setOpen] = useState(false);
  const notify = useNotification();
  const close = useCallback((): void => {
    notify(LISTS_COPY.saved);
    setOpen(false);
  }, [notify]);
  const isEssay = "essay" in settings;
  let closeLabel: string = LISTS_COPY.closeSettings;
  if (isEssay) {
    closeLabel = ESSAY_COPY.close;
  }
  return (
    <FormDialog
      title={LISTS_COPY.settings}
      closeLabel={closeLabel}
      open={open}
      onOpenChange={setOpen}
      trigger={<SettingsButton label={LISTS_COPY.settings} />}
    >
      <SettingsForm settings={settings} onSaved={close} />
    </FormDialog>
  );
}

export { CheckableFields, ScrollSettings };
