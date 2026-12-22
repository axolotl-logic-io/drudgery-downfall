import type { ComponentProps, JSX, ReactNode } from "react";

// A page section's heading, with a rule that runs to the end of the line
// after it and after its quiet detail, if it has one.
function SectionHead({
  title,
  detail,
  heading: Heading = "h2",
  ...props
}: Pick<ComponentProps<"h2">, "ref" | "tabIndex"> & {
  readonly id: string;
  readonly title: string;
  readonly detail?: ReactNode;
  readonly heading?: "h2" | "h3";
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 after:min-w-4 after:flex-1 after:self-center after:border-line/60 after:border-t">
      <Heading {...props} className="font-heading font-semibold text-base">
        {title}
      </Heading>
      {detail !== undefined && (
        <span className="text-muted text-xs">{detail}</span>
      )}
    </div>
  );
}

export { SectionHead };
