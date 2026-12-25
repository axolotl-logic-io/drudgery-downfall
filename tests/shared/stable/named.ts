import type { Page } from "@playwright/test";

const REGEXP_SYNTAX = /[.*+?^${}()|[\]\\]/gu;

type Role = Parameters<Page["getByRole"]>[0];
type RoleOptions = NonNullable<Parameters<Page["getByRole"]>[1]>;

function named(
  role: Role,
  name: string | RegExp,
  options: Omit<RoleOptions, "name" | "exact"> = {},
): [Role, RoleOptions] {
  return [role, { ...options, name, exact: true }];
}

function containing(text: string): RegExp {
  return new RegExp(text.replaceAll(REGEXP_SYNTAX, "\\$&"), "u");
}

export { containing, named };
