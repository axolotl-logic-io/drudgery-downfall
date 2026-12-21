import { type JSX, type ReactNode, useId } from "react";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";

const COUNT_SEPARATOR = "·";

function PassageCountSeparator(): JSX.Element {
  return <span aria-hidden={true}>{COUNT_SEPARATOR}</span>;
}

function PassageCount({
  children,
  className = "",
}: {
  readonly children: ReactNode;
  readonly className?: string;
}): JSX.Element {
  return (
    <span
      className={`shrink-0 font-body font-normal text-muted normal-case tracking-normal ${className}`}
    >
      <PassageCountSeparator /> <span>{children}</span>
    </span>
  );
}

// The bar above a passage's contents: how much it holds and its tools. The
// passage's name is the page's title, in the header.
function PassageHeader({
  count,
  actions,
}: {
  readonly count: ReactNode;
  readonly actions?: ReactNode;
}): JSX.Element {
  return (
    <div className="-me-2 flex min-h-target min-w-0 items-center gap-x-1">
      <p className="min-w-0 flex-1 text-muted">{count}</p>
      {actions}
    </div>
  );
}

function PassageEmpty({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return <p className="px-2.5 py-3 text-muted italic">{children}</p>;
}

// A scroll's separate group for done items or buried references.
function PassageSection({
  title,
  count,
  children,
}: {
  readonly title: string;
  readonly count: number;
  readonly children: ReactNode;
}): JSX.Element {
  const id = useId();
  return (
    <>
      <FolioDivider />
      <section aria-labelledby={id} className="flex min-w-0 flex-col">
        <h3
          id={id}
          className="flex items-baseline gap-2 px-2.5 pb-1 font-heading font-semibold text-lg"
        >
          {title}
          <PassageCount>{formatCount(count)}</PassageCount>
        </h3>
        {children}
      </section>
    </>
  );
}

export {
  PassageCount,
  PassageCountSeparator,
  PassageEmpty,
  PassageHeader,
  PassageSection,
};
