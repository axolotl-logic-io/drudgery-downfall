import type { JSX, ReactNode } from "react";

// Mark each match using offsets into the original text. A match takes the
// foreground colour, which the theme tests check on the highlight, even inside
// muted text.
function SearchHighlight({
  text,
  query,
}: {
  readonly text: string;
  readonly query: string;
}): JSX.Element {
  const haystack = text.toLowerCase();
  const needle = query.toLowerCase();
  if (needle === "" || haystack.length !== text.length) {
    return <span>{text}</span>;
  }
  const parts: ReactNode[] = [];
  let from = 0;
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    const end = at + needle.length;
    parts.push(
      text.slice(from, at),
      <mark
        className="rounded-bar bg-search-hit px-px text-foreground"
        key={at}
      >
        {text.slice(at, end)}
      </mark>,
    );
    from = end;
    at = haystack.indexOf(needle, from);
  }
  return (
    <span>
      {parts}
      {text.slice(from)}
    </span>
  );
}

export { SearchHighlight };
