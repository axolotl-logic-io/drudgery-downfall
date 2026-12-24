import type { JSX } from "react";
import type { WorksCitedEntry } from "@/domain/features/zotero/zotero.ts";

// A Works Cited entry as MLA sets it: its titles in italics, wrapping
// anywhere a long address needs to.
function WorksCitedText({
  entry,
  hanging = true,
}: {
  readonly entry: WorksCitedEntry;
  readonly hanging?: boolean;
}): JSX.Element {
  let layout = "block wrap-anywhere";
  if (hanging === true) {
    layout += " -indent-bibliography ps-bibliography";
  }
  return (
    <span className={layout}>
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
