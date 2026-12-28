"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useReportSetupBusy } from "@/web/features/zotero/zotero-setup-busy.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";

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
