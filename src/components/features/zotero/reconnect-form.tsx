"use client";

import type { JSX } from "react";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { useReportSetupBusy } from "@/components/features/zotero/zotero-setup-busy.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

function connectFailed(): { readonly error: string } {
  return { error: ZOTERO_COPY.setup.connectFailed };
}

// The owner's button that sends them to Zotero to connect again, then back to
// this passage.
function ReconnectForm({
  grimoireId,
  section,
  label,
}: {
  readonly grimoireId: GrimoireId;
  readonly section: string;
  readonly label: string;
}): JSX.Element {
  const { state, form, busy } = useFormAction(
    connectZoteroAction,
    {},
    connectFailed,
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
