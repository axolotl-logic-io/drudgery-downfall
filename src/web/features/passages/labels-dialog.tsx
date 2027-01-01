"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useState } from "react";
import { removeLabelAction, renameLabelAction } from "@/actions/features/passages/label-actions.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import type { LabelSettings } from "@/web/features/passages/passage-settings-contract.ts";
import { useAction } from "@/web/shared/use-action.ts";

function LabelForm({
  goalId,
  label: { id, name },
}: {
  readonly goalId: GoalId;
  readonly label: Label;
}): JSX.Element {
  const t = useTranslations();
  const [problem, setProblem] = useState<string | undefined>();
  const { busy, start } = useAction(t("labels.failed"), {
    onProblem: (shown: ShownProblem | undefined): void => {
      setProblem(shown?.text);
    },
  });
  const address = { goalId, labelId: id };
  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const written = String(new FormData(event.currentTarget).get("name") ?? "");
    setProblem(undefined);
    start(() => renameLabelAction({ ...address, name: written }), { notice: t("labels.renamed") });
  }
  return (
    <form className="grid gap-2 py-3" aria-label={name} noValidate={true} onSubmit={save}>
      <TextField
        label={t("labels.name")}
        name="name"
        autoComplete="off"
        defaultValue={name}
        error={problem}
        readOnly={busy}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          busy={busy}
          aria-label={t("labels.saveNamed", { name })}
        >
          {t("labels.save")}
        </Button>
        <Button
          variant="link"
          tone="danger"
          size="sm"
          disabled={busy}
          aria-label={t("labels.removeNamed", { name })}
          onClick={(): void => {
            setProblem(undefined);
            start(() => removeLabelAction(address), { notice: t("labels.removed") });
          }}
        >
          {t("labels.remove")}
        </Button>
      </div>
    </form>
  );
}

function LabelsDialog({ goalId, labels }: LabelSettings): JSX.Element {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  return (
    <FormDialog
      title={t("labels.title")}
      description={t("labels.description")}
      closeLabel={t("labels.close")}
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="icon" icon="settings" label={t("labels.title")} />}
    >
      <ul className="divide-y divide-line-row">
        {labels.map((label) => (
          <li key={label.id}>
            <LabelForm goalId={goalId} label={label} />
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}

export { LabelsDialog };
