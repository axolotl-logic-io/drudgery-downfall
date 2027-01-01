import { type JSX, type ReactNode, useId } from "react";
import { FolioDivider } from "@/web/base/folio-divider.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

const COUNT_SEPARATOR = "·";

function PassageEmpty({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <div className="px-2.5 py-3">
      <EmptyText>{children}</EmptyText>
    </div>
  );
}

function PassageSection({
  title,
  count,
  action,
  children,
}: {
  readonly title: string;
  readonly count: number;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const id = useId();
  return (
    <>
      <FolioDivider />
      <section aria-labelledby={id} className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-3 px-2.5 pb-1">
          <Heading as="h3" size="subsection" id={id}>
            <span className="flex items-baseline gap-2">
              {title}
              <span className="shrink-0 font-body font-normal text-muted">
                <span aria-hidden={true}>{COUNT_SEPARATOR}</span> <span>{formatCount(count)}</span>
              </span>
            </span>
          </Heading>
          {action}
        </div>
        {children}
      </section>
    </>
  );
}

export { PassageEmpty, PassageSection };
