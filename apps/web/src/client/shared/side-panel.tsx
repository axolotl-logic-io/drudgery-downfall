"use client";

import {
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { NotificationTarget } from "@/client/shared/notification-target.tsx";
import { slideFromNow } from "@/client/shared/panel-slide.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { useSettling } from "@/client/shared/use-hydrated.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { mergeClasses } from "@/shared/presentation/ui/merge-classes.ts";

type IconName = Parameters<typeof Icon>[0]["name"];

const PANEL_CONTROLS = "button, a[href], input, select, textarea, [tabindex]";
const PANEL_TAB =
  "absolute top-0 m-0 h-panel-tab-height w-panel-tab-width shrink-0 cursor-pointer justify-center rounded-none rounded-ee-box border-0 border-line border-e border-b bg-side-panel-surface p-0 ps-(--line-width) text-foreground focus-visible:-outline-offset-(--focus-offset) hover:text-primary data-[side=right]:rounded-ee-none data-[side=right]:rounded-es-box data-[side=right]:border-e-0 data-[side=right]:border-s data-[side=right]:ps-0 data-[side=right]:pe-(--line-width)";

// Native dialogs can send the last Tab to the document body.
function containDrawerFocus(event: KeyboardEvent<HTMLDialogElement>): void {
  if (
    event.defaultPrevented ||
    event.key !== "Tab" ||
    !event.currentTarget.matches(":modal")
  ) {
    return;
  }
  const surface = event.currentTarget.querySelector(
    "[data-surface=dialog][data-open]",
  );
  const scope = surface ?? event.currentTarget;
  const controls = [
    ...scope.querySelectorAll<HTMLElement>(PANEL_CONTROLS),
  ].filter(
    (control) =>
      control.tabIndex >= 0 &&
      !control.hasAttribute("data-base-ui-focus-guard") &&
      !control.matches(":disabled") &&
      control.getClientRects().length > 0 &&
      getComputedStyle(control).visibility === "visible",
  );
  if (surface !== null && controls.length > 0) {
    const active = document.activeElement;
    let index = -1;
    if (active instanceof HTMLElement) {
      index = controls.indexOf(active);
    }
    let offset = 1;
    if (event.shiftKey) {
      offset = -1;
    }
    event.preventDefault();
    event.stopPropagation();
    controls.at((index + offset + controls.length) % controls.length)?.focus();
    return;
  }
  const first = controls.at(0);
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    event.stopPropagation();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    event.stopPropagation();
    first?.focus();
  }
}

// A controlled panel with docked and modal modes. It owns the drawer,
// both tabs, animation, and focus. The caller owns its open state.
function SidePanel({
  children,
  className,
  dialogRef,
  trigger: { className: triggerClassName, host: triggerHost, icon: tabIcon },
  side,
  labels: { panel: label, expand: openLabel, collapse: closeLabel },
  open,
  wide,
  onOpenChange,
}: {
  readonly children: ReactNode;
  readonly className: string;
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
  readonly trigger: {
    readonly className: string;
    readonly host?: HTMLElement | null;
    readonly icon?: IconName;
  };
  readonly side: "left" | "right";
  readonly labels: {
    readonly panel?: string | undefined;
    readonly expand: string;
    readonly collapse: string;
  };
  readonly open: boolean;
  readonly wide: boolean;
  readonly onOpenChange: (open: boolean) => void;
}): JSX.Element {
  const settling = useSettling();
  const panelId = useId();
  const closeId = `${panelId}-close`;
  let closedBy: "any" | "closerequest" = "any";
  if (wide) {
    closedBy = "closerequest";
  }
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const focusOnChangeRef = useRef<"trigger" | "close" | undefined>(undefined);
  const activeRef = useRef<boolean>(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    activeRef.current = true;
    // Next can hide a kept page. Release its modal before the next page shows.
    return (): void => {
      activeRef.current = false;
      dialog?.close();
    };
  }, [dialogRef]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (!open) {
      const focusInside = dialog.contains(document.activeElement);
      if (dialog.open) {
        dialog.close();
      }
      if (focusInside || focusOnChangeRef.current === "trigger") {
        triggerRef.current?.focus({ preventScroll: true });
      }
      focusOnChangeRef.current = undefined;
      return;
    }

    const modal = dialog.matches(":modal");
    if (wide && modal) {
      dialog.close();
    }
    if (wide) {
      // A dock restored on arrival leaves focus wherever the page put it.
      dialog.setAttribute("open", "");
      if (focusOnChangeRef.current === "close") {
        closeRef.current?.focus({ preventScroll: true });
      }
    } else if (!modal) {
      if (dialog.open) {
        dialog.close();
      }
      dialog.showModal();
      closeRef.current?.focus({ preventScroll: true });
    }
    focusOnChangeRef.current = undefined;
  }, [dialogRef, open, wide]);

  const expand = useCallback((): void => {
    triggerRef.current?.focus({ preventScroll: true });
    focusOnChangeRef.current = "close";
    slideFromNow(dialogRef.current);
    onOpenChange(true);
  }, [dialogRef, onOpenChange]);
  const collapse = useCallback((): void => {
    focusOnChangeRef.current = "trigger";
    slideFromNow(dialogRef.current);
    onOpenChange(false);
  }, [dialogRef, onOpenChange]);
  const cancel = useCallback(
    (event: SyntheticEvent<HTMLDialogElement>): void => {
      if (event.target === event.currentTarget) {
        event.preventDefault();
        if (event.currentTarget.querySelector("[data-dialog-shade]") === null) {
          collapse();
        }
      }
    },
    [collapse],
  );
  const closeFromHeading = useCallback(
    (event: MouseEvent<HTMLLabelElement>): void => {
      // Native label activation can focus the close button during its slide
      // out, after the panel has returned focus to the opening toggle.
      event.preventDefault();
      collapse();
    },
    [collapse],
  );

  // Links and Quick Add can close the dialog before their next action.
  const syncClosed = useCallback(
    (event: SyntheticEvent<HTMLDialogElement>): void => {
      if (
        activeRef.current &&
        open &&
        event.target === event.currentTarget &&
        !event.currentTarget.open
      ) {
        onOpenChange(false);
      }
    },
    [onOpenChange, open],
  );

  let icon: IconName = tabIcon ?? "sidebar";
  if (side === "left") {
    icon = "site-panel";
  }

  const trigger = (
    <Button
      ref={triggerRef}
      aria-controls={panelId}
      aria-expanded={open}
      aria-label={openLabel}
      className={`${PANEL_TAB} data-[opened=true]:invisible ${triggerClassName}`}
      data-opened={open}
      data-side={side}
      onClick={expand}
      variant="plain"
    >
      <Icon name={icon} size="panel" />
    </Button>
  );
  let control = trigger;
  if (triggerHost) {
    control = createPortal(trigger, triggerHost);
  }

  let Body: "div" | "aside" = "div";
  if (label !== undefined) {
    Body = "aside";
  }
  return (
    <>
      {control}
      <dialog
        aria-label={label ?? openLabel}
        className={mergeClasses(
          "bg-(image:--panel-decoration) motion-safe:data-slides:panel-sliding motion-safe:data-slides:not-open:panel-closing fixed start-0 end-auto top-0 m-0 h-dvh max-h-none w-side-panel max-w-none overflow-visible border-line border-e bg-side-panel-surface p-0 text-foreground shadow-raised backdrop:bg-transparent data-[side=right]:start-auto data-[side=right]:end-0 data-[side=right]:border-s data-[side=right]:border-e-0 motion-safe:data-slides:not-open:data-[side=left]:translate-x-panel-left motion-safe:data-slides:not-open:data-[side=right]:translate-x-panel-right motion-safe:data-slides:not-open:invisible motion-safe:data-slides:not-open:block [:root:has(&:modal)]:overflow-hidden",
          className,
        )}
        data-side-panel=""
        closedby={closedBy}
        data-side={side}
        data-settling={settling}
        id={panelId}
        onCancel={cancel}
        onClose={syncClosed}
        onKeyDown={containDrawerFocus}
        ref={dialogRef}
      >
        {/* The handle: the open panel's tab, out past its inner edge. It
            stands where the trigger stood as the panel slides, so the user
            pulls the drawer out by it and pushes it back. */}
        <Button
          aria-controls={panelId}
          aria-expanded={open}
          aria-label={closeLabel}
          className={`${PANEL_TAB} start-full shadow-none hover-capable:panel-heading-hover:text-primary data-[side=right]:start-auto data-[side=right]:end-full`}
          data-side={side}
          id={closeId}
          onClick={collapse}
          ref={closeRef}
          variant="plain"
        >
          <Icon name={icon} size="panel" />
        </Button>
        <Body
          className="flex h-full flex-col gap-1 overflow-y-auto overscroll-contain px-header-gutter pb-3"
          aria-label={label}
          data-side-panel-body=""
        >
          <div
            className="sticky top-0 z-(--z-sticky-control) -mx-(--header-gutter) flex min-h-panel-tab-height items-center gap-4 border-line border-b bg-side-panel-surface px-header-gutter"
            data-side-panel-heading=""
          >
            <label
              aria-hidden="true"
              className="absolute inset-0 -bottom-(--line-width) -z-1 cursor-pointer"
              data-side-panel-heading-target=""
              htmlFor={closeId}
              onClick={closeFromHeading}
            >
              <span className="sr-only">{closeLabel}</span>
            </label>
          </div>
          {children}
        </Body>
        {open && !wide && (
          <NotificationTarget className="absolute inset-x-2 bottom-notification-bottom" />
        )}
      </dialog>
    </>
  );
}

export { SidePanel };
