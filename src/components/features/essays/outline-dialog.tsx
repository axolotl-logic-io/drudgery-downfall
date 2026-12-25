"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useRef, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { SelectField, TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import type { OutlineDialogMode } from "@/components/features/essays/outline-view.ts";
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import {
  NODE_ID,
  type NodeId,
  type OutlineChange,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import { PASSAGE_WORD } from "@/domain/features/passages/passage.ts";
import {
  outlineBranch,
  outlineChildren,
} from "@/util/features/essays/outline.ts";

function OutlineDialog({
  mode,
  nodes,
  busy,
  problem,
  onClose,
  onSave,
  finalFocus,
}: {
  readonly mode: OutlineDialogMode;
  readonly nodes: readonly OutlineNode[];
  readonly busy: boolean;
  readonly problem: string | undefined;
  readonly onClose: () => void;
  readonly onSave: (change: OutlineChange) => void;
  readonly finalFocus: () => boolean | undefined;
}): JSX.Element {
  const t = useTranslations();
  const { kind } = mode;
  const [nameProblem, setNameProblem] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);
  function firstField(): HTMLElement | null | undefined {
    return formRef.current?.querySelector<HTMLElement>("input, select");
  }
  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mode.kind === "move") {
      const destination = form.get("destination");
      const parentId = destination === "" ? null : NODE_ID.parse(destination);
      onSave({ kind: "move", id: mode.node.id, to: { parentId } });
      return;
    }
    const checked = PASSAGE_WORD.safeParse(form.get("name"));
    if (!checked.success) {
      const [issue] = checked.error.issues;
      setNameProblem(
        t("essay.sectionNameProblem", {
          problem: issue?.message ?? "missing",
          max: PASSAGE_WORD_MAX,
        }),
      );
      formRef.current?.querySelector("input")?.focus();
      return;
    }
    setNameProblem(undefined);
    const name = checked.data;
    if (mode.kind === "section") {
      onSave({
        kind: "add",
        place: mode.place,
        node: { kind: mode.kind, name },
      });
    } else {
      onSave({ kind: "rename", id: mode.node.id, name });
    }
  }
  function onOpenChange(shouldOpen: boolean): void {
    if (!shouldOpen) {
      onClose();
    }
  }
  let title: string = t("essay.addSection");
  let initialName: string | undefined;
  if (kind === "rename") {
    title = t("essay.rename");
    if (mode.node.kind === "section") {
      initialName = mode.node.name;
    }
  } else if (kind === "move") {
    title = t("essay.moveTo");
  }
  const sections = nodes.filter((node) => node.kind === "section");
  const excluded = new Set<NodeId>();
  if (kind === "move") {
    excluded.add(mode.node.id);
    const descendants = outlineBranch(outlineChildren(nodes), mode.node.id);
    for (const { id } of descendants) {
      excluded.add(id);
    }
  }
  const path = new Map<NodeId | null, string>();
  for (const section of sections) {
    const parent = path.get(section.parentId);
    let label = section.name;
    if (parent !== undefined) {
      label = `${parent} / ${label}`;
    }
    path.set(section.id, label);
  }
  return (
    <FormDialog
      title={title}
      closeLabel={t("essay.close")}
      closeDisabled={busy}
      open={true}
      onOpenChange={onOpenChange}
      initialFocus={firstField}
      finalFocus={finalFocus}
    >
      <form ref={formRef} className="grid gap-3" onSubmit={onSubmit}>
        {(kind === "section" || kind === "rename") && (
          <TextField
            label={t("essay.sectionName")}
            hint={t("forms.characterLimit", { max: PASSAGE_WORD_MAX })}
            name="name"
            defaultValue={initialName}
            required={true}
            error={nameProblem}
          />
        )}
        {kind === "move" && (
          <SelectField
            label={t("essay.destination")}
            name="destination"
            defaultValue={mode.node.parentId ?? ""}
            options={[
              { value: "", label: t("essay.noSection") },
              ...sections
                .filter(({ id }) => !excluded.has(id))
                .map(({ id }) => ({ value: id, label: path.get(id) ?? "" })),
            ]}
          />
        )}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("essay.cancel")}</DialogCancel>
          <Button type="submit" busy={busy}>
            {t("essay.save")}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { OutlineDialog };
