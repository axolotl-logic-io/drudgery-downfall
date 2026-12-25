import type { ComponentProps, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

type ProgressTone = "primary" | "experience" | "reached";

const TONES: Readonly<Record<ProgressTone, string>> = {
  primary:
    "bg-primary/15 [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-value]:bg-primary",
  experience:
    "bg-(--experience-track) [&::-moz-progress-bar]:bg-experience [&::-webkit-progress-value]:bg-experience",
  // A goal met.
  reached:
    "bg-primary/15 [&::-moz-progress-bar]:bg-heal [&::-webkit-progress-value]:bg-heal",
};

function ProgressBar({
  className = "",
  tone = "primary",
  ...props
}: ComponentProps<"progress"> & { readonly tone?: ProgressTone }): JSX.Element {
  return (
    <progress
      {...props}
      className={mergeClasses(
        "block w-full appearance-none overflow-hidden rounded-full border-0 [&::-moz-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full",
        TONES[tone],
        "forced-colors:border forced-colors:[&::-moz-progress-bar]:bg-system-highlight forced-colors:[&::-webkit-progress-value]:bg-system-highlight",
        className,
      )}
    />
  );
}

export { ProgressBar };
