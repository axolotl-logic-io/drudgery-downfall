import Link from "next/link";
import type { ComponentProps, ElementType, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const HEADING_STYLES = {
  site: "font-display font-(--display-weight) text-site-title tracking-(--display-tracking) sm:text-site-title-wide",
  page: "min-w-0 wrap-anywhere font-heading font-semibold text-page-heading-phone tracking-tight sm:text-page-heading",
  section: "font-heading font-semibold text-section-heading",
  header: "font-heading font-semibold text-header-title",
  // A group of rows with a count beside its name, such as a passage's done
  // tasks.
  subsection: "wrap-anywhere font-heading font-semibold text-lg",
  // A part of a section, such as one of its cards.
  part: "wrap-anywhere font-heading font-semibold text-base leading-snug",
  // A group of rows in dense content.
  group: "wrap-anywhere font-heading font-semibold text-sm",
};

const TEXT_LINK_STYLE =
  "rounded-control underline decoration-(length:--line-width) decoration-line underline-offset-4 hover:text-primary hover:decoration-primary";

// Choose heading level for the document outline and size for its context.
function Heading({
  as: Tag = "h2",
  size = "section",
  className = "",
  ...props
}: ComponentProps<"h2"> & {
  readonly as?: "h1" | "h2" | "h3" | "h4";
  readonly size?: keyof typeof HEADING_STYLES;
}): JSX.Element {
  return (
    <Tag
      {...props}
      className={mergeClasses(HEADING_STYLES[size], className)}
      data-heading={size}
    />
  );
}

type TextLinkProps =
  | (Omit<ComponentProps<typeof Link>, "as"> & { readonly as?: never })
  | (ComponentProps<"a"> & { readonly as: "a" });

function TextLink(props: TextLinkProps): JSX.Element;
function TextLink({
  as: Tag = Link,
  className = "",
  ...props
}: {
  readonly as?: ElementType;
  readonly className?: string | undefined;
}): JSX.Element {
  return (
    <Tag
      {...props}
      className={mergeClasses(TEXT_LINK_STYLE, className)}
      data-text-link=""
    />
  );
}

export { Heading, TextLink };
