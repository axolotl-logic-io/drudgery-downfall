import type { JSX } from "react";
import type { WorksCitedEntry } from "@/domain/features/essays/works-cited.ts";

function WorksCitedText({ entry }: { readonly entry: WorksCitedEntry }): JSX.Element {
  return (
    <span className="block wrap-anywhere">
      {entry.map((run, index) => {
        const key = `${index}-${run.text}`;
        if (run.italic) {
          return <i key={key}>{run.text}</i>;
        }
        return <span key={key}>{run.text}</span>;
      })}
    </span>
  );
}

export { WorksCitedText };
