import type { ComponentProps, JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { Stack } from "@/components/ui/stack.tsx";

const NOTE_LIST_GAP = { margin: 2, item: 4 } as const;

function NoteList({
  variant = "margin",
  ...props
}: Omit<ComponentProps<"ol">, "className"> & {
  readonly variant?: keyof typeof NOTE_LIST_GAP;
}): JSX.Element {
  return <Stack {...props} as="ol" gap={NOTE_LIST_GAP[variant]} />;
}

function NoteEntry({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <li className="relative border-s border-header-gold ps-2.5">{children}</li>
  );
}

function NoteBody({
  text,
  metadata,
  item = false,
}: {
  readonly text: string;
  readonly metadata: ReactNode;
  readonly item?: boolean;
}): JSX.Element {
  let reading = "text-sm leading-snug";
  if (item === true) {
    reading = "text-base leading-relaxed";
  }
  return (
    <>
      <p
        className={mergeClasses(
          "m-0 font-heading wrap-anywhere whitespace-pre-line italic",
          reading,
        )}
      >
        {text}
      </p>
      <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs wrap-anywhere text-muted [&>*+*]:before:me-1.5 [&>*+*]:before:inline-block [&>*+*]:before:no-underline [&>*+*]:before:content-(--content-note-separator)">
        {metadata}
      </p>
    </>
  );
}

export { NoteBody, NoteEntry, NoteList };
