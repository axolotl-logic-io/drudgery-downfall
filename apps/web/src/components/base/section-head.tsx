import type { ComponentProps, JSX, ReactNode } from "react";
import { Heading } from "@/components/base/typography.tsx";

// A page section's heading, with a rule that runs to the end of the line
// after it and after its quiet detail, if it has one.
function SectionHead({
  title,
  detail,
  heading = "h2",
  ...props
}: Pick<ComponentProps<"h2">, "ref" | "tabIndex"> & {
  readonly id: string;
  readonly title: string;
  readonly detail?: ReactNode;
  readonly heading?: "h2" | "h3";
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 after:min-w-4 after:flex-1 after:self-center after:border-t after:border-line/60">
      <Heading {...props} as={heading} size="part">
        {title}
      </Heading>
      {detail !== undefined && (
        <span className="text-xs text-muted">{detail}</span>
      )}
    </div>
  );
}

export { SectionHead };
