"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useId, useState } from "react";
import { findSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import { Button } from "@/web/base/button.tsx";
import { Card } from "@/web/base/card.tsx";
import { TextInput } from "@/web/base/field-control.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { useFieldIds } from "@/web/base/use-field-ids.ts";
import { useAction } from "@/web/shared/use-action.ts";

const CODE_FIELD = ["code"];

function FindSkirmish(): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const [problem, setProblem] = useState<ShownProblem | undefined>(undefined);
  const { start, busy, clearNotice } = useAction(t("skirmish.findFailed"), {
    fields: CODE_FIELD,
    onProblem: setProblem,
  });
  const hint = t("skirmish.joinWithCodeHint");
  const { hintId, errorId, wiring } = useFieldIds({ hint, error: problem?.text });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    if (code.trim() === "") {
      clearNotice();
      setProblem({ kind: "problem", text: t("skirmish.codeMissing"), field: "code" });
      return;
    }
    start(() => findSkirmishAction({ code }));
  }
  return (
    <Card
      aria-labelledby={headingId}
      className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3"
    >
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-heading font-semibold" id={headingId}>
          {t("skirmish.joinWithCode")}
        </h2>
        <FieldHint id={hintId}>{hint}</FieldHint>
      </div>
      <form
        className="flex min-w-0 flex-wrap gap-2 max-sm:w-full"
        noValidate={true}
        onSubmit={submit}
      >
        <TextInput
          {...wiring}
          aria-label={t("skirmish.codeLabel")}
          autoCapitalize="characters"
          autoComplete="off"
          className="min-w-0 flex-1 uppercase sm:w-44 sm:flex-none"
          name="code"
          readOnly={busy}
          required={true}
          spellCheck={false}
        />
        <Button busy={busy} type="submit" variant="secondary">
          {t("skirmish.find")}
        </Button>
        {problem !== undefined && (
          <Alert className="w-full" id={errorId} variant="inline">
            {problem.text}
          </Alert>
        )}
      </form>
    </Card>
  );
}

export { FindSkirmish };
