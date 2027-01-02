"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ComponentProps, JSX, MouseEvent, ReactNode } from "react";
import { CREDITS_PATH } from "@/shared/constants/routes.ts";
import { Icon } from "@/web/base/icon.tsx";
import { PanelRule } from "@/web/base/panel-section.tsx";
import { SidePanel } from "@/web/base/side-panel.tsx";
import { usePanelOpen } from "@/web/shared/use-panel-open.ts";
import { useIsWideScreen } from "@/web/shared/use-wide-screen.ts";

function willOpenHere(event: MouseEvent): boolean {
  return !(
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

function closeOnFollow(event: MouseEvent<HTMLAnchorElement>): void {
  if (willOpenHere(event)) {
    event.currentTarget.closest("dialog")?.close();
  }
}

function PanelLink({
  href,
  icon,
  children,
}: {
  readonly href: string;
  readonly icon?: ComponentProps<typeof Icon>["name"] | undefined;
  readonly children: string;
}): JSX.Element {
  return (
    <Link
      className="flex min-h-target items-center gap-2 rounded-action px-2 text-action-ink hover:bg-field hover:underline hover:underline-offset-4 focus-visible:bg-field focus-visible:text-action-ink"
      href={href}
      onClick={closeOnFollow}
    >
      {icon !== undefined && <Icon name={icon} />}
      {children}
    </Link>
  );
}

function SitePanel({
  links,
  feedback,
}: {
  readonly links: ReactNode;
  readonly feedback?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const wide = useIsWideScreen();
  const [open, changeOpen] = usePanelOpen();

  return (
    <SidePanel
      className="site-panel"
      trigger={{}}
      side="left"
      open={open}
      wide={wide}
      onOpenChange={changeOpen}
      labels={{
        expand: t("sitePanel.title"),
        collapse: t("sitePanel.close"),
      }}
    >
      {links}
      <PanelRule />
      {feedback}
      <PanelLink href={CREDITS_PATH}>{t("credits.heading")}</PanelLink>
    </SidePanel>
  );
}

export { PanelLink, SitePanel };
