"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { disconnectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { KeyWarning } from "@/components/features/zotero/key-warning.tsx";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

type StepState = "done" | "now" | "later";

function SetupStep({
  numeral,
  state,
  title,
  children,
}: {
  readonly numeral: "i" | "ii" | "iii";
  readonly state: StepState;
  readonly title: ReactNode;
  readonly children?: ReactNode;
}): JSX.Element {
  const mark: string = state === "done" ? "✓" : numeral;
  return (
    <li
      className="group/setup-step relative grid grid-cols-row-leading gap-x-2.5 pb-3 not-last:after:absolute not-last:after:inset-s-2.75 not-last:after:top-5.5 not-last:after:bottom-1 not-last:after:w-px not-last:after:bg-line/30"
      data-state={state}
    >
      <span
        className="relative grid size-5.5 place-items-center rounded-full border border-line bg-field font-heading text-xs font-semibold group-data-[state=done]/setup-step:border-primary group-data-[state=done]/setup-step:bg-primary group-data-[state=done]/setup-step:text-on-primary group-data-[state=now]/setup-step:border-rubric group-data-[state=now]/setup-step:bg-rubric group-data-[state=now]/setup-step:text-field"
        aria-hidden="true"
      >
        {mark}
      </span>
      <Stack gap={2}>
        <Heading as="h3" className="mt-0.5" size="part">
          {title}
        </Heading>
        {children}
      </Stack>
    </li>
  );
}

function ConnectedStep({
  username,
}: {
  readonly username: string;
}): JSX.Element {
  const t = useTranslations();
  const { busy, request } = useRequest(t("zotero.setup.disconnectFailed"));
  const notify = useNotification();
  function disconnect(): void {
    reportAsyncEventFailure(
      request(async () => {
        const result = await disconnectZoteroAction();
        if (result.kind === "saved" && !result.revoked) {
          notify(<KeyWarning>{t("zotero.setup.keyKept")}</KeyWarning>, {
            error: true,
          });
        }
        return result;
      }),
    );
  }
  const title = (
    <>
      {t("zotero.setup.steps.connected")}{" "}
      <small className="ms-1 font-body text-sm font-normal text-muted">
        {t("zotero.setup.steps.connectedAs", { username })}
      </small>
    </>
  );
  return (
    <SetupStep numeral="i" state="done" title={title}>
      <ConfirmDialog
        trigger={
          <Button
            className="self-start"
            variant="link"
            size="sm"
            tone="danger"
            busy={busy}
          >
            {t("zotero.setup.steps.disconnect")}
          </Button>
        }
        title={t("zotero.setup.disconnectConfirm.title")}
        description={t("zotero.setup.disconnectConfirm.description")}
        confirmLabel={t("zotero.setup.disconnectConfirm.confirm")}
        cancelLabel={t("zotero.setup.disconnectConfirm.cancel")}
        onConfirm={disconnect}
        tone="danger"
      />
    </SetupStep>
  );
}

function CheckmarksTitle(): JSX.Element {
  const t = useTranslations();
  return (
    <>
      {t("zotero.setup.steps.checkmarks")}{" "}
      <small className="ms-1 font-body text-sm font-normal text-muted">
        {t("zotero.setup.steps.optional")}
      </small>
    </>
  );
}

export { CheckmarksTitle, ConnectedStep, SetupStep };
