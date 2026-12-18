import { type JSX, type ReactNode, type Ref, useId } from "react";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import { formatCount } from "@/shared/presentation/copy/count.ts";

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

function PassageTitle({
  title,
  count,
  headingRef,
}: {
  readonly title: string;
  readonly count: ReactNode;
  readonly headingRef?: Ref<HTMLHeadingElement>;
}): JSX.Element {
  let tabIndex: number | undefined;
  if (headingRef !== undefined) {
    tabIndex = -1;
  }
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
      <Heading size="folio" ref={headingRef} tabIndex={tabIndex}>
        {title}
      </Heading>
      <PassageCount>{count}</PassageCount>
    </div>
  );
}

function PassageHeader({
  title,
  count,
  back,
  actions,
  children,
}: {
  readonly title: string;
  readonly count: ReactNode;
  readonly back?: ReactNode;
  readonly actions?: ReactNode;
  readonly children?: ReactNode;
}): JSX.Element {
  return (
    <header className="flex min-w-0 flex-col">
      {back}
      <div className="-me-2 flex items-center gap-x-1">
        <PassageTitle title={title} count={count} />
        {actions}
      </div>
      {children}
    </header>
  );
}

function PassageEmpty({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <p className="px-2.5 in-[.pinned-list]:py-1 py-3 text-muted italic">
      {children}
    </p>
  );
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
  PassageTitle,
};
