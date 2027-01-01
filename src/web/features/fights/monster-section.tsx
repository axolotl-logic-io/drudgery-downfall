import { type JSX, type ReactNode, useId } from "react";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { MonsterGroup } from "@/shared/features/fights/badlands-view.ts";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { LockedCard } from "@/web/features/fights/monster-card.tsx";

/** One kind of monster, with those that are still out of reach at the end. */
function MonsterSection({
  title,
  hint,
  monsters: { withinReach, lockedCircles },
  card,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly monsters: MonsterGroup;
  readonly card: (row: BestiaryRow) => ReactNode;
  readonly children?: ReactNode;
}): JSX.Element {
  const headingId = useId();
  return (
    <Stack aria-labelledby={headingId} as="section" className="@container" gap={3}>
      <div>
        <Heading className="text-primary" id={headingId}>
          {title}
        </Heading>
        <p className="text-muted">{hint}</p>
      </div>
      {children}
      <ul aria-labelledby={headingId} className="grid grid-cols-badlands-monsters gap-4">
        {withinReach.map(card)}
        {lockedCircles.map((circle) => (
          <LockedCard circle={circle} key={circle} />
        ))}
      </ul>
    </Stack>
  );
}

export { MonsterSection };
