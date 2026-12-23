"use client";

import type { JSX } from "react";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

function connectFailed(): { readonly error: string } {
  return { error: ZOTERO_COPY.setup.connectFailed };
}

// The owner's button that sends them to Zotero to connect again, then back
// to this list.
function ReconnectForm({
  questId,
  section,
  label,
}: {
  readonly questId: GrimoireId;
  readonly section: string;
  readonly label: string;
}): JSX.Element {
  const { state, form, pending } = useFormAction(
    connectZoteroAction,
    {},
    connectFailed,
  );
  const problem = state.error;
  return (
    <form {...form}>
      <input name="questId" type="hidden" value={questId} />
      <input name="section" type="hidden" value={section} />
      <Button type="submit" disabled={pending}>
        {label}
      </Button>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </form>
  );
}

export { ReconnectForm };
