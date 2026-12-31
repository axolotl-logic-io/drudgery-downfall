import type { ComponentProps, JSX } from "react";
import { Icon } from "@/web/base/icon.tsx";

interface SkirmishFact {
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly title: string;
  readonly text: string;
}

function SkirmishFacts({
  facts,
  label,
}: {
  readonly facts: readonly SkirmishFact[];
  readonly label: string;
}): JSX.Element {
  return (
    <ul aria-label={label} className="mt-4">
      {facts.map(({ icon, title, text }) => (
        <li className="flex gap-3 border-t border-line-row py-2.5" key={title}>
          <span className="flex h-lh w-6 shrink-0 items-center">
            <Icon name={icon} size="choice" tone="primary" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{title}</p>
            <p className="text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export type { SkirmishFact };
export { SkirmishFacts };
