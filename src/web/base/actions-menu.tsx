"use client";

import { Menu } from "@base-ui/react/menu";
import type { Route } from "next";
import Link from "next/link";
import {
  type JSX,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useRef,
  useState,
} from "react";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { POPUP_SURFACE } from "@/web/base/popup-classes.ts";
import { SectionLabel } from "@/web/base/section-label.tsx";
import { modalDrawerOf } from "@/web/base/use-dialog-portal.ts";

function menuRow(tone?: "danger", className?: string): string {
  return buttonAppearance({
    variant: "row",
    tone,
    className: mergeClasses("w-auto rounded-[calc(var(--action-radius)-1px)]", className),
  }).className;
}

function ActionsMenu({
  label,
  heading,
  disabled = false,
  triggerRef,
  trigger,
  variant = "actions",
  align = "end",
  selection,
  finalFocus,
  portal = false,
  children,
}: {
  readonly label: string;
  readonly heading?: string | undefined;
  readonly disabled?: boolean;
  readonly triggerRef?: Ref<HTMLButtonElement>;
  readonly trigger?: ReactElement | undefined;
  readonly variant?: "actions" | "picker";
  readonly align?: "start" | "end";
  readonly selection?: string;
  readonly finalFocus?: Menu.Popup.Props["finalFocus"];
  readonly portal?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let choices = children;
  if (selection !== undefined) {
    choices = <Menu.RadioGroup value={selection}>{children}</Menu.RadioGroup>;
  }
  if (heading !== undefined) {
    choices = (
      <Menu.Group>
        <Menu.GroupLabel className="px-3 pt-2 pb-1">
          <SectionLabel>{heading}</SectionLabel>
        </Menu.GroupLabel>
        {choices}
      </Menu.Group>
    );
  }
  let position = "z-(--z-notification) min-w-40";
  let hostLayer = "fixed z-(--z-notification)";
  if (variant === "picker") {
    position = "z-(--z-popover) min-w-48 max-w-[calc(100dvi-2rem)]";
    hostLayer = "fixed z-(--z-popover)";
  }
  const menuHostRef = useRef<HTMLSpanElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  const popup = (
    <Menu.Positioner align={align} className={position} positionMethod="fixed">
      <Menu.Popup className={POPUP_SURFACE} finalFocus={finalFocus}>
        {choices}
      </Menu.Popup>
    </Menu.Positioner>
  );
  const host = useCallback(
    (isOpen: boolean, { trigger: anchor }: Menu.Root.ChangeEventDetails): void => {
      if (portal === true && isOpen) {
        const dialog = anchor?.closest<HTMLElement>("[role=dialog]");
        const dialogPortal: HTMLElement | null | undefined =
          dialog?.getAttribute("data-surface") === "dialog"
            ? dialog.closest<HTMLElement>("[data-base-ui-portal]")
            : undefined;
        setContainer(dialogPortal ?? modalDrawerOf(anchor));
      }
    },
    [portal],
  );
  let landmark: ReactElement | undefined;
  let portalHost: Menu.Portal.Props["container"] = menuHostRef;
  if (portal === true) {
    portalHost = container;
    landmark = <section aria-label={label} />;
  }
  return (
    <Menu.Root modal={false} onOpenChange={host}>
      <Menu.Trigger
        render={
          trigger ?? (
            <Button variant="icon" icon="more" ref={triggerRef} label={label} disabled={disabled} />
          )
        }
      />
      {portal === false && <span className={hostLayer} ref={menuHostRef} />}
      <Menu.Portal container={portalHost} render={landmark}>
        {popup}
      </Menu.Portal>
    </Menu.Root>
  );
}

function MenuAction({
  children,
  icon,
  tone,
  onSelect,
  disabled = false,
  value,
  className,
}: {
  readonly children: ReactNode;
  readonly icon?: Parameters<typeof Icon>[0]["name"];
  readonly tone?: "danger";
  readonly onSelect: () => void;
  readonly disabled?: boolean;
  readonly value?: string | undefined;
  readonly className?: string;
}): JSX.Element {
  const ink = tone === "danger" ? "text-danger" : "text-primary";
  const drawing = icon !== undefined && <Icon className={ink} name={icon} />;
  if (value !== undefined) {
    return (
      <Menu.RadioItem
        className={menuRow(tone, className)}
        value={value}
        closeOnClick={true}
        onClick={onSelect}
        disabled={disabled}
      >
        <span className="inline-flex w-4 shrink-0" aria-hidden={true}>
          <Menu.RadioItemIndicator>
            <Icon name="check" />
          </Menu.RadioItemIndicator>
        </span>
        {drawing}
        {children}
      </Menu.RadioItem>
    );
  }
  return (
    <Menu.Item className={menuRow(tone, className)} onClick={onSelect} disabled={disabled}>
      {drawing}
      {children}
    </Menu.Item>
  );
}

function MenuLink({
  children,
  icon,
  href,
  onSelect,
}: {
  readonly children: ReactNode;
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly href: Route;
  readonly onSelect?: (() => void) | undefined;
}): JSX.Element {
  return (
    <Menu.LinkItem render={<Link href={href} />} className={menuRow()} onClick={onSelect}>
      <Icon name={icon} tone="primary" />
      {children}
    </Menu.LinkItem>
  );
}

function MenuSeparator(): JSX.Element {
  return <Menu.Separator className="my-1 border-t border-line-row" />;
}

export { ActionsMenu, MenuAction, MenuLink, MenuSeparator };
