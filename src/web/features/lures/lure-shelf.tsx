import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { buyLureAction } from "@/actions/features/lures/lure-actions.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import { lureElementId } from "@/shared/features/lures/lure-path.ts";
import { Icon } from "@/web/base/icon.tsx";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { StoreItem, StoreOffer } from "@/web/features/potions/store-offer.tsx";

function Lure({
  row: { monster, locked },
  gold,
}: {
  readonly row: BestiaryRow;
  readonly gold: number;
}): JSX.Element {
  const t = useTranslations();
  const item = {
    id: lureElementId(monster.id),
    name: t("store.lureNamed", { monster: monster.name }),
    art: (
      <div className="size-16 shrink-0 text-monster-ink">
        <MonsterArt monster={monster} />
      </div>
    ),
    text: <p>{t("store.lureOffer", { monster: monster.name })}</p>,
  };
  if (!locked) {
    return (
      <StoreItem {...item}>
        <p className="flex items-start gap-1.5 font-semibold text-muted">
          <Icon name="check" />
          {t("store.owned")}
        </p>
      </StoreItem>
    );
  }
  return (
    <StoreOffer
      {...item}
      buyLabel={t("store.buyLureNamed", { monster: monster.name })}
      failed={t("store.buyLureFailed")}
      gold={gold}
      onBuy={(start): void => {
        start(() => buyLureAction({ monster: monster.id }), {
          // The button that had focus goes away.
          notice: { message: t("store.boughtLure", { monster: monster.name }), focus: true },
        });
      }}
      price={monster.lurePrice}
    />
  );
}

/** Every monster's lure. The ones that the reader owns have nothing to buy. */
function LureShelf({
  bestiary,
  gold,
}: {
  readonly bestiary: readonly BestiaryRow[];
  readonly gold: number;
}): JSX.Element {
  return (
    <ul className="border-t border-line-soft">
      {bestiary.map((row) => (
        <Lure gold={gold} key={row.monster.id} row={row} />
      ))}
    </ul>
  );
}

export { LureShelf };
