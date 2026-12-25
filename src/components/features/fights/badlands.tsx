"use client";

import { type JSX, useCallback, useState } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import {
  LockedCard,
  MonsterCard,
} from "@/components/features/fights/monster-card.tsx";
import { MonsterMedallion } from "@/components/features/fights/monster-details.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { canHit } from "@/rules/features/fights/monsters.ts";

function Badlands({ view }: { readonly view: BadlandsView }): JSX.Element {
  const { fight, needsHealing, work, withinReach, lockedCircles } = view;
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    changeFightAction,
    FIGHTS_COPY.unavailable,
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
            {FIGHTS_COPY.finishFight(fight.monster.name)}{" "}
            {HOME_COPY.canPin("fight")}
          </span>
        </Notice>
      )}
      <ul
        aria-label={FIGHTS_COPY.monstersLabel}
        className="grid grid-cols-badlands-monsters gap-4"
      >
        {withinReach.map((row) => {
          const reason: string | undefined =
            fightChoice !== undefined && !canHit(row.monster, work)
              ? FIGHTS_COPY.requiredWork(row.monster)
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
          {FIGHTS_COPY.noHealth} {HOME_COPY.canPin("recurring")}
        </p>
      )}
      <p className="mt-2 border-t border-line-row pt-2 text-xs text-muted">
        {FIGHTS_COPY.artCredit(
          <TextLink as="a" href={FIGHTS_COPY.artSource} key="source">
            {FIGHTS_COPY.artSourceName}
          </TextLink>,
          <TextLink
            href="/licenses/monster-art.txt"
            key="license"
            prefetch={false}
            rel="license"
          >
            {FIGHTS_COPY.artLicense}
          </TextLink>,
        )}
      </p>
    </Stack>
  );
}

export { Badlands };
