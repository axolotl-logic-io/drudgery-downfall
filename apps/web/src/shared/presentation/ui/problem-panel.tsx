import type { JSX, ReactNode } from "react";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

// What a page shows instead of its content when it fails or isn't found: a
// heading, a message saying what happened, and any actions after them. The
// header's site panel and trail band give the way elsewhere.
function ProblemPanel({
  heading,
  headingLevel = "h1",
  message,
  announce = false,
  flush = false,
  settling,
  children,
}: {
  readonly heading: string;
  readonly headingLevel?: "h1" | "h2";
  readonly message: string;
  // A failure that replaces the page is read out as soon as it shows.
  readonly announce?: boolean;
  readonly flush?: boolean;
  // useSettling()'s mark, while a client page hydrates.
  readonly settling?: "" | undefined;
  readonly children?: ReactNode;
}): JSX.Element {
  let role: "alert" | undefined;
  if (announce === true) {
    role = "alert";
  }
  return (
    <Panel
      className="flex flex-col items-start gap-4"
      emphasis="feature"
      flush={flush}
      data-settling={settling}
    >
      <Heading as={headingLevel} size="page">
        {heading}
      </Heading>
      <p role={role}>{message}</p>
      {children}
    </Panel>
  );
}

export { ProblemPanel };
