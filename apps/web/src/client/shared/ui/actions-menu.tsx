"use client";

import type { Route } from "next";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps, JSX, ReactElement, ReactNode, Ref } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import { CheckSquare } from "@/shared/presentation/ui/check-square.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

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
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly portal?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let choices = children;
  if (selection !== undefined) {
    choices = (
      <DropdownMenu.RadioGroup value={selection}>
        {children}
      </DropdownMenu.RadioGroup>
    );
  }
  let popup = (
    <DropdownMenu.Content
      className="z-30 min-w-40 data-[menu=picker]:z-50 data-[menu=picker]:mt-1 data-[menu=picker]:min-w-48"
      align={align}
      data-menu={menu}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {heading !== undefined && <MenuHeading>{heading}</MenuHeading>}
      {choices}
    </DropdownMenu.Content>
  );
  if (portal === true) {
    // The portal escapes the scrolling dialog. Name its landmark so the
    // detached choices retain the context of the button that opened them.
    popup = (
      <DropdownMenu.Portal>
        <section aria-label={label}>{popup}</section>
      </DropdownMenu.Portal>
    );
  }
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild={true}>
        {trigger ?? (
          <Button
            variant="icon"
            icon="more"
            ref={triggerRef}
            label={label}
            disabled={disabled}
          />
        )}
      </DropdownMenu.Trigger>
      {popup}
    </DropdownMenu.Root>
  );
}

// A heading in an actions menu, over the choices after it.
function MenuHeading({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <DropdownMenu.Label data-menu-heading="">{children}</DropdownMenu.Label>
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
  const drawing = icon !== undefined && <Icon name={icon} />;
  if (value !== undefined) {
    return (
      <DropdownMenu.RadioItem
        data-button="row"
        data-button-tone={tone}
        value={value}
        onSelect={onSelect}
        disabled={disabled}
        aria-label={label}
      >
        <span className="inline-flex w-4 shrink-0" aria-hidden={true}>
          <DropdownMenu.ItemIndicator>
            <Icon name="check" />
          </DropdownMenu.ItemIndicator>
        </span>
        {drawing}
        {children}
      </DropdownMenu.RadioItem>
    );
  }
  return (
    <DropdownMenu.Item
      data-button="row"
      data-button-tone={tone}
      onSelect={onSelect}
      disabled={disabled}
      aria-label={label}
    >
      {drawing}
      {children}
    </DropdownMenu.Item>
  );
}

function MenuCheck({
  checked = false,
  children,
  ...props
}: Omit<
  ComponentProps<typeof DropdownMenu.CheckboxItem>,
  "asChild" | "className" | "checked"
> & {
  readonly checked?: boolean;
}): JSX.Element {
  let mark: ComponentProps<typeof CheckSquare>["mark"] = "unchecked";
  if (checked === true) {
    mark = "checked";
  }
  return (
    <DropdownMenu.CheckboxItem {...props} checked={checked} data-button="row">
      <CheckSquare mark={mark} compact={true}>
        <DropdownMenu.ItemIndicator>
          <Icon name="check" />
        </DropdownMenu.ItemIndicator>
      </CheckSquare>
      {children}
    </DropdownMenu.CheckboxItem>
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
    <DropdownMenu.Item asChild={true} data-button="row" onSelect={onSelect}>
      <Link href={href}>
        <Icon name={icon} />
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}

function MenuSeparator(): JSX.Element {
  return <DropdownMenu.Separator className="my-1 border-line/40 border-t" />;
}

export {
  ActionsMenu,
  MenuAction,
  MenuCheck,
  MenuHeading,
  MenuLink,
  MenuSeparator,
};
