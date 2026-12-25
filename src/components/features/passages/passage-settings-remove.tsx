"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";

function PassageSettingsRemove({
  label,
  copy,
  onConfirm,
  busy,
}: {
  readonly label: string;
  readonly copy: {
    readonly title: string;
    readonly description: string;
    readonly confirm: string;
    readonly cancel: string;
  };
  readonly onConfirm: () => void;
  readonly busy: boolean;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ConfirmDialog
        trigger={
          <Button
            className="justify-self-start"
            variant="link"
            tone="danger"
            busy={busy}
          >
            {label}
          </Button>
        }
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        tone="danger"
        onConfirm={onConfirm}
      />
    </div>
  );
}

export { PassageSettingsRemove };
