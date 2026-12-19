import type { ComponentProps, JSX, ReactNode, Ref } from "react";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const NOTICE_SURFACE =
  "notice min-w-0 wrap-anywhere rounded-box px-4 text-sm empty:absolute empty:border-0 empty:p-0 [&_a]:inline-flex [&_a]:min-h-(--target-size) [&_a]:max-w-full [&_a]:items-center [&_a]:underline [&_a]:underline-offset-4";
const ALERT_TEXT = "font-medium text-danger text-sm";

// What went wrong, such as with a form or one of its fields.
// It is an alert, so a screen reader reads it as soon as it appears. A field
// names it by id in aria-describedby (see field.tsx) and keeps it inline.
// Page errors use the shared notice box, with an icon as well as error text.
// A boxed alert is the default; an inline one is plain text beside its field.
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
  let look = `${NOTICE_SURFACE} ${ALERT_TEXT} border border-danger bg-surface py-3`;
  if (variant === "inline") {
    look = ALERT_TEXT;
  }
  return (
    <p
      className={`${look} flex items-start gap-2 ${className}`}
      id={id}
      role="alert"
    >
      <Icon name="alert" />
      <span>{children}</span>
    </p>
  );
}

// Page state is static.
function Notice({
  children,
  leading,
  variant = "boxed",
}: {
  readonly children?: ReactNode;
  readonly leading?: ReactNode;
  readonly variant?: "boxed" | "plain";
}): JSX.Element {
  let content = children;
  let look = "border-s-3 border-primary bg-notice py-1.5 text-foreground";
  let surface = NOTICE_SURFACE;
  if (variant === "plain") {
    look = "mt-2 text-muted";
    surface = "notice min-w-0 wrap-anywhere text-sm [&_a]:inline-flex [&_a]:min-h-(--target-size) [&_a]:max-w-full [&_a]:items-center [&_a]:underline [&_a]:underline-offset-4";
  }
  if (leading !== undefined) {
    look += " flex items-center gap-3";
    content = (
      <>
        {leading}
        <span className="min-w-0">{children}</span>
      </>
    );
  }
  return (
    <p
      className={`${surface} ${look}`}
    >
      {content}
    </p>
  );
}

const STATUS_SURFACE =
  "rounded-control border border-line bg-status-surface text-foreground";
const STATUS_EMBLEM = "size-6 bg-status-emblem";
const BOXED_STATUS_LAYOUT = `${STATUS_SURFACE} flex-nowrap gap-x-2.5 has-[>.status-actions:not(:empty)]:flex-wrap px-3 text-sm`;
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
      "grow basis-32 [&_a]:pointer-events-auto [&_a]:inline-flex [&_a]:min-h-(--target-size) [&_a]:items-center",
    actions: "pointer-events-auto",
  },
  banner: {
    box: `${STATUS_SURFACE} motion-safe:animate-experience-arrival flex-nowrap gap-x-1 px-2 py-2 text-xs shadow-raised sm:gap-x-2 sm:px-3 sm:text-sm`,
    emblem: `${STATUS_EMBLEM} hidden sm:grid`,
    message: "flex grow basis-32 flex-wrap items-center gap-1 sm:gap-x-2",
    actions: "",
  },
} as const;

// Whether a node draws anything. React draws nothing for null, undefined, a
// boolean or an empty string, and an array draws what its items draw.
function hasContent(node: ReactNode): boolean {
  if (Array.isArray(node)) {
    return node.some(hasContent);
  }
  return (
    node !== undefined &&
    node !== null &&
    typeof node !== "boolean" &&
    node !== ""
  );
}

// The live region stays mounted while empty, so a message added later is
// announced. Actions sit beside the message so a change to a button does not
// get read as part of the status. While empty, the status is visually hidden.
function FormStatus({
  children,
  actions,
  icon = "check",
  announce = true,
  layout = "boxed",
  error = false,
  ref,
  tabIndex,
}: {
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly icon?: ComponentProps<typeof Icon>["name"];
  readonly announce?: boolean;
  readonly layout?: keyof typeof STATUS_LAYOUTS;
  readonly error?: boolean;
  readonly ref?: Ref<HTMLDivElement>;
  readonly tabIndex?: number;
}): JSX.Element {
  let role: "alert" | "status" | undefined;
  let emblem = icon;
  if (error === true) {
    role = "alert";
    emblem = "alert";
  } else if (
    announce === true &&
    (layout !== "notification" || children !== undefined)
  ) {
    role = "status";
  }
  let live: "polite" | undefined;
  if (layout === "notification" && role !== "alert") {
    live = "polite";
  }
  const appearance = STATUS_LAYOUTS[layout];
  let iconSize: ComponentProps<typeof Icon>["size"] = "text";
  if (layout === "banner") {
    iconSize = "banner";
  }
  const empty = !(hasContent(children) || hasContent(actions));
  return (
    <div
      className={`flex min-w-0 items-center gap-y-1 data-[empty=true]:sr-only data-[empty=true]:[&>.status-emblem]:invisible ${appearance.box}`}
      data-empty={empty}
      data-error={error}
    >
      <span
        className={`status-emblem shrink-0 place-items-center rounded-full text-primary ${appearance.emblem}`}
        aria-hidden={true}
      >
        <Icon name={emblem} size={iconSize} />
      </span>
      <div
        className={`status-message wrap-anywhere min-w-0 ${appearance.message}`}
        aria-live={live}
        role={role}
        ref={ref}
        tabIndex={tabIndex}
      >
        {children}
      </div>
      {actions !== undefined && (
        <div
          className={`status-actions ms-auto flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden ${appearance.actions}`}
        >
          {actions}
        </div>
      )}
    </div>
  );
}

export { Alert, FormStatus, Notice };
