import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/client/base/merge-classes.ts";

const TONES = {
  plain: "bg-background text-foreground",
  light: "bg-foreground/80 text-background",
  dark: "bg-background/60 text-foreground",
};

function Medallion({
  tone = "plain",
  children,
}: {
  readonly tone?: keyof typeof TONES;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span
      className={mergeClasses(
        "border-medallion block size-13 shrink-0 rounded-full border-line p-2",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export { Medallion };
