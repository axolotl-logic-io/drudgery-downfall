import type { ComponentType, JSX } from "react";
import { PageFrame } from "@/web/features/site/page-frame.tsx";

function pageFrame(Story: ComponentType): JSX.Element {
  return (
    <PageFrame>
      <Story />
    </PageFrame>
  );
}

export { pageFrame };
