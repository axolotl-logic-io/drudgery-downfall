"use client";

import { type JSX, useRef } from "react";
import {
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

function signOutFailed(): string {
  return ACCOUNT_COPY.signOutFailed;
}

// Sign out of this browser, or confirm ending every session.
function SignOutButtons(): JSX.Element {
  const here = useFormAction<string | undefined>(
    signOutAction,
    undefined,
    signOutFailed,
  );
  const everywhere = useFormAction<string | undefined>(
    signOutEverywhereAction,
    undefined,
    signOutFailed,
  );
  const everywhereFormRef = useRef<HTMLFormElement>(null);
  function signOutEverywhere(): void {
    everywhereFormRef.current?.requestSubmit();
  }

  return (
    <Stack gap={4}>
      <form {...here.form}>
        <Button busy={here.busy} type="submit" variant="secondary">
          {ACCOUNT_COPY.signOut}
        </Button>
      </form>
      {here.state !== undefined && <Alert>{here.state}</Alert>}
      <FolioDivider />
      <p className="text-muted">{ACCOUNT_COPY.signOutEverywhereDescription}</p>
      <form {...everywhere.form} ref={everywhereFormRef}>
        <noscript>
          <Button type="submit" tone="danger">
            {ACCOUNT_COPY.signOutEverywhere}
          </Button>
        </noscript>
        <ConfirmDialog
          cancelLabel={ACCOUNT_COPY.cancel}
          confirmLabel={ACCOUNT_COPY.signOutEverywhere}
          description={ACCOUNT_COPY.signOutEverywhereDescription}
          hasBin={false}
          onConfirm={signOutEverywhere}
          title={ACCOUNT_COPY.signOutEverywhereTitle}
          tone="danger"
          trigger={
            <Button
              busy={everywhere.busy}
              className="in-[form:has(>noscript>button)]:hidden"
              tone="danger"
            >
              {ACCOUNT_COPY.signOutEverywhere}
            </Button>
          }
        />
      </form>
      {everywhere.state !== undefined && <Alert>{everywhere.state}</Alert>}
    </Stack>
  );
}

export { SignOutButtons };
