"use client";

import { type JSX, type ReactNode, useState } from "react";
import { ParagraphEditor } from "@/components/features/essays/paragraph-editor.tsx";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  ParagraphEditorView,
  ParagraphTarget,
} from "@/domain/features/essays/paragraph.ts";

// The page at a paragraph's address. A refresh may no longer find the
// paragraph, or the place of a new one, because someone else removed it. The
// editor then stays as it last showed, with any unsaved text. An address that
// never had a paragraph shows the children, which are the essay's outline.
function ParagraphPage({
  address,
  title,
  target,
  view,
  children,
}: {
  readonly address: EssayAddress;
  readonly title: string;
  readonly target: ParagraphTarget;
  readonly view: ParagraphEditorView | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const [shown, setShown] = useState(view);
  if (view !== undefined && view !== shown) {
    setShown(view);
  }
  if (shown === undefined) {
    return <>{children}</>;
  }
  return (
    <ParagraphEditor
      address={address}
      title={title}
      target={target}
      view={shown}
      removed={view === undefined}
    />
  );
}

export { ParagraphPage };
