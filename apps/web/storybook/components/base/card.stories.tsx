import { Card, CardBody, CardHeader } from "@/components/base/card.tsx";
import { Heading } from "@/components/base/typography.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: Card,
  tags: ["autodocs"],
  args: {
    children: (
      <>
        <CardHeader>
          <Heading size="part">Next task</Heading>
        </CardHeader>
        <CardBody>
          <p>Water the seedlings.</p>
        </CardBody>
      </>
    ),
  },
});

export const Section = meta.story({});

export const Group = meta.story({
  args: { as: "div" },
});

export const Dense = meta.story({
  args: {
    children: (
      <CardBody padding="dense">
        <p>Water the seedlings.</p>
      </CardBody>
    ),
  },
});

export const Health = meta.story({ args: { tone: "health" } });

export const Locked = meta.story({ args: { tone: "locked" } });

export const Target = meta.story({ args: { tone: "target" } });
