"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect, useRef } from "react";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";
import { Heading } from "@/components/base/typography.tsx";
import type { ParagraphConflict } from "@/domain/features/essays/paragraph.ts";
import { paragraphText } from "@/util/features/essays/paragraph.ts";

function ParagraphConflictPanel({
  conflict,
  busy,
  onOverwrite,
  onAcceptSaved,
}: {
  readonly conflict: ParagraphConflict;
  readonly busy: boolean;
  readonly onOverwrite: () => void;
  readonly onAcceptSaved: () => void;
}): JSX.Element {
  const t = useTranslations();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (active === document.body || active?.matches(":disabled") === true) {
      headingRef.current?.focus();
    }
  }, []);
  return (
    <aside className="grid min-w-0 content-start gap-2 rounded-control border border-line bg-background p-3 wrap-anywhere">
      <Alert>{t("essay.conflict")}</Alert>
      <Heading as="h3" ref={headingRef} tabIndex={-1}>
        {t("essay.savedText")}
      </Heading>
      <p className="text-sm text-muted">
        {`${t("essay.savedBy", { writer: conflict.savedBy ?? t("essay.unknownWriter") })} · `}
        <LocalTime dateTime={conflict.savedAt} detail="minute" />
      </p>
      <p className="font-heading text-lg whitespace-pre-wrap">
        {conflict.latest === undefined && t("essay.paragraphRemoved")}
        {conflict.latest !== undefined && paragraphText(conflict.latest)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button busy={busy} onClick={onOverwrite}>
          {t("essay.saveAnyway")}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onAcceptSaved}>
          {t("essay.acceptNewerText")}
        </Button>
      </div>
    </aside>
  );
}

export { ParagraphConflictPanel };
