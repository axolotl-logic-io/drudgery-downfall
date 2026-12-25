"use client";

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
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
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
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

// What the dialog shows once its form was sent.
interface FormState {
  readonly error?: string;
  readonly nameProblem?: string;
}

// Saves a task passage, an essay or a tally passage. Moving it opens it in its
// new grimoire, which then says so.
function savePassageSettings(sent: FormData): Promise<PassageFormResult> {
  function send(): Promise<PassageFormResult> {
    return savePassageAction(sent);
  }
  const destination = GRIMOIRE_ID.safeParse(sent.get("destination")).data;
  if (destination === undefined || destination === sent.get("grimoireId")) {
    return send();
  }
  const path = grimoirePath(destination, String(sent.get("passageId")));
  return announceOn(path, PASSAGES_COPY.moved, send);
}

// The dialog that every kind of passage's settings share: its name, the fields
// of its kind, and its removal if the kind has one.
function SettingsDialog({
  grimoireId,
  passageId,
  name,
  nameLabel,
  nameHint = PASSAGES_COPY.nameHint,
  closeLabel = PASSAGES_COPY.closeSettings,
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
  // The field that takes focus as the dialog opens, if not the first control.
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
  const [open, setOpen] = useState(false);
  // The last answer from before the dialog opened, which it no longer shows.
  const [dismissed, setDismissed] = useState<FormState | undefined>();
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  const notify = useNotification();
  const { busy: removing, request } = useRequest(PASSAGES_COPY.removeFailed);
  // A refused name takes focus, so its error, which describes the field, is
  // read.
  async function save(
    _previous: FormState,
    sent: FormData,
  ): Promise<FormState> {
    const result = await action(sent);
    if (result.kind === "saved") {
      notify(PASSAGES_COPY.saved);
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
    error: PASSAGES_COPY.saveFailed,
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
      title={PASSAGES_COPY.settings}
      closeLabel={closeLabel}
      closeDisabled={isBusy}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={(): boolean => {
        focusRef?.current?.focus();
        return focusRef === undefined;
      }}
      trigger={
        <Button variant="icon" icon="settings" label={PASSAGES_COPY.settings} />
      }
    >
      <Stack gap={3}>
        <form
          {...form}
          className="grid gap-3"
          aria-label={PASSAGES_COPY.settings}
        >
          <input name="grimoireId" type="hidden" value={grimoireId} />
          <input name="passageId" type="hidden" value={passageId} />
          <TextField
            ref={nameRef}
            label={nameLabel}
            hint={nameHint}
            name="name"
            defaultValue={name}
            required={true}
            error={nameProblem}
          />
          {children}
          {error !== undefined && <Alert>{error}</Alert>}
          <DialogActions>
            <DialogCancel disabled={isBusy}>
              {PASSAGES_COPY.cancel}
            </DialogCancel>
            <Button type="submit" busy={busy}>
              {PASSAGES_COPY.save}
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
  const { grimoireId, essayId } = essay;
  const goalRef = useRef<HTMLInputElement>(null);
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={essayId}
      name={title}
      nameLabel={ESSAY_COPY.title}
      closeLabel={ESSAY_COPY.close}
      focusRef={goalRef}
      action={savePassageSettings}
      removal={{
        label: ESSAY_COPY.removeEssay,
        copy: {
          title: ESSAY_COPY.removeTitle,
          description: ESSAY_COPY.removeConfirm,
          confirm: ESSAY_COPY.removeEssay,
          cancel: ESSAY_COPY.cancel,
        },
        // Once the essay is gone, Next opens the grimoire instead of an answer.
        remove: (): Promise<ActionResult> =>
          announceOn(grimoirePath(grimoireId), PASSAGES_COPY.removed, () =>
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
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={passage.id}
      name={passage.name}
      nameLabel={ZOTERO.name}
      nameHint={`${ZOTERO.nameHint} ${PASSAGES_COPY.nameHint}`}
      action={saveZoteroPassageSettingsAction}
      removal={{
        label: ZOTERO.remove,
        copy: ZOTERO.removeConfirm,
        remove: (): Promise<ActionResult> =>
          announceOn(grimoirePath(grimoireId), ZOTERO.removed, () =>
            removeZoteroPassageAction(grimoireId, passage.id),
          ),
      }}
    >
      <FieldHint>{ZOTERO.collection(collectionName)}</FieldHint>
      <CheckableFields defaultChecked={checkable} />
    </SettingsDialog>
  );
}

function ListSettingsDialog(settings: ListPassageSettings): JSX.Element {
  const { grimoireId, passage } = settings;
  return (
    <SettingsDialog
      grimoireId={grimoireId}
      passageId={passage.id}
      name={passage.name}
      nameLabel={PASSAGES_COPY.fields.name}
      action={savePassageSettings}
    >
      <NativeSelectField
        label={PASSAGES_COPY.fields.kind}
        name="type"
        defaultValue={passage.type}
        options={LIST_PASSAGE_KIND.options.map((type) => ({
          value: type,
          label: PASSAGES_COPY.kinds[type],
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
