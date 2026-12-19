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
import { Button } from "@/client/shared/ui/button.tsx";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { CheckSquare } from "@/shared/presentation/ui/check-square.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function menuRow(tone?: "danger"): string {
  return buttonAppearance({
    variant: "row",
    tone,
    className: "w-auto rounded-[calc(var(--action-radius)-1px)]",
  }).className;
}

// A row's actions: a ⋯ button, named label, that opens a menu of them,
// under heading when given. triggerRef reaches the button, and
// onCloseAutoFocus may keep focus from returning to it as the menu closes,
// such as when an action opens a dialog.
function ActionsMenu({
  label,
  heading,
  disabled = false,
  triggerRef,
  trigger,
  menu = "actions",
  align = "end",
  selection,
  onCloseAutoFocus,
  portal = false,
  children,
}: {
  readonly label: string;
  readonly heading?: string | undefined;
  readonly disabled?: boolean;
  readonly triggerRef?: Ref<HTMLButtonElement>;
  readonly trigger?: ReactElement | undefined;
  readonly menu?: "actions" | "picker";
  readonly align?: "start" | "end";
  readonly selection?: string;
  readonly onCloseAutoFocus?: Menu.Popup.Props["finalFocus"];
  readonly portal?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let choices = children;
  if (selection !== undefined) {
    choices = <Menu.RadioGroup value={selection}>{children}</Menu.RadioGroup>;
  }
  let position = "z-(--z-notification) min-w-40";
  let hostLayer = "fixed z-(--z-notification)";
  if (menu === "picker") {
    position = "z-(--z-popover) min-w-48 max-w-[calc(100dvi-2rem)]";
    hostLayer = "fixed z-(--z-popover)";
  }
  const menuHostRef = useRef<HTMLSpanElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  const popup = (
    <Menu.Positioner align={align} className={position} positionMethod="fixed">
      <Menu.Popup
        className="rounded-action border border-line bg-action-paper p-1 shadow-raised"
        finalFocus={onCloseAutoFocus}
      >
        {heading !== undefined && <MenuHeading>{heading}</MenuHeading>}
        {choices}
      </Menu.Popup>
    </Menu.Positioner>
  );
  const host = useCallback(
    (
      open: boolean,
      { trigger: anchor }: Menu.Root.ChangeEventDetails,
    ): void => {
      if (open) {
        const dialog = anchor?.closest<HTMLElement>("[role=dialog]");
        let dialogPortal: HTMLElement | null | undefined;
        if (dialog?.getAttribute("data-surface") === "dialog") {
          dialogPortal = dialog.closest<HTMLElement>("[data-base-ui-portal]");
        }
        setContainer(
          dialogPortal ??
            anchor?.closest<HTMLElement>("dialog:modal") ??
            undefined,
        );
      }
    },
    [],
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

// A heading in an actions menu, over the choices after it.
function MenuHeading({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="px-3 pt-2 pb-1 font-heading font-semibold text-rubric text-xs uppercase tracking-widest">
      {children}
    </div>
  );
}

// One choice in an actions menu, with its icon.
function MenuAction({
  children,
  icon,
  tone,
  onSelect,
  disabled = false,
  label,
  value,
}: {
  readonly children: ReactNode;
  readonly icon?: Parameters<typeof Icon>[0]["name"];
  readonly tone?: "danger";
  readonly onSelect: () => void;
  readonly disabled?: boolean;
  readonly label?: string;
  // A value makes this a radio choice inside a MenuRadioGroup.
  readonly value?: string | undefined;
}): JSX.Element {
  let ink = "text-primary";
  if (tone === "danger") {
    ink = "text-danger";
  }
  const drawing = icon !== undefined && <Icon className={ink} name={icon} />;
  if (value !== undefined) {
    return (
      <Menu.RadioItem
        className={menuRow(tone)}
        value={value}
        closeOnClick={true}
        onClick={onSelect}
        disabled={disabled}
        aria-label={label}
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
    <Menu.Item
      className={menuRow(tone)}
      onClick={onSelect}
      disabled={disabled}
      aria-label={label}
    >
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
  let mark: ComponentProps<typeof CheckSquare>["mark"] = "unchecked";
  if (checked === true) {
    mark = "checked";
  }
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
      <Icon className="text-primary" name={icon} />
      {children}
    </Menu.LinkItem>
  );
}

function MenuSeparator(): JSX.Element {
  return <Menu.Separator className="my-1 border-line/40 border-t" />;
}

export {
  ActionsMenu,
  MenuAction,
  MenuCheck,
  MenuHeading,
  MenuLink,
  MenuSeparator,
};
