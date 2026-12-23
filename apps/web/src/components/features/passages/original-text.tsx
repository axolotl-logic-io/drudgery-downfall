import type { JSX } from "react";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { Stack } from "@/components/base/stack.tsx";

// The text a dialog is about to change, quoted above the form that changes
// it.
function OriginalText({
  label,
  text,
}: {
  readonly label: string;
  readonly text: string;
}): JSX.Element {
  return (
    <Stack as="figure" gap={2}>
      <SectionLabel as="figcaption">{label}</SectionLabel>
      <blockquote className="border-s-3 border-(color:--rubric) py-1 ps-3 wrap-anywhere whitespace-pre-wrap">
        {text}
      </blockquote>
    </Stack>
  );
}

export { OriginalText };
