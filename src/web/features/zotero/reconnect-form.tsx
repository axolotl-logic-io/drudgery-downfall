"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useReportSetupBusy } from "@/web/features/zotero/zotero-setup-busy.ts";
import { formProblems } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";

const IDLE: FormState = { kind: "idle" };

function ReconnectForm({
  grimoireId,
  section,
  label,
}: {
  readonly grimoireId: GrimoireId;
  readonly section: string;
  readonly label: string;
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy } = useFormAction<FormState>(connectZoteroAction, IDLE, () => ({
    kind: "problem",
    text: t("zotero.setup.connectUnsent"),
  }));
  useReportSetupBusy(busy);
  const { formProblem } = formProblems(state);
  return (
    <Stack as="form" {...form} gap={3} align="start">
      <input name="grimoireId" type="hidden" value={grimoireId} />
      <input name="section" type="hidden" value={section} />
      <Button type="submit" busy={busy}>
        {label}
      </Button>
      {formProblem !== undefined && <Alert>{formProblem}</Alert>}
    </Stack>
  );
}

export { ReconnectForm };
