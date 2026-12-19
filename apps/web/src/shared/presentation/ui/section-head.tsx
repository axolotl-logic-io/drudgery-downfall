import type { JSX, ReactNode } from "react";

// A page section's heading, with a quiet detail after it and a rule that
// runs to the end of the line.
function SectionHead({
  id,
  title,
  detail,
}: {
  readonly id: string;
  readonly title: string;
  readonly detail: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 after:min-w-4 after:flex-1 after:self-center after:border-line/60 after:border-t">
      <h2 className="font-heading font-semibold text-base" id={id}>
        {title}
      </h2>
      <span className="text-muted text-xs">{detail}</span>
    </div>
  );
}

export { SectionHead };
