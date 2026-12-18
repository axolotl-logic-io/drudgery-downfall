"use client";

import { type JSX, useCallback, useRef } from "react";
import {
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/accounts/settings.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { ConfirmDialog } from "@/client/shared/ui/confirm-dialog.tsx";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";

// Sign out of this browser, or confirm ending every session.
export function SignOutButtons(): JSX.Element {
  const everywhereFormRef = useRef<HTMLFormElement>(null);
  const signOutEverywhere = useCallback((): void => {
    everywhereFormRef.current?.requestSubmit();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <form action={signOutAction}>
        <Button type="submit" variant="secondary">
          {ACCOUNT_COPY.signOut}
        </Button>
      </form>
      <FolioDivider />
      <p className="text-muted">{ACCOUNT_COPY.signOutEverywhereDescription}</p>
      <form action={signOutEverywhereAction} ref={everywhereFormRef}>
        <noscript>
          <Button type="submit" variant="danger">
            {ACCOUNT_COPY.signOutEverywhere}
          </Button>
        </noscript>
        <ConfirmDialog
          cancelLabel={ACCOUNT_COPY.stay}
          confirmLabel={ACCOUNT_COPY.signOutEverywhere}
          description={ACCOUNT_COPY.signOutEverywhereDescription}
          onConfirm={signOutEverywhere}
          title={ACCOUNT_COPY.signOutEverywhereTitle}
          trigger={
            <Button
              className="in-[form:has(>noscript>button)]:hidden"
              variant="danger"
            >
              {ACCOUNT_COPY.signOutEverywhere}
            </Button>
          }
        />
      </form>
    </div>
  );
}
