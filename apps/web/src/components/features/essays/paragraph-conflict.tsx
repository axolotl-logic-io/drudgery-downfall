"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { ParagraphConflict } from "@/domain/features/essays/paragraph.ts";
import { paragraphText } from "@/util/features/essays/paragraph.ts";

function ParagraphConflictPanel({
  conflict,
  busy,
  overwrite,
  acceptSaved,
}: {
  readonly conflict: ParagraphConflict;
  readonly busy: boolean;
  readonly overwrite: () => void;
  readonly acceptSaved: () => void;
}): JSX.Element {
  const time = conflict.savedAt;
  return (
    <aside className="grid min-w-0 content-start gap-2 rounded-control border border-line bg-background p-3 wrap-anywhere">
      <Alert>{COPY.conflict}</Alert>
      <Heading as="h3">{COPY.savedText}</Heading>
      <p className="text-sm text-muted">
        {COPY.savedBy(conflict.savedBy ?? COPY.unknownWriter)}
        <time dateTime={time.toISOString()}>
          {time.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>
      <p className="font-heading text-lg whitespace-pre-wrap">
        {conflict.latest === undefined && COPY.paragraphRemoved}
        {conflict.latest !== undefined && paragraphText(conflict.latest)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={overwrite}>
          {COPY.saveAnyway}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={acceptSaved}>
          {COPY.acceptNewerText}
        </Button>
      </div>
    </aside>
  );
}

export { ParagraphConflictPanel };
