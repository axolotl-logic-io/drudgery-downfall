// Storybook's component audit reads the site's source and reports which
// components render which, and the shapes worth a human look
// (.storybook/component-tree/component-audit.ts).
import { describe, expect, test } from "vitest";
import {
  type AuditedComponent,
  auditComponents,
  type ComponentAudit,
  type DoctorReport,
} from "../../../.storybook/component-tree/component-audit.ts";
import {
  declaredComponents,
  type SourceText,
} from "../../../.storybook/component-tree/component-source.ts";
import { requireTestCondition } from "../../support/test-condition.ts";

const NO_DOCTOR: DoctorReport = { ran: false, reason: "Not run in tests." };

// A route renders Shell, which renders Panel through a barrel file and a
// library dialog's Close part.
const ROUTE: readonly SourceText[] = [
  {
    path: "src/app/page.tsx",
    text: `import { Shell } from "@/ui/shell.tsx";
export default function Page() {
  return <Shell title="Home" />;
}`,
  },
  {
    path: "src/ui/shell.tsx",
    text: `import * as Dialog from "@radix-ui/react-dialog";
import { Panel } from "./index.ts";
function Shell({ title }: { title: string }) {
  return (
    <section>
      <Panel title={title} />
      <Dialog.Close />
    </section>
  );
}
export { Shell };`,
  },
  { path: "src/ui/index.ts", text: `export { Panel } from "./panel.tsx";` },
  {
    path: "src/ui/panel.tsx",
    text: `function Panel({ title }: { title: string }) {
  return <h2>{title}</h2>;
}
export { Panel };`,
  },
];

const UNUSED: readonly SourceText[] = [
  {
    path: "src/ui/unused.tsx",
    text: `function Unused() {
  return <p>Unused</p>;
}
export { Unused };`,
  },
  {
    path: "src/ui/demo.tsx",
    text: `function Demo() {
  return <p>Demo</p>;
}
export { Demo };`,
  },
  {
    path: "storybook/demo.stories.tsx",
    text: `import { Demo } from "@/ui/demo.tsx";
export default { component: Demo };`,
  },
];

// Frame only hands its props to Panel.
const WRAPPER: SourceText = {
  path: "src/ui/frame.tsx",
  text: `import { Panel } from "./panel.tsx";
function Frame(props: { title: string }) {
  return <Panel {...props} />;
}
export { Frame };`,
};

// onSave passes unchanged from Form through Section and Row to SaveButton.
const CHAIN: SourceText = {
  path: "src/ui/form.tsx",
  text: `function SaveButton({ onSave }: { onSave: () => void }) {
  return <button onClick={onSave}>Save</button>;
}
function Row({ onSave }: { onSave: () => void }) {
  return <div><SaveButton onSave={onSave} /></div>;
}
function Section({ onSave }: { onSave: () => void }) {
  return <div><Row onSave={onSave} /></div>;
}
function Form({ onSave }: { onSave: () => void }) {
  return <form><Section onSave={onSave} /></form>;
}
export { Form };`,
};

function linkList(name: string): string {
  return `function ${name}() {
  return (
    <ul>
      <li><a href="/a">A</a></li>
      <li><a href="/b">B</a></li>
      <li><a href="/c">C</a></li>
      <li><a href="/d">D</a></li>
    </ul>
  );
}`;
}

const DUPLICATES: SourceText = {
  path: "src/ui/links.tsx",
  text: `${linkList("AccountLinks")}
${linkList("VisitorLinks")}
export { AccountLinks, VisitorLinks };`,
};

const SAME_NAMES: readonly SourceText[] = [
  {
    path: "src/essays/row.tsx",
    text: `function Row() {
  return <li>Essay</li>;
}
export { Row };`,
  },
  {
    path: "src/fights/row.tsx",
    text: `function Row() {
  return <li>Fight</li>;
}
export { Row };`,
  },
];

const SIZES: SourceText = {
  path: "src/ui/sizes.tsx",
  text: `function Nested() {
  return <div><div><div><div><div><div><div><div><div>Deep</div></div></div></div></div></div></div></div></div>;
}
function Settings(props: {
  a: string; b: string; c: string; d: string; e: string; f: string;
  g: string; h: string; i: string; j: string; k: string;
}) {
  return <p>{props.a}</p>;
}
export { Nested, Settings };`,
};

function audit(
  sources: readonly SourceText[],
  doctor: DoctorReport = NO_DOCTOR,
): ComponentAudit {
  return auditComponents(sources, doctor);
}

function component(result: ComponentAudit, id: string): AuditedComponent {
  const found = result.components.find((candidate) => candidate.id === id);
  requireTestCondition(found !== undefined, `The audit has no ${id}.`);
  return found;
}

function kinds(result: ComponentAudit, id: string): string[] {
  return component(result, id).findings.map((finding) => finding.kind);
}

describe("component audit", () => {
  test("follows imports, aliases and re-exports to the component rendered", () => {
    const result = audit(ROUTE);

    expect(component(result, "src/app/page.tsx#Page")).toMatchObject({
      entry: true,
      renders: ["src/ui/shell.tsx#Shell"],
    });
    expect(component(result, "src/ui/shell.tsx#Shell")).toMatchObject({
      renders: ["src/ui/panel.tsx#Panel"],
      libraries: ["Dialog.Close"],
      renderedBy: ["src/app/page.tsx#Page"],
    });
    expect(
      component(result, "src/ui/panel.tsx#Panel").renderedBy,
    ).toStrictEqual(["src/ui/shell.tsx#Shell"]);
  });

  test("leaves rendered components and route entries without usage findings", () => {
    const result = audit(ROUTE);

    expect(
      result.components.flatMap((audited) => audited.findings),
    ).toStrictEqual([]);
  });

  test("reports a component nothing renders, and one only stories render", () => {
    const result = audit(UNUSED);

    expect(kinds(result, "src/ui/unused.tsx#Unused")).toStrictEqual([
      "unrendered",
    ]);
    expect(component(result, "src/ui/demo.tsx#Demo")).toMatchObject({
      storyFiles: ["storybook/demo.stories.tsx"],
      findings: [{ kind: "story-only" }],
    });
  });

  test("reports a wrapper that only hands its props to one component", () => {
    const result = audit([...ROUTE, WRAPPER]);

    expect(component(result, "src/ui/frame.tsx#Frame").findings).toContainEqual(
      {
        kind: "pass-through",
        message:
          "Renders only <Panel> and passes it nothing but its own props. Callers could render <Panel> directly.",
        related: ["src/ui/panel.tsx#Panel"],
      },
    );
  });

  test("reports a prop passed unchanged through four components", () => {
    const result = audit([CHAIN]);

    expect(component(result, "src/ui/form.tsx#Form").findings).toContainEqual({
      kind: "prop-chain",
      message:
        "Passes `onSave` unchanged through 4 components: Form.onSave → Section.onSave → Row.onSave → SaveButton.onSave.",
      related: [
        "src/ui/form.tsx#Section",
        "src/ui/form.tsx#Row",
        "src/ui/form.tsx#SaveButton",
      ],
    });
    expect(kinds(result, "src/ui/form.tsx#Section")).not.toContain(
      "prop-chain",
    );
  });

  test("reports components with the same markup as near-duplicates", () => {
    const result = audit([DUPLICATES]);

    expect(
      component(result, "src/ui/links.tsx#AccountLinks").findings,
    ).toContainEqual({
      kind: "near-duplicate",
      message: "Its markup is 100% like <VisitorLinks> in src/ui/links.tsx.",
      related: ["src/ui/links.tsx#VisitorLinks"],
    });
    expect(kinds(result, "src/ui/links.tsx#VisitorLinks")).toContain(
      "near-duplicate",
    );
  });

  test("reports components that share a name across files", () => {
    const result = audit(SAME_NAMES);

    expect(component(result, "src/essays/row.tsx#Row").findings).toContainEqual(
      {
        kind: "same-name",
        message: "Shares its name with src/fights/row.tsx.",
        related: ["src/fights/row.tsx#Row"],
      },
    );
  });

  test("reports deep markup and many props past the limits", () => {
    const result = audit([SIZES]);

    expect(kinds(result, "src/ui/sizes.tsx#Nested")).toContain("deep-markup");
    expect(kinds(result, "src/ui/sizes.tsx#Settings")).toContain("many-props");
  });

  test("attaches React Doctor's findings to the component they fall in", () => {
    const diagnostic = {
      file: "src/ui/panel.tsx",
      line: 2,
      rule: "no-example",
      message: "An example finding.",
    };
    const outside = { ...diagnostic, file: "src/ui/index.ts", line: 1 };

    const result = audit(ROUTE, {
      ran: true,
      diagnostics: [diagnostic, outside],
    });

    expect(component(result, "src/ui/panel.tsx#Panel").findings).toStrictEqual([
      {
        kind: "react-doctor",
        message: "no-example: An example finding.",
        related: [],
      },
    ]);
    expect(result.doctor).toStrictEqual({ ran: true, unattached: [outside] });
  });

  test("passes on why React Doctor did not run", () => {
    expect(audit(ROUTE).doctor).toStrictEqual(NO_DOCTOR);
  });

  test("names the components a file declares, unwrapping memo", () => {
    const source: SourceText = {
      path: "src/ui/card.tsx",
      text: `import { memo } from "react";
const Card = memo(function Card() {
  return <div />;
});
function Plain() {
  return null;
}
function helper() {
  return <div />;
}
export { Card, Plain, helper };`,
    };

    expect(declaredComponents(source)).toStrictEqual([
      { name: "Card", id: "src/ui/card.tsx#Card" },
    ]);
  });
});
