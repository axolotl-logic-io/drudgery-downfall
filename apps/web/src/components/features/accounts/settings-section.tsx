import type { JSX, ReactNode } from "react";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";

function SettingsSection({
  id,
  heading,
  children,
}: {
  readonly id: string;
  readonly heading: string;
  readonly children: ReactNode;
}): JSX.Element {
  const headingId = `${id}-heading`;
  return (
    <Panel as="section" id={id} aria-labelledby={headingId}>
      <Stack gap={4}>
        <Heading id={headingId}>{heading}</Heading>
        {children}
      </Stack>
    </Panel>
  );
}

export { SettingsSection };
