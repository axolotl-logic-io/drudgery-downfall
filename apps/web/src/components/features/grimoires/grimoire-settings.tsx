"use client";

import { unstable_rethrow } from "next/navigation";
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
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { GRIMOIRE_NAME_MAX_LENGTH } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { RenameState } from "@/domain/features/grimoires/rename-state.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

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
      let answer: string | undefined;
      try {
        answer = await changeGrimoireStatusAction({ questId, status });
      } catch (error) {
        unstable_rethrow(error);
        answer = GRIMOIRE_STATUS_COPY.failed;
      }
      if (answer === undefined) {
        onSaved();
      } else if (status === "active") {
        notify(answer, { error: true });
      } else {
        return answer;
      }
      return undefined;
    },
    undefined,
  );
  return (
    <Stack as="form" action={changeStatus} gap={2} align="start">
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
    </Stack>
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
  const [problem, setProblem] = useState<string | undefined>();
  const [pending, startSaving] = useTransition();
  const changeOpen = useCallback(
    (shouldOpen: boolean): void => {
      if (shouldOpen) {
        notify(undefined);
        setProblem(undefined);
      }
      setEditing(shouldOpen);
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
        let result: RenameState;
        try {
          result = await renameGrimoireAction(IDLE, form);
        } catch (error) {
          unstable_rethrow(error);
          result = { kind: "invalid", message: PASSAGES_COPY.saveFailed };
        }
        if (result.kind === "saved") {
          notify(GRIMOIRE_COPY.titleSaved);
          setEditing(false);
        } else if (result.kind === "invalid") {
          setProblem(result.message);
        }
      });
    },
    [notify, pending],
  );
  const selectTitle = useCallback((popup: HTMLDivElement): boolean => {
    const field = popup.querySelector<HTMLInputElement>("[name=name]");
    field?.focus();
    field?.select();
    return field === null;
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
            error={problem}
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
