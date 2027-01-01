"use client";

import { useTranslations } from "next-intl";
import { type JSX, useCallback, useId, useState } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import { canHit } from "@/rules/features/fights/monsters.ts";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { Button } from "@/web/base/button.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { MonsterCard } from "@/web/features/fights/monster-card.tsx";
import { MonsterMedallion } from "@/web/features/fights/monster-details.tsx";
import { MonsterSection } from "@/web/features/fights/monster-section.tsx";
import { useFightFlee } from "@/web/features/fights/use-flee.ts";
import { useAction } from "@/web/shared/use-action.ts";

type SoloView = Pick<BadlandsView, "fight" | "needsHealing" | "work" | "fightMonsters">;

function SoloMonsterCard({
  row,
  view: { fight, needsHealing, work },
  onFight,
  busy,
  starting,
}: {
  readonly row: BestiaryRow;
  readonly view: SoloView;
  readonly onFight: (monster: MonsterId) => void;
  readonly busy: boolean;
  readonly starting: boolean;
}): JSX.Element {
  const t = useTranslations();
  const { monster } = row;
  const { busy: fleeing, flee, headingRef } = useFightFlee(fight);
  const noteId = useId();
  const isFighting = fight?.monster.id === monster.id;
  const canChoose = fight === undefined && !needsHealing;
  let reason: string | undefined;
  if (fight !== undefined && !isFighting) {
    reason = t("fights.finishFightFirst", { monster: fight.monster.name });
  } else if (canChoose && !canHit(monster, work)) {
    reason = t(`fights.requiredWork.${monster.weakness}`, { monster: monster.name });
  }
  return (
    <MonsterCard
      row={row}
      fighting={
        isFighting
          ? { label: t("fights.fightingLabel"), hitPointsLeft: fight.hitPointsLeft }
          : undefined
      }
      headingRef={headingRef}
      note={reason === undefined ? undefined : { id: noteId, children: reason }}
      action={
        <>
          {isFighting && (
            <Button attached={true} busy={fleeing} onClick={flee} variant="secondary">
              {t("fights.flee")}
            </Button>
          )}
          {canChoose && (
            <Button
              aria-describedby={reason === undefined ? undefined : noteId}
              aria-label={t("fights.fightMonster", { monster: monster.name })}
              attached={true}
              busy={starting}
              disabled={(busy && !starting) || reason !== undefined}
              onClick={(): void => {
                onFight(monster.id);
              }}
              variant="secondary"
            >
              {t("fights.fight")}
            </Button>
          )}
        </>
      }
    />
  );
}

function SoloMonsters({ view }: { readonly view: SoloView }): JSX.Element {
  const t = useTranslations();
  const { fight, fightMonsters } = view;
  const { start, busy } = useAction(t("fights.unavailable"));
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
    start(() => changeFightAction({ kind: "start", monster }), {
      onSaved: () => {
        setStartedFight(true);
      },
    });
  }
  return (
    <MonsterSection
      title={t("fights.monstersLabel")}
      hint={t("fights.soloMonstersHint")}
      monsters={fightMonsters}
      card={(row) => (
        <SoloMonsterCard
          key={row.monster.id}
          row={row}
          view={view}
          onFight={choose}
          busy={busy}
          starting={busy && chosen === row.monster.id}
        />
      )}
    >
      {fight !== undefined && (
        <Notice leading={<MonsterMedallion monster={fight.monster} />}>
          <span ref={focusFightText} tabIndex={-1}>
            {t("fights.currentFight", { monster: fight.monster.name })}{" "}
            {t("home.canPin", { widget: t("home.widgets.fight.name") })}
          </span>
        </Notice>
      )}
    </MonsterSection>
  );
}

export { SoloMonsters };
