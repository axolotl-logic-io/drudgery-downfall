"use client";

import { useTranslations } from "next-intl";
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
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import type { Translate } from "@/i18n/translate.ts";

function signOutFailed(t: Translate): string {
  return t("account.signOutFailed");
}

function SignOutButtons(): JSX.Element {
  const t = useTranslations();
  const here = useFormAction<string | undefined>(signOutAction, undefined, () =>
    signOutFailed(t),
  );
  const everywhere = useFormAction<string | undefined>(
    signOutEverywhereAction,
    undefined,
    () => signOutFailed(t),
  );
  const everywhereFormRef = useRef<HTMLFormElement>(null);
  function signOutEverywhere(): void {
    everywhereFormRef.current?.requestSubmit();
  }

  return (
    <Stack gap={4}>
      <form {...here.form}>
        <Button busy={here.busy} type="submit" variant="secondary">
          {t("account.signOut")}
        </Button>
      </form>
      {here.state !== undefined && <Alert>{here.state}</Alert>}
      <FolioDivider />
      <p className="text-muted">{t("account.signOutEverywhereHint")}</p>
      <form {...everywhere.form} ref={everywhereFormRef}>
        <noscript>
          <Button type="submit" tone="danger">
            {t("account.signOutEverywhere")}
          </Button>
        </noscript>
        <ConfirmDialog
          cancelLabel={t("account.cancel")}
          confirmLabel={t("account.signOutEverywhere")}
          description={t("account.signOutEverywhereDescription")}
          hasBin={false}
          onConfirm={signOutEverywhere}
          title={t("account.signOutEverywhereTitle")}
          tone="danger"
          trigger={
            <Button
              busy={everywhere.busy}
              className="in-[form:has(>noscript>button)]:hidden"
              tone="danger"
            >
              {t("account.signOutEverywhere")}
            </Button>
          }
        />
      </form>
      {everywhere.state !== undefined && <Alert>{everywhere.state}</Alert>}
    </Stack>
  );
}

export { SignOutButtons };
