"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { useReportSetupBusy } from "@/components/features/zotero/zotero-setup-busy.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import type { Translate } from "@/i18n/translate.ts";

function connectUnsent(t: Translate): { readonly error: string } {
  return { error: t("zotero.setup.connectUnsent") };
}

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
  const { state, form, busy } = useFormAction(connectZoteroAction, {}, () =>
    connectUnsent(t),
  );
  useReportSetupBusy(busy);
  const problem = state.error;
  return (
    <Stack as="form" {...form} gap={3} align="start">
      <input name="grimoireId" type="hidden" value={grimoireId} />
      <input name="section" type="hidden" value={section} />
      <Button type="submit" busy={busy}>
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </Stack>
  );
}

export { ReconnectForm };
