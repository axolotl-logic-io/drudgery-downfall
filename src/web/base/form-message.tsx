import type { ComponentProps, JSX, ReactNode, Ref } from "react";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";

const NOTICE_SURFACE =
  "min-w-0 wrap-anywhere text-sm empty:absolute empty:border-0 empty:p-0 [&_a]:inline-flex [&_a]:min-h-target [&_a]:max-w-full [&_a]:items-center [&_a]:underline [&_a]:underline-offset-4";
const ALERT_TEXT = "font-medium text-danger text-sm";

function Alert({
  id,
  variant = "boxed",
  className = "",
  children,
}: {
  readonly id?: string;
  readonly variant?: "boxed" | "inline";
  readonly className?: string;
  readonly children: ReactNode;
}): JSX.Element {
  const look =
    variant === "inline"
      ? ALERT_TEXT
      : `${NOTICE_SURFACE} ${ALERT_TEXT} rounded-box border border-danger bg-surface px-4 py-3`;
  return (
    <p className={mergeClasses(look, "flex items-start gap-2", className)} id={id} role="alert">
      <Icon name="alert" />
      <span>{children}</span>
    </p>
  );
}

function Notice({
  children,
  leading,
}: {
  readonly children?: ReactNode;
  readonly leading?: ReactNode;
}): JSX.Element {
  let content = children;
  let look = "rounded-box border-s-3 border-primary bg-surface px-4 py-1.5 text-foreground";
  if (leading !== undefined) {
    look += " flex items-center gap-3";
    content = (
      <>
        {leading}
        <span className="min-w-0">{children}</span>
      </>
    );
  }
  return <p className={mergeClasses(NOTICE_SURFACE, look)}>{content}</p>;
}

function EmptyText({ className = "", ...props }: ComponentProps<"p">): JSX.Element {
  return <p {...props} className={mergeClasses("text-muted italic", className)} />;
}

const STATUS_SURFACE = "rounded-control border border-line bg-surface text-foreground";
const STATUS_EMBLEM = "size-6 bg-status-emblem";
const BOXED_STATUS_LAYOUT = `${STATUS_SURFACE} gap-x-2.5 px-3 text-sm`;
const BOXED_STATUS = {
  emblem: `grid ${STATUS_EMBLEM}`,
  message: "grow basis-32",
  actions: "",
};

const STATUS_LAYOUTS = {
  boxed: {
    ...BOXED_STATUS,
    box: `${BOXED_STATUS_LAYOUT} py-2`,
  },
  notification: {
    ...BOXED_STATUS,
    box: `${BOXED_STATUS_LAYOUT} py-1 shadow-raised data-[error=true]:border-danger`,
    message:
      "grow basis-32 [&_a]:pointer-events-auto [&_a]:inline-flex [&_a]:min-h-target [&_a]:items-center",
    actions: "pointer-events-auto",
  },
  banner: {
    box: `${STATUS_SURFACE} motion-safe:animate-experience-arrival flex-nowrap gap-x-1 px-2 py-2 text-xs shadow-raised sm:gap-x-2 sm:px-3 sm:text-sm`,
    emblem: `${STATUS_EMBLEM} hidden sm:grid`,
    message: "flex grow basis-32 flex-wrap items-center gap-1 sm:gap-x-2",
    actions: "",
  },
} as const;

function hasContent(node: ReactNode): boolean {
  if (Array.isArray(node)) {
    return node.some(hasContent);
  }
  return node !== undefined && node !== null && typeof node !== "boolean" && node !== "";
}

function FormStatus({
  children,
  actions,
  icon = "check",
  announce = true,
  variant = "boxed",
  error = false,
  ref,
  tabIndex,
}: {
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly icon?: ComponentProps<typeof Icon>["name"];
  readonly announce?: boolean;
  readonly variant?: keyof typeof STATUS_LAYOUTS;
  readonly error?: boolean;
  readonly ref?: Ref<HTMLDivElement>;
  readonly tabIndex?: number;
}): JSX.Element {
  let role: "alert" | "status" | undefined;
  let emblem = icon;
  if (error === true) {
    role = "alert";
    emblem = "alert";
  } else if (announce === true && (variant !== "notification" || children !== undefined)) {
    role = "status";
  }
  const live: "polite" | undefined =
    variant === "notification" && role !== "alert" ? "polite" : undefined;
  const appearance = STATUS_LAYOUTS[variant];
  const iconSize: ComponentProps<typeof Icon>["size"] = variant === "banner" ? "banner" : "text";
  const hasActions = hasContent(actions);
  const isEmpty = !(hasContent(children) || hasActions);
  return (
    <div
      className={mergeClasses(
        "flex min-w-0 items-center gap-y-1 data-[empty=true]:sr-only",
        appearance.box,
        hasActions && variant !== "banner" && "flex-wrap",
      )}
      data-empty={isEmpty}
      data-error={error}
    >
      <span
        className={mergeClasses(
          "shrink-0 place-items-center rounded-full text-primary",
          appearance.emblem,
          isEmpty && "invisible",
        )}
        aria-hidden={true}
      >
        <Icon name={emblem} size={iconSize} />
      </span>
      <div
        className={mergeClasses("min-w-0 wrap-anywhere", appearance.message)}
        aria-live={live}
        role={role}
        ref={ref}
        tabIndex={tabIndex}
      >
        {children}
      </div>
      {actions !== undefined && (
        <div
          className={mergeClasses(
            "ms-auto flex max-w-full min-w-0 flex-wrap items-center gap-2 empty:hidden",
            appearance.actions,
          )}
        >
          {actions}
        </div>
      )}
    </div>
  );
}

/** Tells a screen reader that the site is working. The busy button shows it to everyone else. */
function BusyStatus({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <p className="sr-only" role="status">
      {children}
    </p>
  );
}

export { Alert, BusyStatus, EmptyText, FormStatus, Notice };
