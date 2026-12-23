import type { ComponentProps, JSX, ReactNode } from "react";
import { Stack } from "@/components/base/stack.tsx";

function NoteList(props: Omit<ComponentProps<"ol">, "className">): JSX.Element {
  return <Stack {...props} as="ol" gap={2} />;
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
}: {
  readonly text: string;
  readonly metadata: ReactNode;
}): JSX.Element {
  return (
    <>
      <p className="m-0 font-heading text-sm leading-snug wrap-anywhere whitespace-pre-line italic">
        {text}
      </p>
      <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs wrap-anywhere text-muted [&>*+*]:before:me-1.5 [&>*+*]:before:inline-block [&>*+*]:before:no-underline [&>*+*]:before:content-(--content-note-separator)">
        {metadata}
      </p>
    </>
  );
}

export { NoteBody, NoteEntry, NoteList };
