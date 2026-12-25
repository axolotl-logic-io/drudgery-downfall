"use client";

import { Menu } from "@base-ui/react/menu";
import type { Route } from "next";
import Link from "next/link";
import {
  type ComponentProps,
  type JSX,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { CheckSquare } from "@/components/base/check-square.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { POPUP_SURFACE } from "@/components/base/popup-classes.ts";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { modalDrawerOf } from "@/hooks/shared/use-dialog-portal.ts";

function menuRow(tone?: "danger"): string {
  return buttonAppearance({
    variant: "row",
    tone,
    className: "w-auto rounded-[calc(var(--action-radius)-1px)]",
  }).className;
}

// A row's actions: a ⋯ button, named label, that opens a menu of them,
// under heading when given. triggerRef reaches the button, and
// finalFocus may keep focus from returning to it as the menu closes,
// such as when an action opens a dialog. The popup follows the button in the
// page, so it stays in its row's landmark. With portal, it goes at the end of
// the page, beside the open dialog or inside the modal drawer. Use portal where
// a box around the button clips or shifts fixed content, as a dialog does.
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
    (
      isOpen: boolean,
      { trigger: anchor }: Menu.Root.ChangeEventDetails,
    ): void => {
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
            <Button
              variant="icon"
              icon="more"
              ref={triggerRef}
              label={label}
              disabled={disabled}
            />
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

// One choice in an actions menu, with its icon.
function MenuAction({
  children,
  icon,
  tone,
  onSelect,
  disabled = false,
  value,
}: {
  readonly children: ReactNode;
  readonly icon?: Parameters<typeof Icon>[0]["name"];
  readonly tone?: "danger";
  readonly onSelect: () => void;
  readonly disabled?: boolean;
  // A value makes this a radio choice in a menu that has a selection.
  readonly value?: string | undefined;
}): JSX.Element {
  const ink = tone === "danger" ? "text-danger" : "text-primary";
  const drawing = icon !== undefined && <Icon className={ink} name={icon} />;
  if (value !== undefined) {
    return (
      <Menu.RadioItem
        className={menuRow(tone)}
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
    <Menu.Item className={menuRow(tone)} onClick={onSelect} disabled={disabled}>
      {drawing}
      {children}
    </Menu.Item>
  );
}

function MenuCheck({
  checked = false,
  children,
  ...props
}: Omit<
  ComponentProps<typeof Menu.CheckboxItem>,
  "render" | "className" | "checked"
> & {
  readonly checked?: boolean;
}): JSX.Element {
  const mark: ComponentProps<typeof CheckSquare>["mark"] =
    checked === true ? "checked" : "unchecked";
  return (
    <Menu.CheckboxItem {...props} checked={checked} className={menuRow()}>
      <CheckSquare mark={mark} compact={true}>
        <Menu.CheckboxItemIndicator>
          <Icon name="check" />
        </Menu.CheckboxItemIndicator>
      </CheckSquare>
      {children}
    </Menu.CheckboxItem>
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
    <Menu.LinkItem
      render={<Link href={href} />}
      className={menuRow()}
      onClick={onSelect}
    >
      <Icon name={icon} tone="primary" />
      {children}
    </Menu.LinkItem>
  );
}

function MenuSeparator(): JSX.Element {
  return <Menu.Separator className="my-1 border-t border-line-row" />;
}

export { ActionsMenu, MenuAction, MenuCheck, MenuLink, MenuSeparator };
