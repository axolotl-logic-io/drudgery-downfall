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
import { changeGrimoireStatusAction } from "@/actions/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/grimoires/rename-grimoire-action.ts";
import { FormDialog } from "@/client/shared/form-dialog.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/client/shared/ui/dialog-actions.tsx";
import { TextField } from "@/client/shared/ui/field.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { RenameState } from "@/shared/contracts/grimoires/rename-state.ts";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/shared/domain/grimoires/grimoire-name.ts";
import type { GrimoireStatus } from "@/shared/domain/grimoires/grimoire-status.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";

const IDLE: RenameState = { kind: "idle" };
const STATUS_CONTROL = {
  active: {
    label: GRIMOIRE_STATUS_COPY.restore,
    variant: "secondary",
    tone: undefined,
  },
  deleted: {
    label: GRIMOIRE_STATUS_COPY.delete,
    variant: "link",
    tone: "danger",
  },
} as const;

function GrimoireStatusButton({
  questId,
  status,
  onSaved,
}: {
  readonly questId: GrimoireId;
  readonly status: GrimoireStatus;
  readonly onSaved: () => void;
}): JSX.Element {
  const { label, variant, tone } = STATUS_CONTROL[status];
  const notify = useNotification();
  const [problem, changeStatus, pending] = useActionState(
    async (): Promise<string | undefined> => {
      notify(undefined);
      const error = await changeGrimoireStatusAction({ questId, status });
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
        tone={tone}
        busy={pending}
        disabled={pending}
      >
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </form>
  );
}

function GrimoireSettings({
  quest: { id, name, life, status },
  membersLink,
}: {
  readonly quest: Pick<Grimoire, "id" | "name" | "life" | "status">;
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
        const result = await renameGrimoireAction(IDLE, form);
        if (result.kind === "saved") {
          notify(GRIMOIRE_COPY.titleSaved);
          setEditing(false);
        } else if (result.kind === "invalid") {
          setError(result.message);
        }
      });
    },
    [notify, pending],
  );
  const selectTitle = useCallback((popup: HTMLDivElement): boolean => {
    if (popup instanceof HTMLElement) {
      const field = popup.querySelector<HTMLInputElement>("[name=name]");
      if (field !== null) {
        field.focus();
        field.select();
        return false;
      }
    }
    return true;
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
        <GrimoireStatusButton
          questId={id}
          status="active"
          onSaved={restoreFocus}
        />
      )}
      {membersLink}
      <FormDialog
        title={GRIMOIRE_COPY.settings}
        closeLabel={GRIMOIRE_COPY.closeSettings}
        closeDisabled={pending}
        open={editing}
        onOpenChange={changeOpen}
        onOpenAutoFocus={selectTitle}
        trigger={
          <Button
            variant="icon"
            icon="settings"
            label={GRIMOIRE_COPY.settings}
            ref={settingsRef}
          />
        }
      >
        <form className="grid gap-3" noValidate={true} onSubmit={saveTitle}>
          <input type="hidden" name="questId" value={id} />
          <TextField
            label={GRIMOIRE_COPY.titleLabel}
            name="name"
            defaultValue={name}
            maxLength={GRIMOIRE_NAME_MAX_LENGTH}
            error={error}
            readOnly={pending}
          />
          <DialogActions>
            <DialogCancel disabled={pending}>
              {GRIMOIRE_COPY.cancelTitle}
            </DialogCancel>
            <Button type="submit" busy={pending} disabled={pending}>
              {GRIMOIRE_COPY.saveTitle}
            </Button>
          </DialogActions>
        </form>
        {!life && status === "active" && (
          <GrimoireStatusButton questId={id} status="deleted" onSaved={close} />
        )}
      </FormDialog>
    </div>
  );
}

export { GrimoireSettings };
