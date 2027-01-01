"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { Button } from "@/web/base/button.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";

function PinTableDialog({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <FormDialog
      title={name}
      width="card"
      closeLabel={t("pinTable.close")}
      trigger={<Button variant="title">{name}</Button>}
    >
      {children}
    </FormDialog>
  );
}

export { PinTableDialog };
