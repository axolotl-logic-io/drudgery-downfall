import { Tabs } from "@base-ui/react/tabs";
import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";

const PANELS = [
  { value: "mla", label: "MLA", body: "Ellis, Mara. Herbariums. 2019." },
  { value: "markdown", label: "Markdown", body: "# Herbariums" },
  { value: "text", label: "Plain text", body: "Herbariums" },
] as const;

const meta = preview.meta({
  component: TabList,
  args: { variant: "segmented", "aria-label": "Export formats" },
  render: ({ variant, ...list }: ComponentProps<typeof TabList>) => (
    <Tabs.Root defaultValue="mla">
      <TabList {...list} variant={variant}>
        {PANELS.map((panel) => (
          <Tab variant={variant} key={panel.value} value={panel.value}>
            {panel.label}
          </Tab>
        ))}
      </TabList>
      {PANELS.map((panel) => (
        <Tabs.Panel className="p-3" key={panel.value} value={panel.value}>
          {panel.body}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  ),
});

export const Segmented = meta.story({});

export const Folder = meta.story({ args: { variant: "folder" } });
