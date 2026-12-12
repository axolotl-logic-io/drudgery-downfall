"use client";

import {
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useActionState,
  useCallback,
  useRef,
  useState,
  useTransition,
} from "react";
import { changeQuestStatusAction } from "@/actions/quests/quest-actions.ts";
import { renameQuestAction } from "@/actions/quests/rename-quest-action.ts";
import { FormDialog } from "@/components/form-dialog.tsx";
import { Button, SettingsButton } from "@/components/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/ui/dialog-actions.tsx";
import { TextField } from "@/components/ui/field.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import { withUpdateFeedback } from "@/errors/action-error.ts";
import type { QuestId } from "@/ids.ts";
import { QUEST_NAME_MAX_LENGTH } from "@/quests/quest-name.ts";
import type { Quest } from "@/quests/store.ts";
import type { QuestStatus } from "@/shared/domain/quests/quest-status.ts";
import { QUEST_STATUS_COPY } from "@/ui/copy/quest-status.ts";
import { QUEST_COPY } from "@/ui/copy/quests.ts";
import type { RenameState } from "@/ui/rename-state.ts";

const IDLE: RenameState = { kind: "idle" };
const STATUS_CONTROL = {
  active: { label: QUEST_STATUS_COPY.restore, variant: "secondary" },
  deleted: { label: QUEST_STATUS_COPY.delete, variant: "quiet-danger" },
} as const;

function QuestStatusButton({
  questId,
  status,
  onSaved,
}: {
  readonly questId: QuestId;
  readonly status: QuestStatus;
  readonly onSaved: () => void;
}): JSX.Element {
  const { label, variant } = STATUS_CONTROL[status];
  const notify = useNotification();
  const [problem, changeStatus, pending] = useActionState(
    async (): Promise<string | undefined> => {
      notify(undefined);
      const error = await withUpdateFeedback(
        () => changeQuestStatusAction({ questId, status }),
        (message) => message,
      );
      if (error === undefined) {
        onSaved();
      } else if (status === "active") {
        notify(error, { error: true });
      } else {
        return error;
      }
      return undefined;
    },
    undefined,
  );
  return (
    <form
      action={changeStatus}
      className="flex min-w-0 flex-col items-start gap-2"
    >
      <Button
        type="submit"
        variant={variant}
        aria-busy={pending}
        disabled={pending}
      >
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </form>
  );
}

function QuestSettings({
  quest: { id, name, life, status },
  membersLink,
}: {
  readonly quest: Pick<Quest, "id" | "name" | "life" | "status">;
  readonly membersLink?: ReactNode;
}): JSX.Element {
  const settingsRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const notify = useNotification();
  const [error, setError] = useState<string>();
  const [pending, startSaving] = useTransition();
  const changeOpen = useCallback(
    (open: boolean): void => {
      if (open) {
        notify(undefined);
        setError(undefined);
      }
      setEditing(open);
    },
    [notify],
  );
  const saveTitle = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      if (pending) {
        return;
      }
      const form = new FormData(event.currentTarget);
      startSaving(async (): Promise<void> => {
        const result = await withUpdateFeedback<RenameState>(
          () => renameQuestAction(IDLE, form),
          (message) => ({ kind: "invalid", message }),
        );
        if (result.kind === "saved") {
          notify(QUEST_COPY.titleSaved);
          setEditing(false);
        } else if (result.kind === "invalid") {
          setError(result.message);
        }
      });
    },
    [notify, pending],
  );
  const selectTitle = useCallback((event: Event): void => {
    if (event.target instanceof HTMLElement) {
      const field = event.target.querySelector<HTMLInputElement>("[name=name]");
      if (field !== null) {
        event.preventDefault();
        field.focus();
        field.select();
      }
    }
  }, []);
  const close = useCallback((): void => {
    setEditing(false);
  }, []);
  const restoreFocus = useCallback((): void => {
    settingsRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex min-w-0 items-start gap-2">
      {status === "deleted" && (
        <QuestStatusButton
          questId={id}
          status="active"
          onSaved={restoreFocus}
        />
      )}
      {membersLink}
      <FormDialog
        title={QUEST_COPY.settings}
        closeLabel={QUEST_COPY.closeSettings}
        closeDisabled={pending}
        open={editing}
        onOpenChange={changeOpen}
        onOpenAutoFocus={selectTitle}
        trigger={
          <SettingsButton
            label={QUEST_COPY.settings}
            iconSize="choice"
            ref={settingsRef}
          />
        }
      >
        <form className="grid gap-3" noValidate={true} onSubmit={saveTitle}>
          <input type="hidden" name="questId" value={id} />
          <TextField
            label={QUEST_COPY.titleLabel}
            name="name"
            defaultValue={name}
            maxLength={QUEST_NAME_MAX_LENGTH}
            error={error}
            readOnly={pending}
          />
          <DialogActions>
            <DialogCancel disabled={pending}>
              {QUEST_COPY.cancelTitle}
            </DialogCancel>
            <Button type="submit" aria-busy={pending} disabled={pending}>
              {QUEST_COPY.saveTitle}
            </Button>
          </DialogActions>
        </form>
        {!life && status === "active" && (
          <QuestStatusButton questId={id} status="deleted" onSaved={close} />
        )}
      </FormDialog>
    </div>
  );
}

export { QuestSettings };
