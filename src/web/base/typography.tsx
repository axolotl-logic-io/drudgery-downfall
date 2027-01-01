import Link from "next/link";
import type { ComponentProps, ElementType, JSX } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";

const HEADING_STYLES = {
  site: "font-display font-(--display-weight) text-site-title tracking-(--display-tracking) sm:text-site-title-wide",
  page: "min-w-0 wrap-anywhere font-heading font-semibold text-page-heading-phone tracking-tight sm:text-page-heading",
  section: "font-heading font-semibold text-section-heading",
  header: "font-heading font-semibold text-header-title",
  subsection: "wrap-anywhere font-heading font-semibold text-lg",
  part: "wrap-anywhere font-heading font-semibold text-base leading-snug",
  group: "wrap-anywhere font-heading font-semibold text-sm",
};

const TEXT_LINK_STYLE =
  "rounded-control underline decoration-(length:--line-width) decoration-line underline-offset-4 hover:text-primary hover:decoration-primary";

function Heading({
  as: Tag = "h2",
  size = "section",
  className = "",
  ...props
}: ComponentProps<"h2"> & {
  readonly as?: "h1" | "h2" | "h3" | "h4";
  readonly size?: keyof typeof HEADING_STYLES;
}): JSX.Element {
  return <Tag {...props} className={mergeClasses(HEADING_STYLES[size], className)} />;
}

type TextLinkProps = { readonly quiet?: boolean } & (
  | (Omit<ComponentProps<typeof Link>, "as"> & { readonly as?: never })
  | (ComponentProps<"a"> & { readonly as: "a" })
);

function TextLink(props: TextLinkProps): JSX.Element;
function TextLink({
  as: Tag = Link,
  quiet = false,
  className = "",
  ...props
}: {
  readonly as?: ElementType;
  readonly quiet?: boolean;
  readonly className?: string | undefined;
}): JSX.Element {
  return (
    <Tag
      {...props}
      className={mergeClasses(
        TEXT_LINK_STYLE,
        quiet && "no-underline hover:underline focus-visible:underline",
        className,
      )}
    />
  );
}

/** Something to type, such as a command, inside a sentence. */
function Code({ className = "", ...props }: ComponentProps<"code">): JSX.Element {
  return (
    <code
      {...props}
      className={mergeClasses(
        "rounded-control border border-line bg-surface box-decoration-clone px-1 font-mono text-sm",
        className,
      )}
    />
  );
}

export { Code, Heading, TextLink };
