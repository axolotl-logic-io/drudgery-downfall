import { Column, type DriverValueDecoder, is, SQL, type SQLWrapper, sql } from "drizzle-orm";
import { CodecsCollection } from "drizzle-orm/codecs";
import { nodePgCodecs } from "drizzle-orm/node-postgres/codecs";
import { type PgSelectBuilder, QueryBuilder, resolvePgTypeAlias } from "drizzle-orm/pg-core";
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

// PostgreSQL's JSON holds some values in another form than a plain row does,
// such as a time. Drizzle uses these codecs for its own relational queries.
const CODECS = new CodecsCollection(resolvePgTypeAlias, nodePgCodecs);
const COMMA: SQL = sql.raw(", ");

function expressionOf(field: Field): Column | SQL {
  return is(field, SQL.Aliased) ? field.sql : field;
}

function decoderOf<F extends Field>(field: F): DriverValueDecoder<SelectResultField<F>, unknown>;
function decoderOf(field: Field): DriverValueDecoder<unknown, unknown> {
  const expression = expressionOf(field);
  return is(expression, Column) ? expression : expression.decoder;
}

function decodeRow<F extends Fields>(
  fields: F,
  row: JsonRow,
  codec: "normalize" | "normalizeInJson",
): Row<F>;
function decodeRow(fields: Fields, row: JsonRow, codec: "normalize" | "normalizeInJson"): JsonRow {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => {
      const value = row[name];
      if (value === null) {
        return [name, null];
      }
      const decoder = decoderOf(field);
      return [
        name,
        decoder.mapFromDriverValue(
          is(decoder, Column) ? CODECS.apply(decoder, codec, value) : value,
        ),
      ];
    }),
  );
}

/** Casts a value that JSON would change, such as a number with many digits. */
function inJson(field: Field): SQL {
  const expression = sql`${expressionOf(field)}`;
  const decoder = decoderOf(field);
  return is(decoder, Column)
    ? sql`${CODECS.apply(decoder, "castInJson", expression)}`.mapWith(decoder)
    : expression;
}

function fieldsInJson(fields: Fields): Fields {
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, inJson(field)]));
}

function selectList(fields: Fields): SQL {
  return sql.join(
    Object.entries(fields).map(
      ([name, field]) => sql`${expressionOf(field)} as ${sql.identifier(name)}`,
    ),
    COMMA,
  );
}

type NamedSelect = PgSelectBuilder<Record<string, SQL.Aliased>>;

function selectNamed(fields: Fields): NamedSelect {
  return new QueryBuilder().select(
    Object.fromEntries(
      Object.entries(fields).map(([name, field]) => [name, sql`${expressionOf(field)}`.as(name)]),
    ),
  );
}

function rowsOf<F extends Fields>(fields: F, query: SQL): SQL<readonly Row<F>[]> {
  return sql<
    readonly JsonRow[]
  >`(select coalesce(json_agg(part), '[]') from (${query}) part)`.mapWith(
    (rows: readonly JsonRow[]) => rows.map((row) => decodeRow(fields, row, "normalizeInJson")),
  );
}

function readRows<F extends Fields>(
  fields: F,
  from: (select: NamedSelect) => SQLWrapper,
): SQL<readonly Row<F>[]> {
  return rowsOf(fields, from(selectNamed(fieldsInJson(fields))).getSQL());
}

function readRowsSql<F extends Fields>(
  fields: F,
  query: (columns: SQL) => SQL,
): SQL<readonly Row<F>[]> {
  return rowsOf(fields, query(selectList(fieldsInJson(fields))));
}

function readObject<F extends Fields>(fields: F): SQL<Row<F>> {
  const parts = Object.entries(fields).map(([name, field]) => sql`${name}::text, ${inJson(field)}`);
  return sql<JsonRow>`json_build_object(${sql.join(parts, COMMA)})`.mapWith((row: JsonRow) =>
    decodeRow(fields, row, "normalizeInJson"),
  );
}

function readWhen<F extends Field>(condition: SQL, field: F): SQL<SelectResultField<F> | null> {
  return sql<unknown>`case when ${condition} then ${expressionOf(field)} end`
    .mapWith(decoderOf(field))
    .nullable();
}

async function readStatement<F extends Fields>(
  db: Pick<Database, "execute">,
  fields: F,
  statement: (columns: SQL) => SQL,
): Promise<readonly Row<F>[]> {
  const { rows } = await db.execute<JsonRow>(statement(selectList(fields)));
  return rows.map((row) => decodeRow(fields, row, "normalize"));
}

export type { Fields, NamedSelect };
export {
  decoderOf,
  type Row,
  readObject,
  readRows,
  readRowsSql,
  readStatement,
  readWhen,
  selectNamed,
};
