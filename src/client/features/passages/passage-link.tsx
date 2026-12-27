"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/client/base/button.tsx";
import { buttonAppearance } from "@/client/base/button-appearance.ts";
import { ConfirmDialog } from "@/client/base/confirm-dialog.tsx";

/** Asks first when following the link would lose an edit. */
function PassageLink({
  href,
  text,
  edited,
  onLeave,
}: {
  readonly href: Route;
  readonly text: string;
  readonly edited: boolean;
  readonly onLeave: () => void;
}): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const look = { variant: "link", className: "justify-self-start" } as const;
  if (!edited) {
    return (
      <Link {...buttonAppearance(look)} href={href} onNavigate={onLeave}>
        {t("taskEdit.goToPassage")}
      </Link>
    );
  }
  return (
    <ConfirmDialog
      trigger={<Button {...look}>{t("taskEdit.goToPassage")}</Button>}
      title={t("taskEdit.leave")}
      description={t("taskEdit.leaveDetail", { text })}
      confirmLabel={t("taskEdit.discard")}
      cancelLabel={t("taskEdit.keepEditing")}
      onConfirm={(): void => {
        onLeave();
        router.push(href);
      }}
    />
  );
}

export { PassageLink };
