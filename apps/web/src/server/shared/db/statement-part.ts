// The named parts of one statement, `with name as (…)`, which its other parts
// and its columns read from. A part's fields say what it selects, so its
// columns keep their types and are named once.
//
// The fields are constants, and a part's query takes what changes between
// calls, such as the user. A constant can then name a part's columns before
// any query is written.
import { type SQL, type SQLWrapper, sql, type WithSubquery } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { SelectResultField } from "drizzle-orm/query-builders/select.types";
import {
  decodeField,
  type Fields,
  type NamedSelect,
  selectNamed,
} from "@/server/shared/db/read-rows.ts";

type PartColumns<F> = {
  readonly [Name in keyof F]: SQL<SelectResultField<F[Name]>>;
};

interface StatementPart<F extends Fields> {
  // The part, for from and for joins.
  readonly table: SQL;
  readonly columns: PartColumns<F>;
  // Each column of a part that is always one row, for a query that doesn't
  // join it.
  readonly only: PartColumns<F>;
  // The part itself, for the statement's with.
  readonly as: (from: (select: NamedSelect) => SQLWrapper) => WithSubquery;
}

function columnsOf<F extends Fields>(
  fields: F,
  column: (name: string) => SQL,
): PartColumns<F>;
function columnsOf(
  fields: Fields,
  column: (name: string) => SQL,
): Readonly<Record<string, SQL>> {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [
      name,
      column(name).mapWith((value: unknown) => decodeField(field, value)),
    ]),
  );
}

function statementPart<F extends Fields>(
  name: string,
  fields: F,
): StatementPart<F> {
  const table = sql`${sql.identifier(name)}`;
  return {
    table,
    columns: columnsOf(
      fields,
      (column) => sql`${table}.${sql.identifier(column)}`,
    ),
    only: columnsOf(
      fields,
      (column) =>
        sql`(select ${table}.${sql.identifier(column)} from ${table})`,
    ),
    as: (from: (select: NamedSelect) => SQLWrapper): WithSubquery =>
      new QueryBuilder().$with(name, {}).as(from(selectNamed(fields)).getSQL()),
  };
}

// Whether a column holds one of the ids that a query finds. Postgres finds
// the ids first, and then looks each one up in the column's index.
function isAnyOf(column: SQLWrapper, ids: SQLWrapper): SQL<boolean> {
  return sql<boolean>`${column} = any(array(${ids.getSQL()}))`;
}

export { isAnyOf, type StatementPart, statementPart };
