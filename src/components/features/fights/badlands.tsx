"use client";

import { useTranslations } from "next-intl";
import { type JSX, useCallback, useState } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import {
  LockedCard,
  MonsterCard,
} from "@/components/features/fights/monster-card.tsx";
import { MonsterMedallion } from "@/components/features/fights/monster-details.tsx";
import {
  licenseLink,
  sourceLink,
} from "@/components/features/site/credit-links.tsx";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { canHit } from "@/rules/features/fights/monsters.ts";

function Badlands({ view }: { readonly view: BadlandsView }): JSX.Element {
  const t = useTranslations();
  const { fight, needsHealing, work, withinReach, lockedCircles } = view;
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    changeFightAction,
    t("fights.unavailable"),
  );
  const [chosen, setChosen] = useState<MonsterId | undefined>(undefined);
  const [startedFight, setStartedFight] = useState(false);
  const focusFightText = useCallback(
    (text: HTMLSpanElement | null): void => {
      if (startedFight === true) {
        text?.focus();
      }
    },
    [startedFight],
  );
  function choose(monster: MonsterId): void {
    setChosen(monster);
    start(
      { kind: "start", monster },
      {
        keep: () => {
          setStartedFight(true);
        },
        report,
      },
    );
  }
  const fightChoice: typeof choose | undefined =
    fight === undefined && !needsHealing ? choose : undefined;
  return (
    <Stack className="@container" gap={4}>
      {fight !== undefined && (
        <Notice leading={<MonsterMedallion monster={fight.monster} />}>
          <span ref={focusFightText} tabIndex={-1}>
            {t("fights.finishFight", { monster: fight.monster.name })}{" "}
            {t("home.canPin", { widget: t("home.widgets.fight.name") })}
          </span>
        </Notice>
      )}
      <ul
        aria-label={t("fights.monstersLabel")}
        className="grid grid-cols-badlands-monsters gap-4"
      >
        {withinReach.map((row) => {
          const reason: string | undefined =
            fightChoice !== undefined && !canHit(row.monster, work)
              ? t(`fights.requiredWork.${row.monster.weakness}`, {
                  monster: row.monster.name,
                })
              : undefined;
          return (
            <MonsterCard
              busy={busy}
              onFight={fightChoice}
              fight={fight}
              key={row.monster.id}
              reason={reason}
              row={row}
              starting={busy && chosen === row.monster.id}
            />
          );
        })}
        {lockedCircles.map((circle) => (
          <LockedCard circle={circle} key={circle} />
        ))}
      </ul>
      {needsHealing === true && (
        <p className="text-sm wrap-anywhere text-muted">
          {t("fights.noHealth")}{" "}
          {t("home.canPin", { widget: t("home.widgets.recurring.name") })}
        </p>
      )}
      <p className="mt-2 border-t border-line-row pt-2 text-xs text-muted">
        {t.rich("fights.artCredit", {
          source: sourceLink("https://game-icons.net"),
          license: licenseLink("monster-art.txt"),
        })}
      </p>
    </Stack>
  );
}

export { Badlands };
