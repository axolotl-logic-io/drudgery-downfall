"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, type RefObject, useState } from "react";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { EssayDock } from "@/web/features/essays/essay-dock.tsx";
import { paragraphAt } from "@/web/features/essays/outline-view.ts";
import { paragraphPath } from "@/web/shared/features/essays/essay-path.ts";

/** Lets a label that is wider than its button take a second line. */
const WRAPPED_LABEL = "max-sm:whitespace-normal";

/** Opens a random paragraph of the essay, or starts its first one. */
function WriteLink({
  address,
  nodes,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
}): JSX.Element {
  const t = useTranslations();
  const isHydrated = useIsHydrated();
  const [chance, setChance] = useState(() => Math.random());
  function roll(): void {
    setChance(Math.random());
  }
  // The server and the browser have to render the same link first.
  const id = paragraphAt(nodes, isHydrated ? chance : 0);
  return (
    <Link
      href={paragraphPath(address, id === undefined ? { place: { kind: "end" } } : { id })}
      {...buttonAppearance({ size: "sm", docked: true, className: WRAPPED_LABEL })}
      // A press can also open a new tab, and then this page stays.
      onClick={roll}
      onAuxClick={roll}
    >
      <Icon name="dice" />
      {t("essay.write")}
    </Link>
  );
}

function OutlineDock({
  address,
  nodes,
  sectionRef,
  busy,
  onAddSection,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
  readonly sectionRef: RefObject<HTMLButtonElement | null>;
  readonly busy: boolean;
  readonly onAddSection: () => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <EssayDock label={t("essay.dock")} placement="sticky">
      <WriteLink address={address} nodes={nodes} />
      <Link
        href={paragraphPath(address, { place: { kind: "end" } })}
        {...buttonAppearance({
          size: "sm",
          docked: true,
          variant: "link",
          className: WRAPPED_LABEL,
        })}
      >
        <Icon name="list-essay" />
        {t("essay.paragraph")}
      </Link>
      <Button
        ref={sectionRef}
        size="sm"
        docked={true}
        className={WRAPPED_LABEL}
        variant="secondary"
        disabled={busy}
        onClick={onAddSection}
        icon="section"
      >
        {t("essay.section")}
      </Button>
    </EssayDock>
  );
}

export { OutlineDock };
