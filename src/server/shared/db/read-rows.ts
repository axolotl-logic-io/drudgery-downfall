// JSON drops digits of a numeric or bigint column, so a row inside a row must
// read one as text.
import {
  Column,
  type DriverValueDecoder,
  is,
  SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import { type PgSelectBuilder, QueryBuilder } from "drizzle-orm/pg-core";
import type { SelectResultField } from "drizzle-orm/query-builders/select.types";
import type { Database } from "@/server/shared/db/client.ts";

declare module "drizzle-orm" {
  interface SQL<T> {
    readonly decoder: DriverValueDecoder<T, unknown>;
  }
}

type Field = Column | SQL | SQL.Aliased;
type Fields = Readonly<Record<string, Field>>;
type JsonRow = Readonly<Record<string, unknown>>;

type Row<F> = { readonly [Name in keyof F]: SelectResultField<F[Name]> };

const LONG_NUMBER = /^(?:numeric|bigint)\b/u;
const COMMA: SQL = sql.raw(", ");

function expressionOf(field: Field): Column | SQL {
  return is(field, SQL.Aliased) ? field.sql : field;
}

function decodeField<F extends Field>(
  field: F,
  value: unknown,
): SelectResultField<F>;
function decodeField(field: Field, value: unknown): unknown {
  if (value === null) {
    return null;
  }
  const expression = expressionOf(field);
  return is(expression, Column)
    ? expression.mapFromDriverValue(value)
    : expression.decoder.mapFromDriverValue(value);
}

function decodeRow<F extends Fields>(fields: F, row: JsonRow): Row<F>;
function decodeRow(fields: Fields, row: JsonRow): JsonRow {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [
      name,
      decodeField(field, row[name]),
    ]),
  );
}

function selectList(fields: Fields): SQL {
  return sql.join(
    Object.entries(fields).map(
      ([name, field]) => sql`${expressionOf(field)} as ${sql.identifier(name)}`,
    ),
    COMMA,
  );
}

type NamedSelect = PgSelectBuilder<Record<string, SQL.Aliased>, "qb">;

function selectNamed(fields: Fields): NamedSelect {
  return new QueryBuilder().select(
    Object.fromEntries(
      Object.entries(fields).map(([name, field]) => [
        name,
        sql`${expressionOf(field)}`.as(name),
      ]),
    ),
  );
}

function refuseLongNumbers(fields: Fields): void {
  for (const [name, field] of Object.entries(fields)) {
    const expression = expressionOf(field);
    if (is(expression, Column) && LONG_NUMBER.test(expression.getSQLType())) {
      throw new Error(`Read ${name} as text, to keep all its digits in JSON`);
    }
  }
}

function rowsOf<F extends Fields>(
  fields: F,
  query: SQL,
): SQL<readonly Row<F>[]> {
  refuseLongNumbers(fields);
  return sql`(select coalesce(json_agg(part), '[]') from (${query}) part)`.mapWith(
    (rows: readonly JsonRow[]) => rows.map((row) => decodeRow(fields, row)),
  );
}

function readRows<F extends Fields>(
  fields: F,
  from: (select: NamedSelect) => SQLWrapper,
): SQL<readonly Row<F>[]> {
  return rowsOf(fields, from(selectNamed(fields)).getSQL());
}

function readRowsSql<F extends Fields>(
  fields: F,
  query: (columns: SQL) => SQL,
): SQL<readonly Row<F>[]> {
  return rowsOf(fields, query(selectList(fields)));
}

function readObject<F extends Fields>(fields: F): SQL<Row<F>> {
  refuseLongNumbers(fields);
  const parts = Object.entries(fields).map(
    ([name, field]) => sql`${name}::text, ${expressionOf(field)}`,
  );
  return sql`json_build_object(${sql.join(parts, COMMA)})`.mapWith(
    (row: JsonRow) => decodeRow(fields, row),
  );
}

function orNull<F extends Field>(field: F): SQL<SelectResultField<F> | null> {
  return sql`${expressionOf(field)}`.mapWith(
    (value: unknown): SelectResultField<F> | null => decodeField(field, value),
  );
}

function readWhen<F extends Field>(
  condition: SQL,
  field: F,
): SQL<SelectResultField<F> | null> {
  return sql`case when ${condition} then ${expressionOf(field)} end`.mapWith(
    (value: unknown): SelectResultField<F> | null => decodeField(field, value),
  );
}

async function readStatement<F extends Fields>(
  db: Pick<Database, "execute">,
  fields: F,
  statement: (columns: SQL) => SQL,
): Promise<readonly Row<F>[]> {
  const { rows } = await db.execute(statement(selectList(fields)));
  return rows.map((row) => decodeRow(fields, row));
}

export type { Fields, NamedSelect };
export {
  decodeField,
  orNull,
  type Row,
  readObject,
  readRows,
  readRowsSql,
  readStatement,
  readWhen,
  selectNamed,
};
