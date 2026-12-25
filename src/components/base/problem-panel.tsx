import type { JSX, ReactNode } from "react";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";

// What a page shows instead of its content when it fails or isn't found: a
// heading, a message saying what happened, and any actions after them. The
// header's site panel and trail band give the way elsewhere.
function ProblemPanel({
  heading,
  as = "h1",
  message,
  announce = false,
  flush = false,
  settling,
  children,
}: {
  readonly heading: string;
  readonly as?: "h1" | "h2";
  readonly message: string;
  // A failure that replaces the page is read out as soon as it shows.
  readonly announce?: boolean;
  // Leaves out the frame around the words.
  readonly flush?: boolean;
  // useSettling()'s mark, while a client page hydrates.
  readonly settling?: "" | undefined;
  readonly children?: ReactNode;
}): JSX.Element {
  const role: "alert" | undefined = announce === true ? "alert" : undefined;
  const words = (
    <Stack align="start" gap={4} data-settling={settling}>
      <Heading as={as} size="page">
        {heading}
      </Heading>
      <p role={role}>{message}</p>
      {children}
    </Stack>
  );
  return flush === true ? words : <Panel variant="feature">{words}</Panel>;
}

export { ProblemPanel };
