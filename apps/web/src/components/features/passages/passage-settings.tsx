"use client";

import {
  type JSX,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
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
import { announceOn } from "@/components/features/passages/arrival-note.ts";
import { EssayWordGoalField } from "@/components/features/passages/essay-word-goal-field.tsx";
import { PassageMoveField } from "@/components/features/passages/passage-move-field.tsx";
import type { Settings } from "@/components/features/passages/passage-settings-contract.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { PassageSchedules } from "@/components/features/schedules/passage-schedules.tsx";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;

interface FormState {
  readonly draft?: Partial<Record<string, string>>;
  readonly error?: string;
  readonly nameProblem?: string;
  readonly saved?: true;
}

type SaveSettings = (previous: FormState, sent: FormData) => Promise<FormState>;

// Saves a task passage, an essay or a tally passage. Moving it opens it in its
// new grimoire, which then says so.
function savePassageSettings(
  _previous: FormState,
  sent: FormData,
): Promise<FormState> {
  function send(): Promise<FormState> {
    return savePassageAction({}, sent);
  }
  const destination = GRIMOIRE_ID.safeParse(sent.get("destination")).data;
  if (destination === undefined || destination === sent.get("grimoireId")) {
    return send();
  }
  const path = grimoirePath(destination, String(sent.get("passageId")));
  return announceOn(path, PASSAGES_COPY.moved, send);
}

function SettingsForm({
  settings,
  goalRef,
  onSaved,
  onBusy,
}: {
  readonly settings: Settings;
  readonly goalRef: RefObject<HTMLInputElement | null>;
  readonly onSaved: () => void;
  // Hears when a change here starts and stops saving.
  readonly onBusy: (busy: boolean) => void;
}): JSX.Element {
  const isEssay = "essay" in settings;
  const isZotero = "zotero" in settings;
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  const action: SaveSettings = isZotero
    ? saveZoteroPassageSettingsAction
    : savePassageSettings;
  // Save is disabled while it runs, which drops its focus. A refused name
  // takes focus, so its error, which describes the field, is read.
  async function save(
    _previous: FormState,
    sent: FormData,
  ): Promise<FormState> {
    const result: FormState = await action({}, sent);
    if (result.saved === true) {
      onSaved();
    } else if (result.nameProblem !== undefined) {
      focusNext(() => nameRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction(save, {}, (previous) => ({
    ...previous,
    error: PASSAGES_COPY.saveFailed,
  }));
  const [scheduleBusy, setScheduleBusy] = useState<boolean>(false);
  const [removalBusy, setRemovalBusy] = useState<boolean>(false);
  const isBusy = busy || scheduleBusy || removalBusy;
  useEffect(() => {
    onBusy(isBusy);
    return (): void => {
      onBusy(false);
    };
  }, [isBusy, onBusy]);
  const {
    name: draftName,
    type: draftType,
    checkable: draftCheckable,
    wordGoal: draftWordGoal,
  } = state.draft ?? {};
  let grimoireId: GrimoireId;
  let passageId: Passage["id"];
  let name: string;
  let nameLabel: string = PASSAGES_COPY.fields.name;
  let nameHint: string = PASSAGES_COPY.nameHint;
  let fields: ReactNode;
  if (isEssay) {
    ({ grimoireId, essayId: passageId } = settings.essay);
    name = settings.title;
    nameLabel = ESSAY_COPY.title;
    const initialGoal =
      settings.wordGoal === null ? "" : String(settings.wordGoal);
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
    ({ grimoireId } = settings);
    const { zotero } = settings;
    ({ id: passageId, name } = zotero.passage);
    nameLabel = ZOTERO.name;
    nameHint = `${ZOTERO.nameHint} ${nameHint}`;
    let { checkable } = zotero;
    if (state.draft !== undefined) {
      checkable = draftCheckable === "on";
    }
    fields = (
      <>
        <FieldHint>{ZOTERO.collection(zotero.collectionName)}</FieldHint>
        <CheckableFields defaultChecked={checkable} />
      </>
    );
  } else {
    ({ grimoireId } = settings);
    ({ id: passageId, name } = settings.passage);
    fields = (
      <>
        <NativeSelectField
          label={PASSAGES_COPY.fields.kind}
          name="type"
          defaultValue={draftType ?? settings.passage.type}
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
        <input name="grimoireId" type="hidden" value={grimoireId} />
        <input name="passageId" type="hidden" value={passageId} />
        <TextField
          ref={nameRef}
          label={nameLabel}
          hint={nameHint}
          name="name"
          defaultValue={draftName ?? name}
          required={true}
          error={state.nameProblem}
        />
        {fields}
        {state.error !== undefined && <Alert>{state.error}</Alert>}
        <DialogActions>
          <DialogCancel disabled={isBusy}>{PASSAGES_COPY.cancel}</DialogCancel>
          <Button type="submit" busy={busy}>
            {PASSAGES_COPY.save}
          </Button>
        </DialogActions>
      </form>
      <PassageSchedules
        grimoireId={grimoireId}
        passageId={passageId}
        onBusy={setScheduleBusy}
      />
      <PassageSettingsRemove settings={settings} onBusy={setRemovalBusy} />
    </Stack>
  );
}

function PassageSettings(settings: Settings): JSX.Element {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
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
  function close(): void {
    notify(PASSAGES_COPY.saved);
    setOpen(false);
  }
  const isEssay = "essay" in settings;
  const closeLabel: string = isEssay
    ? ESSAY_COPY.close
    : PASSAGES_COPY.closeSettings;
  return (
    <FormDialog
      title={PASSAGES_COPY.settings}
      closeLabel={closeLabel}
      closeDisabled={busy}
      open={open}
      onOpenChange={setOpen}
      initialFocus={focusGoal}
      trigger={
        <Button variant="icon" icon="settings" label={PASSAGES_COPY.settings} />
      }
    >
      <SettingsForm
        settings={settings}
        goalRef={goalRef}
        onSaved={close}
        onBusy={setBusy}
      />
    </FormDialog>
  );
}

export { PassageSettings };
