"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { Button } from "@/web/base/button.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Stack } from "@/web/base/stack.tsx";
import { useCopy } from "@/web/shared/use-copy.ts";
import { useFullUrl } from "@/web/shared/use-full-url.ts";

function CopyRow({
  label,
  text,
  copyLabel,
  copied,
  failed,
  isCode = false,
}: {
  readonly label: string;
  readonly text: string;
  readonly copyLabel: string;
  readonly copied: string;
  readonly failed: string;
  readonly isCode?: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { copy } = useCopy(text, { copied, failed });
  return (
    <div className="flex items-center gap-3">
      <dl className="min-w-0 flex-1">
        <dt className="text-sm text-muted">{label}</dt>
        <dd
          className={mergeClasses(
            "min-h-lh wrap-anywhere",
            isCode && "text-lg font-bold tracking-widest text-experience",
          )}
        >
          {text}
        </dd>
      </dl>
      <Button aria-label={copyLabel} onClick={copy} variant="secondary">
        {t("skirmish.copy")}
      </Button>
    </div>
  );
}

/** The link and the code that let other people into a skirmish. */
function Invite({ code }: { readonly code: SkirmishCode }): JSX.Element {
  const t = useTranslations();
  const url = useFullUrl(skirmishPath(code));
  return (
    <Stack gap={3}>
      <CopyRow
        copied={t("skirmish.linkCopied")}
        copyLabel={t("skirmish.copyInviteLink")}
        failed={t("skirmish.linkCopyFailed", { text: url })}
        label={t("skirmish.inviteLink")}
        text={url}
      />
      <CopyRow
        copied={t("skirmish.codeCopied")}
        copyLabel={t("skirmish.copyCode")}
        failed={t("skirmish.codeCopyFailed", { text: code })}
        isCode={true}
        label={t("skirmish.codeLabel")}
        text={code}
      />
      <p className="text-sm text-muted">{t("skirmish.inviteHint")}</p>
    </Stack>
  );
}

function InviteDialog({ code }: { readonly code: SkirmishCode }): JSX.Element {
  const t = useTranslations();
  return (
    <FormDialog
      closeLabel={t("skirmish.closeInvite")}
      title={t("skirmish.invite")}
      trigger={
        <Button variant="secondary">
          <Icon name="invite-person" />
          {t("skirmish.invite")}
        </Button>
      }
    >
      <Invite code={code} />
    </FormDialog>
  );
}

export { Invite, InviteDialog };
