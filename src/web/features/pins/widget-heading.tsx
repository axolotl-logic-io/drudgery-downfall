"use client";

import { type ComponentProps, createContext, type JSX, type ReactNode, use } from "react";

const DialogContext = createContext<boolean>(false);
DialogContext.displayName = "WidgetDialog";

/** Around a widget's body in a dialog, whose title is one level above the widget's on a page. */
function WidgetInDialog({ children }: { readonly children: ReactNode }): JSX.Element {
  return <DialogContext value={true}>{children}</DialogContext>;
}

/** A heading in a widget's body, one level below the title of its card or its dialog. */
function WidgetHeading(props: ComponentProps<"h4">): JSX.Element {
  const Tag = use(DialogContext) ? "h3" : "h4";
  return <Tag {...props} />;
}

export { WidgetHeading, WidgetInDialog };
