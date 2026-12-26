"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  type ComponentProps,
  type JSX,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "@/client/base/icon.tsx";
import { PanelRule } from "@/client/base/panel-section.tsx";
import { slideFromNow } from "@/client/base/panel-slide.ts";
import { SidePanel } from "@/client/base/side-panel.tsx";
import { usePanelLocation } from "@/client/shared/use-panel-location.ts";
import { useIsWideScreen } from "@/client/shared/use-wide-screen.ts";
import { CREDITS_PATH } from "@/shared/constants/routes.ts";

function willOpenHere(event: MouseEvent | PointerEvent): boolean {
  return !(
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

function keepRoomFor(link: HTMLAnchorElement, dialog: HTMLDialogElement): void {
  const { pathname, search } = globalThis.location;
  if (`${link.pathname}${link.search}` !== `${pathname}${search}`) {
    dialog.setAttribute("data-leaving", "");
  }
}

function closeOnFollow(event: MouseEvent<HTMLAnchorElement>): void {
  const dialog = event.currentTarget.closest("dialog");
  if (dialog === null || !willOpenHere(event)) {
    return;
  }
  keepRoomFor(event.currentTarget, dialog);
  dialog.close();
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

const DIALOG_IN_FRONT = "[data-surface=dialog][data-open]";

function SitePanel({
  links,
  feedback,
}: {
  readonly links: ReactNode;
  readonly feedback?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const location = usePanelLocation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useIsWideScreen();
  const [openedAt, setOpenedAt] = useState<string | undefined>(undefined);
  const isOpen = openedAt === location;
  if (openedAt !== undefined && !isOpen) {
    setOpenedAt(undefined);
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: A new address ends the leaving state, whatever the address is.
  useLayoutEffect(() => {
    dialogRef.current?.removeAttribute("data-leaving");
  }, [location]);

  function changeOpen(shouldOpen: boolean): void {
    if (shouldOpen) {
      dialogRef.current?.removeAttribute("data-leaving");
      setOpenedAt(location);
    } else {
      setOpenedAt(undefined);
    }
  }

  useEffect((): (() => void) | undefined => {
    if (!(isOpen && wide)) {
      return undefined;
    }
    function closeFromBeside(event: PointerEvent | FocusEvent): void {
      const { target } = event;
      const dialog = dialogRef.current;
      if (
        dialog === null ||
        !(target instanceof Node) ||
        dialog.contains(target) ||
        document.querySelector(DIALOG_IN_FRONT) !== null
      ) {
        return;
      }
      const pressed = target instanceof Element ? target : target.parentElement;
      const link = pressed?.closest("a[href]");
      if (
        link instanceof HTMLAnchorElement &&
        event instanceof PointerEvent &&
        willOpenHere(event)
      ) {
        keepRoomFor(link, dialog);
      }
      slideFromNow(dialog);
      setOpenedAt(undefined);
    }
    document.addEventListener("pointerdown", closeFromBeside, true);
    document.addEventListener("focusin", closeFromBeside, true);
    return (): void => {
      document.removeEventListener("pointerdown", closeFromBeside, true);
      document.removeEventListener("focusin", closeFromBeside, true);
    };
  }, [isOpen, wide]);

  return (
    <SidePanel
      className="site-panel"
      dialogRef={dialogRef}
      trigger={{ className: "start-0" }}
      side="left"
      open={isOpen}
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
