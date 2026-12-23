import { Tabs } from "@base-ui/react/tabs";
import { Tab, TabList } from "@/components/base/tabs.tsx";
import preview from "../../../.storybook/preview.tsx";

const PANELS = [
  { value: "mla", label: "MLA", body: "Ellis, Mara. Herbariums. 2019." },
  { value: "markdown", label: "Markdown", body: "# Herbariums" },
  { value: "text", label: "Plain text", body: "Herbariums" },
] as const;

const meta = preview.meta({
  component: TabList,
  args: { variant: "segmented" },
});

export const Segmented = meta.story({
  render: () => (
    <Tabs.Root defaultValue="mla">
      <TabList variant="segmented" aria-label="Export formats">
        {PANELS.map((panel) => (
          <Tab variant="segmented" key={panel.value} value={panel.value}>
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

export const Folder = meta.story({
  render: () => (
    <Tabs.Root defaultValue="markdown">
      <TabList variant="folder" aria-label="Panel">
        {PANELS.map((panel) => (
          <Tab variant="folder" key={panel.value} value={panel.value}>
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
