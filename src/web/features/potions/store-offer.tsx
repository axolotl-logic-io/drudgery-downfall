import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import { Button } from "@/web/base/button.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { useAction } from "@/web/shared/use-action.ts";

interface StoreItemProps {
  readonly id?: string;
  readonly art: ReactNode;
  readonly name: string;
  /** What the item does. */
  readonly text: ReactNode;
  /** What stands at the end of the row. */
  readonly children: ReactNode;
}

/** One thing in the Store, as an item of a list. */
function StoreItem({ id, art, name, text, children }: StoreItemProps): JSX.Element {
  return (
    <li
      className="flex items-center gap-x-4 border-b border-line-soft py-4 max-sm:items-start"
      id={id}
    >
      {art}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <Heading as="h3" className="text-primary" size="subsection">
            {name}
          </Heading>
          {text}
        </div>
        {children}
      </div>
    </li>
  );
}

/** A thing that the reader can buy, and why they can't when they have too little gold. */
function StoreOffer({
  text,
  price,
  gold,
  buyLabel,
  failed,
  onBuy,
  ...item
}: Omit<StoreItemProps, "children"> & {
  readonly price: number;
  /** The gold that the reader has. */
  readonly gold: number;
  /** Names what the button buys. */
  readonly buyLabel: string;
  readonly failed: string;
  readonly onBuy: (start: ReturnType<typeof useAction>["start"]) => void;
}): JSX.Element {
  const t = useTranslations();
  const reasonId = useId();
  const { start, busy } = useAction(failed);
  const isTooExpensive = price > gold;
  return (
    <StoreItem
      {...item}
      text={
        <>
          {text}
          {isTooExpensive && (
            <p className="text-sm text-muted" id={reasonId}>
              {t("store.tooExpensive")}
            </p>
          )}
        </>
      }
    >
      <p className="font-semibold text-gold tabular-nums">{t("potions.gold", { gold: price })}</p>
      <Button
        aria-describedby={isTooExpensive ? reasonId : undefined}
        aria-label={buyLabel}
        busy={busy}
        disabled={isTooExpensive}
        onClick={(): void => {
          onBuy(start);
        }}
      >
        {t("store.buy")}
      </Button>
    </StoreItem>
  );
}

export { StoreItem, StoreOffer };
