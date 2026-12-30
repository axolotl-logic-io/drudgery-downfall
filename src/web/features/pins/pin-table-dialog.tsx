"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useState } from "react";
import { Button } from "@/web/base/button.tsx";
import { CloseDialogContext } from "@/web/base/dialog-close.ts";
import { FormDialog } from "@/web/base/form-dialog.tsx";

function PinTableDialog({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  function close(): void {
    setOpen(false);
  }
  return (
    <FormDialog
      title={name}
      width="card"
      closeLabel={t("pinTable.close")}
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="title">{name}</Button>}
    >
      <CloseDialogContext value={close}>{children}</CloseDialogContext>
    </FormDialog>
  );
}

export { PinTableDialog };
