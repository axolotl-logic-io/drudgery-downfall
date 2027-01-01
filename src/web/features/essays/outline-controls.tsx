"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, RefObject } from "react";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { NodeId, OutlineNode } from "@/domain/features/essays/outline.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Icon } from "@/web/base/icon.tsx";
import { EssayDock } from "@/web/features/essays/essay-dock.tsx";
import { paragraphPath } from "@/web/shared/features/essays/essay-path.ts";

function OutlineDock({
  address,
  nodes,
  after,
  sectionRef,
  busy,
  onAddSection,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
  readonly after: NodeId | undefined;
  readonly sectionRef: RefObject<HTMLButtonElement | null>;
  readonly busy: boolean;
  readonly onAddSection: () => void;
}): JSX.Element {
  const t = useTranslations();
  const first = nodes.find(({ kind }) => kind === "paragraph");
  let writeTo = paragraphPath(address, { place: { kind: "end" } });
  if (first !== undefined) {
    writeTo = paragraphPath(address, { id: after ?? first.id });
  }
  return (
    <EssayDock label={t("essay.dock")} placement="sticky">
      <Link href={writeTo} {...buttonAppearance({ size: "sm", docked: true })}>
        <Icon name="pencil" />
        {t("essay.write")}
      </Link>
      <Link
        href={paragraphPath(address, { place: { kind: "end" } })}
        {...buttonAppearance({ size: "sm", docked: true, variant: "link" })}
      >
        <Icon name="list-essay" />
        {t("essay.paragraph")}
      </Link>
      <Button
        ref={sectionRef}
        size="sm"
        docked={true}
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
