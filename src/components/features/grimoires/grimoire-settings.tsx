"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { GrimoireNameField } from "@/components/features/grimoires/grimoire-name-field.tsx";
import {
  grimoireNameInput,
  refuseGrimoireName,
} from "@/components/features/grimoires/grimoire-name-input.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const STATUS_CONTROL = {
  active: {
    label: "grimoireStatus.restore",
    variant: "secondary",
    tone: undefined,
    saved: "grimoireStatus.restored",
  },
  deleted: {
    label: "grimoireStatus.delete",
    variant: "link",
    tone: "danger",
    saved: "grimoireStatus.deleted",
  },
} as const;

function GrimoireStatusButton({
  status,
  busy,
  disabled,
  problem,
  onChange,
}: {
  readonly status: GrimoireStatus;
  readonly busy: boolean;
  readonly disabled: boolean;
  readonly problem?: string | undefined;
  readonly onChange: () => void;
}): JSX.Element {
  const t = useTranslations();
  const { label, variant, tone } = STATUS_CONTROL[status];
  return (
    <Stack gap={2} align="start">
      <Button
        variant={variant}
        tone={tone}
        busy={busy}
        disabled={disabled}
        onClick={onChange}
      >
        {t(label)}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </Stack>
  );
}

function GrimoireSettings({
  grimoire: { id, name, status },
  membersLink,
}: {
  readonly grimoire: Pick<Grimoire, "id" | "name" | "status">;
  readonly membersLink?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const settingsRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const notify = useNotification();
  const [problem, setProblem] = useState<string | undefined>();
  const { busy: renaming, request } = useRequest(
    t("grimoire.nameFailed"),
    setProblem,
  );
  const [statusProblem, setStatusProblem] = useState<string | undefined>();
  const { busy: changingStatus, request: requestStatus } = useRequest(
    t("grimoireStatus.failed"),
    status === "active" ? setStatusProblem : undefined,
  );
  const pending = renaming || changingStatus;
  function changeOpen(shouldOpen: boolean): void {
    if (shouldOpen) {
      notify(undefined);
      setProblem(undefined);
      setStatusProblem(undefined);
    }
    setEditing(shouldOpen);
  }
  async function rename(
    form: FormData,
    field: HTMLInputElement | null,
  ): Promise<void> {
    const isSaved = await request(async (): Promise<ActionResult> => {
      const result = await renameGrimoireAction(form);
      if (result.kind === "saved") {
        notify(t("grimoire.nameSaved"));
        setEditing(false);
      }
      return result;
    });
    if (!isSaved) {
      field?.focus();
    }
  }
  function saveTitle(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) {
      return;
    }
    const refusedName = refuseGrimoireName(t, event.currentTarget);
    if (refusedName !== undefined) {
      setProblem(refusedName);
      return;
    }
    reportAsyncEventFailure(
      rename(
        new FormData(event.currentTarget),
        grimoireNameInput(event.currentTarget),
      ),
    );
  }
  const selectTitle = useCallback((popup: HTMLDivElement): boolean => {
    const field = grimoireNameInput(popup);
    field?.focus();
    field?.select();
    return field === null;
  }, []);
  function changeStatus(next: GrimoireStatus): void {
    reportAsyncEventFailure(
      requestStatus(async (): Promise<ActionResult> => {
        const result = await changeGrimoireStatusAction({
          grimoireId: id,
          status: next,
        });
        if (result.kind === "saved") {
          notify(t(STATUS_CONTROL[next].saved));
          setEditing(false);
          if (next === "active") {
            settingsRef.current?.focus({ preventScroll: true });
          }
        }
        return result;
      }),
    );
  }
  function deleteGrimoire(): void {
    changeStatus("deleted");
  }
  function restore(): void {
    changeStatus("active");
  }
  return (
    <div className="flex min-w-0 items-start gap-2">
      {status === "deleted" && (
        <GrimoireStatusButton
          status="active"
          busy={changingStatus}
          disabled={renaming}
          onChange={restore}
        />
      )}
      {membersLink}
      <FormDialog
        title={t("grimoire.settings")}
        closeLabel={t("grimoire.closeSettings")}
        closeDisabled={pending}
        open={editing}
        onOpenChange={changeOpen}
        initialFocus={selectTitle}
        trigger={
          <Button
            variant="icon"
            icon="settings"
            label={t("grimoire.settings")}
            ref={settingsRef}
          />
        }
      >
        <form className="grid gap-3" noValidate={true} onSubmit={saveTitle}>
          <input type="hidden" name="grimoireId" value={id} />
          <GrimoireNameField
            label={t("grimoire.nameLabel")}
            defaultValue={name}
            error={problem}
            readOnly={pending}
          />
          <DialogActions>
            <DialogCancel disabled={pending}>
              {t("grimoire.cancelName")}
            </DialogCancel>
            <Button type="submit" busy={renaming} disabled={changingStatus}>
              {t("grimoire.saveName")}
            </Button>
          </DialogActions>
        </form>
        {status === "active" && (
          <GrimoireStatusButton
            status="deleted"
            busy={changingStatus}
            disabled={renaming}
            problem={statusProblem}
            onChange={deleteGrimoire}
          />
        )}
      </FormDialog>
    </div>
  );
}

export { GrimoireSettings };
