"use client";

import {
  type JSX,
  type SubmitEvent,
  useCallback,
  useRef,
  useState,
} from "react";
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
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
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
  readonly finalFocus: () => boolean;
}): JSX.Element {
  const { kind } = mode;
  const [nameProblem, setNameProblem] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);
  const focusField = useCallback((): boolean => {
    const field = formRef.current?.querySelector("input, select");
    if (field instanceof HTMLElement) {
      field.focus();
      return false;
    }
    return true;
  }, []);
  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mode.kind === "move") {
      const parentId = NODE_ID.safeParse(form.get("destination")).data ?? null;
      onSave({ kind: "move", id: mode.node.id, to: { parentId } });
      return;
    }
    const checked = PASSAGE_WORD.safeParse(form.get("name"));
    if (!checked.success) {
      const [issue] = checked.error.issues;
      setNameProblem(COPY.sectionNameProblem(issue?.message));
      formRef.current?.querySelector("input")?.focus();
      return;
    }
    setNameProblem(undefined);
    const name = checked.data;
    if (mode.kind === "section") {
      onSave({
        kind: "add",
        after: mode.after,
        inside: mode.inside,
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
  let title: string = COPY.addSection;
  let initialName: string | undefined;
  if (kind === "rename") {
    title = COPY.rename;
    if (mode.node.kind === "section") {
      initialName = mode.node.name;
    }
  } else if (kind === "move") {
    title = COPY.moveTo;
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
      closeLabel={COPY.close}
      closeDisabled={busy}
      trigger={null}
      open={true}
      onOpenChange={onOpenChange}
      initialFocus={focusField}
      finalFocus={finalFocus}
    >
      <form ref={formRef} className="grid gap-3" onSubmit={onSubmit}>
        {(kind === "section" || kind === "rename") && (
          <TextField
            label={COPY.sectionName}
            name="name"
            defaultValue={initialName}
            required={true}
            maxLength={PASSAGE_WORD_MAX}
            error={nameProblem}
          />
        )}
        {kind === "move" && (
          <SelectField
            label={COPY.destination}
            name="destination"
            defaultValue={mode.node.parentId ?? ""}
            options={[
              { value: "", label: COPY.noSection },
              ...sections
                .filter(({ id }) => !excluded.has(id))
                .map(({ id }) => ({ value: id, label: path.get(id) ?? "" })),
            ]}
          />
        )}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{COPY.cancel}</DialogCancel>
          <Button type="submit" busy={busy}>
            {COPY.save}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { OutlineDialog };
