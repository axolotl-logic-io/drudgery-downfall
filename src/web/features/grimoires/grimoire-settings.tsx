"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type SubmitEvent, useCallback, useRef, useState } from "react";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { GrimoireNameField } from "@/web/features/grimoires/grimoire-name-field.tsx";
import {
  grimoireNameInput,
  refuseGrimoireName,
} from "@/web/features/grimoires/grimoire-name-input.ts";
import { useAction } from "@/web/shared/use-action.ts";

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
      <Button variant={variant} tone={tone} busy={busy} disabled={disabled} onClick={onChange}>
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
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const {
    busy: renaming,
    run,
    clearNotice: clearRenamed,
  } = useAction(t("grimoire.nameFailed"), { onProblem: setProblem });
  const [statusProblem, setStatusProblem] = useState<ShownProblem | undefined>();
  const {
    busy: changingStatus,
    start: startStatus,
    clearNotice: clearStatus,
  } = useAction(
    t("grimoireStatus.failed"),
    status === "active" ? { onProblem: setStatusProblem } : {},
  );
  const pending = renaming || changingStatus;
  function changeOpen(shouldOpen: boolean): void {
    if (shouldOpen) {
      clearRenamed();
      clearStatus();
      setProblem(undefined);
      setStatusProblem(undefined);
    }
    setEditing(shouldOpen);
  }
  async function rename(form: FormData, field: HTMLInputElement | null): Promise<void> {
    const isSaved = await run(() => renameGrimoireAction(form), {
      onSaved: () => {
        setEditing(false);
      },
      notice: t("grimoire.nameSaved"),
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
      setProblem({ kind: "problem", text: refusedName, field: "name" });
      return;
    }
    reportAsyncEventFailure(
      rename(new FormData(event.currentTarget), grimoireNameInput(event.currentTarget)),
    );
  }
  const selectTitle = useCallback((popup: HTMLDivElement): boolean => {
    const field = grimoireNameInput(popup);
    field?.focus();
    field?.select();
    return field === null;
  }, []);
  function changeStatus(next: GrimoireStatus): void {
    startStatus(() => changeGrimoireStatusAction({ grimoireId: id, status: next }), {
      onSaved: () => {
        setEditing(false);
        if (next === "active") {
          settingsRef.current?.focus({ preventScroll: true });
        }
      },
      notice: t(STATUS_CONTROL[next].saved),
    });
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
          <Button variant="icon" icon="settings" label={t("grimoire.settings")} ref={settingsRef} />
        }
      >
        <form className="grid gap-3" noValidate={true} onSubmit={saveTitle}>
          <input type="hidden" name="grimoireId" value={id} />
          <GrimoireNameField
            label={t("grimoire.nameLabel")}
            defaultValue={name}
            error={problem?.text}
            readOnly={pending}
          />
          <DialogActions>
            <DialogCancel disabled={pending}>{t("grimoire.cancelName")}</DialogCancel>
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
            problem={statusProblem?.text}
            onChange={deleteGrimoire}
          />
        )}
      </FormDialog>
    </div>
  );
}

export { GrimoireSettings };
