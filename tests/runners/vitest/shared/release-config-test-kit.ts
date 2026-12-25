import { parse } from "yaml";

type YamlMapping = Readonly<Record<string, unknown>>;

function isMapping(value: unknown): value is YamlMapping {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseWorkflow(text: string): YamlMapping {
  const workflow: unknown = parse(text, { schema: "failsafe" });
  if (!isMapping(workflow)) {
    throw new Error("The workflow is not a YAML mapping");
  }
  return workflow;
}

function at(mapping: YamlMapping, ...path: readonly string[]): unknown {
  let value: unknown = mapping;
  for (const key of path) {
    if (!isMapping(value)) {
      return undefined;
    }
    value = value[key];
  }
  return value;
}

function stepsOf(workflow: YamlMapping, job: string): readonly YamlMapping[] {
  const steps = at(workflow, "jobs", job, "steps");
  if (!Array.isArray(steps)) {
    throw new Error(`The job ${job} has no steps`);
  }
  return steps.filter(isMapping);
}

function stepOf(
  workflow: YamlMapping,
  job: string,
  key: "id" | "name",
  value: string,
): YamlMapping {
  const step = stepsOf(workflow, job).find((each) => each[key] === value);
  if (step === undefined) {
    throw new Error(`No step of ${job} has ${key}: ${value}`);
  }
  return step;
}

function textAt(mapping: YamlMapping, ...path: readonly string[]): string {
  const value = at(mapping, ...path);
  if (typeof value === "string") {
    return value;
  }
  return "";
}

export type { YamlMapping };
export { at, isMapping, parseWorkflow, stepOf, stepsOf, textAt };
