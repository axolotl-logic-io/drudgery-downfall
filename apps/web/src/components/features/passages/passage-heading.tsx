import { type JSX, type ReactNode, useId } from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { EmptyText } from "@/components/base/form-message.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { formatCount } from "@/copy/shared/count.ts";

const COUNT_SEPARATOR = "·";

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
  return (
    <div className="px-2.5 py-3">
      <EmptyText>{children}</EmptyText>
    </div>
  );
}

// A passage's separate group for done tasks or buried references.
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
        <div className="px-2.5 pb-1">
          <Heading as="h3" size="subsection" id={id}>
            <span className="flex items-baseline gap-2">
              {title}
              <span className="shrink-0 font-body font-normal text-muted">
                <span aria-hidden={true}>{COUNT_SEPARATOR}</span>{" "}
                <span>{formatCount(count)}</span>
              </span>
            </span>
          </Heading>
        </div>
        {children}
      </section>
    </>
  );
}

export { PassageEmpty, PassageHeader, PassageSection };
