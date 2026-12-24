"use client";

import Link from "next/link";
import {
  type JSX,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { PanelRule } from "@/components/base/panel-section.tsx";
import { slideFromNow } from "@/components/base/panel-slide.ts";
import { SidePanel } from "@/components/base/side-panel.tsx";
import { AppearanceChoices } from "@/components/features/appearance/appearance-choices.tsx";
import { CREDITS_PATH } from "@/constants/shared/routes.ts";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

// Whether a plain click or press follows a link in this tab, rather than
// opening it elsewhere.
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

// A docked site panel closing for a link to another page keeps the
// breadcrumbs' room until that page shows, so the page
// header doesn't move before the page does. SidePanel clears it then.
function keepRoomFor(link: HTMLAnchorElement, dialog: HTMLDialogElement): void {
  const { pathname, search } = globalThis.location;
  if (`${link.pathname}${link.search}` !== `${pathname}${search}`) {
    dialog.setAttribute("data-leaving", "");
  }
}

// Closes the panel when followed, even to the page already shown.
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
  children,
}: {
  readonly href: string;
  readonly children: string;
}): JSX.Element {
  return (
    <Link
      className="flex min-h-target items-center gap-2 rounded-action px-2 text-action-ink hover:bg-field hover:underline hover:underline-offset-4 focus-visible:bg-field focus-visible:text-action-ink"
      href={href}
      onClick={closeOnFollow}
    >
      {children}
    </Link>
  );
}

// A dialog like Quick Add can sit in front of the docked site panel.
const DIALOG_IN_FRONT = "[data-surface=dialog][data-open]";

function SitePanelShell({
  links,
  location,
}: {
  readonly links: ReactNode;
  readonly location?: string;
}): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useIsWideScreen();
  const [openedAt, setOpenedAt] = useState<
    { readonly location: string | undefined } | undefined
  >(undefined);
  const isOpen = openedAt !== undefined && openedAt.location === location;
  if (openedAt !== undefined && !isOpen) {
    setOpenedAt(undefined);
  }
  useLayoutEffect(() => {
    if (location !== undefined) {
      dialogRef.current?.removeAttribute("data-leaving");
    }
  }, [location]);

  function changeOpen(shouldOpen: boolean): void {
    if (shouldOpen) {
      dialogRef.current?.removeAttribute("data-leaving");
      setOpenedAt({ location });
    } else {
      setOpenedAt(undefined);
    }
  }

  // The docked site panel closes when a press or keyboard focus lands beside
  // it, so it never covers the focused control, unless a dialog is in front. A
  // pressed link keeps the breadcrumbs' room until its page shows, so a
  // breadcrumb doesn't move away from the press that follows it.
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
        expand: SITE_PANEL_COPY.title,
        collapse: SITE_PANEL_COPY.close,
      }}
    >
      {links}
      <PanelRule />
      <AppearanceChoices />
      <PanelRule />
      <PanelLink href={CREDITS_PATH}>{CREDITS_COPY.panelLink}</PanelLink>
    </SidePanel>
  );
}

// The panel closes when the address changes.
function SitePanel({ links }: { readonly links: ReactNode }): JSX.Element {
  const location = usePanelLocation();
  return <SitePanelShell links={links} location={location} />;
}

export { PanelLink, SitePanel };
