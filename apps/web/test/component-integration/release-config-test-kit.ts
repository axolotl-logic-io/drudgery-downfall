// For the tests of the GitHub workflows (release-config.test.ts): the
// workflows parsed as YAML, so a test reads a step by its id or name and a
// key by its path, whatever the indentation. Every scalar is a string.
import { parse } from "yaml";

type YamlMapping = Readonly<Record<string, unknown>>;

function isMapping(value: unknown): value is YamlMapping {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The workflow's YAML, as a mapping.
function parseWorkflow(text: string): YamlMapping {
  // The failsafe schema reads numbers and booleans as strings.
  const workflow: unknown = parse(text, { schema: "failsafe" });
  if (!isMapping(workflow)) {
    throw new Error("The workflow is not a YAML mapping");
  }
  return workflow;
}

// The value at path in mapping, or undefined when a key is missing.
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

// The steps of a job of the workflow.
function stepsOf(workflow: YamlMapping, job: string): readonly YamlMapping[] {
  const steps = at(workflow, "jobs", job, "steps");
  if (!Array.isArray(steps)) {
    throw new Error(`The job ${job} has no steps`);
  }
  return steps.filter(isMapping);
}

// The step of the job whose id or name is value.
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

// The text at path in mapping: "" when it is missing or not text.
function textAt(mapping: YamlMapping, ...path: readonly string[]): string {
  const value = at(mapping, ...path);
  if (typeof value === "string") {
    return value;
  }
  return "";
}

export type { YamlMapping };
export { at, isMapping, parseWorkflow, stepOf, stepsOf, textAt };
