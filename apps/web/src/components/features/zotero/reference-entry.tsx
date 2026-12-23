import type { JSX, ReactNode } from "react";
import { WorksCitedText } from "@/components/features/zotero/works-cited-text.tsx";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";

function ReferenceEntry({
  entry,
  numerals,
  children,
}: {
  readonly entry: WorksCitedEntry;
  readonly numerals?: readonly string[];
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <WorksCitedText entry={entry}>
        {numerals !== undefined && numerals.length > 0 && (
          <sup
            className="ms-0.5 font-initial text-xs font-semibold text-rubric"
            aria-hidden="true"
          >
            {numerals.join(" ")}
          </sup>
        )}
      </WorksCitedText>
      {children}
    </div>
  );
}

export { ReferenceEntry };
