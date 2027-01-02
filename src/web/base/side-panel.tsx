"use client";

import {
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/web/base/button.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { NotificationTarget } from "@/web/base/notification-target.tsx";
import { slideFromNow } from "@/web/base/panel-slide.ts";
import { useSettling } from "@/web/base/use-hydrated.ts";

type IconName = Parameters<typeof Icon>[0]["name"];

const DIALOG_IN_FRONT = "[data-surface=dialog][data-open]";
const PANEL_CONTROLS = "button, a[href], input, select, textarea, [tabindex]";

function containDrawerFocus(event: KeyboardEvent<HTMLDialogElement>): void {
  if (event.defaultPrevented || event.key !== "Tab" || !event.currentTarget.matches(":modal")) {
    return;
  }
  const surface = event.currentTarget.querySelector("[data-surface=dialog][data-open]");
  const scope = surface ?? event.currentTarget;
  const controls = [...scope.querySelectorAll<HTMLElement>(PANEL_CONTROLS)].filter(
    (control) =>
      control.tabIndex >= 0 &&
      !control.hasAttribute("data-base-ui-focus-guard") &&
      !control.matches(":disabled") &&
      control.getClientRects().length > 0 &&
      getComputedStyle(control).visibility === "visible",
  );
  if (surface !== null && controls.length > 0) {
    const active = document.activeElement;
    const index = active instanceof HTMLElement ? controls.indexOf(active) : -1;
    const offset = event.shiftKey ? -1 : 1;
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

function SidePanel({
  children,
  className,
  trigger: { className: triggerClassName, host: triggerHost, icon: tabIcon },
  side,
  labels: { panel: label, expand: openLabel, collapse: closeLabel },
  open,
  wide,
  onOpenChange,
}: {
  readonly children: ReactNode;
  readonly className: string;
  readonly trigger: {
    readonly className?: string;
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
  const closedBy: "any" | "closerequest" = wide ? "closerequest" : "any";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const focusOnChangeRef = useRef<"trigger" | "close" | undefined>(undefined);
  const activeRef = useRef<boolean>(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    activeRef.current = true;
    return (): void => {
      activeRef.current = false;
      dialog?.close();
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (!open) {
      const trigger = triggerRef.current;
      const focusInside = dialog.contains(document.activeElement);
      if (dialog.open) {
        const triggerAway = trigger !== null && trigger.getBoundingClientRect().bottom <= 0;
        closeRef.current?.toggleAttribute("data-trigger-away", triggerAway);
        dialog.close();
      }
      if (focusInside || focusOnChangeRef.current === "trigger") {
        trigger?.focus({ preventScroll: true });
      }
      focusOnChangeRef.current = undefined;
      return;
    }

    const modal = dialog.matches(":modal");
    if (wide && modal) {
      dialog.close();
    }
    if (wide) {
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
  }, [open, wide]);

  // The browser does this for the modal drawer of a narrow screen.
  const closeFromBeside = useEffectEvent(({ target }: PointerEvent | FocusEvent): void => {
    const dialog = dialogRef.current;
    if (
      dialog === null ||
      !(target instanceof Node) ||
      dialog.contains(target) ||
      document.querySelector(DIALOG_IN_FRONT) !== null
    ) {
      return;
    }
    slideFromNow(dialog);
    onOpenChange(false);
  });
  useEffect((): (() => void) | undefined => {
    if (!(open && wide)) {
      return undefined;
    }
    function leave(event: PointerEvent | FocusEvent): void {
      closeFromBeside(event);
    }
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal } as const;
    document.addEventListener("pointerdown", leave, options);
    document.addEventListener("focusin", leave, options);
    return (): void => {
      listening.abort();
    };
  }, [open, wide]);

  function expand(): void {
    triggerRef.current?.focus({ preventScroll: true });
    focusOnChangeRef.current = "close";
    slideFromNow(dialogRef.current);
    onOpenChange(true);
  }
  function collapse(): void {
    focusOnChangeRef.current = "trigger";
    slideFromNow(dialogRef.current);
    onOpenChange(false);
  }
  function cancel(event: SyntheticEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) {
      event.preventDefault();
      if (event.currentTarget.querySelector("[data-dialog-shade]") === null) {
        collapse();
      }
    }
  }

  function syncClosed(event: SyntheticEvent<HTMLDialogElement>): void {
    if (
      activeRef.current &&
      open &&
      event.target === event.currentTarget &&
      !event.currentTarget.open
    ) {
      onOpenChange(false);
    }
  }

  const icon: IconName = side === "left" ? "menu" : (tabIcon ?? "sidebar");

  const trigger = (
    <Button
      ref={triggerRef}
      aria-controls={panelId}
      aria-expanded={open}
      aria-label={openLabel}
      className={mergeClasses(
        "absolute start-0 top-0 data-[side=right]:start-auto data-[side=right]:end-0 data-[opened=true]:invisible",
        triggerClassName,
      )}
      data-opened={open}
      data-side={side}
      onClick={expand}
      variant="panel-tab"
    >
      <Icon name={icon} size="panel" />
    </Button>
  );
  const control = triggerHost ? createPortal(trigger, triggerHost) : trigger;

  const Tag: "div" | "aside" = label === undefined ? "div" : "aside";
  return (
    <>
      {control}
      <dialog
        aria-label={label ?? openLabel}
        className={mergeClasses(
          "bg-(image:--panel-decoration) motion-safe:data-slides:panel-sliding motion-safe:data-slides:not-open:panel-closing fixed start-0 end-auto top-0 z-(--z-header) m-0 h-dvh max-h-none w-side-panel max-w-none overflow-visible border-line border-e bg-side-panel-surface p-0 text-foreground shadow-raised backdrop:bg-transparent data-[side=right]:start-auto data-[side=right]:end-0 data-[side=right]:border-s data-[side=right]:border-e-0 motion-safe:data-slides:not-open:data-[side=left]:translate-x-panel-left motion-safe:data-slides:not-open:data-[side=right]:translate-x-panel-right motion-safe:data-slides:not-open:invisible motion-safe:data-slides:not-open:block [:root:has(&:modal)]:overflow-hidden",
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
        {/* A closing panel slides this button onto the one in the header. When
            that one has scrolled away, this one goes at once instead. */}
        <Button
          aria-controls={panelId}
          aria-expanded={open}
          aria-label={closeLabel}
          className="[dialog:not([open])>&]:data-trigger-away:invisible absolute inset-s-full top-0 data-[side=right]:inset-s-auto data-[side=right]:inset-e-full"
          data-side={side}
          onClick={collapse}
          ref={closeRef}
          variant="panel-tab"
        >
          <Icon name={icon} size="panel" />
        </Button>
        <Tag
          className="flex h-full flex-col gap-1 overflow-y-auto overscroll-contain px-header-gutter pb-3"
          aria-label={label}
          data-side-panel-body=""
        >
          <div
            className="sticky top-0 z-(--z-sticky-control) -mx-header-gutter flex min-h-panel-tab-height items-center gap-4 border-b border-line bg-side-panel-surface px-header-gutter"
            data-side-panel-heading=""
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 -bottom-(--line-width) -z-1 cursor-pointer"
              data-side-panel-heading-target=""
              onClick={collapse}
            />
          </div>
          {children}
        </Tag>
        {open && !wide && (
          <NotificationTarget className="pointer-events-none absolute inset-x-2 bottom-notification-bottom z-(--z-dock)" />
        )}
      </dialog>
    </>
  );
}

export { SidePanel };
