import type { JSX, ReactNode } from "react";
import { WorksCitedText } from "@/components/features/zotero/works-cited-text.tsx";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";

function ReferenceEntry({
  entry,
  children,
}: {
  readonly entry: WorksCitedEntry;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <WorksCitedText entry={entry} />
      {children}
    </div>
  );
}

export { ReferenceEntry };
