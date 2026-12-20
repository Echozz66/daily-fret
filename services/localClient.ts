/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Minimal Supabase-style query client backed by the local replica database.
 */
import { sql } from "./db";

type Row = Record<string, any>;

type Filter =
  | { kind: "eq"; column: string; value: unknown }
  | { kind: "ilike"; column: string; value: string }
  | { kind: "not_is_null"; column: string }
  | { kind: "or"; expression: string };

type Result<T = any> = {
  data: T;
  error: { code?: string; message: string } | null;
  count?: number | null;
};

const IDENT = /^[a-z_][a-z0-9_]*$/i;

function quoteIdent(name: string) {
  if (!IDENT.test(name)) {
    throw new Error(`Invalid identifier: ${name}`);
  }
  return `"${name}"`;
}

function parseSelect(columns?: string) {
  const raw = (columns || "*").trim();
  const joinMatch = raw.match(/user:created_by\(name\)/);
  const cleaned = raw
    .replace(/,?\s*user:created_by\(name\)\s*,?/, ",")
    .replace(/^,|,$/g, "")
    .trim();
  const fields =
    !cleaned || cleaned === "*"
      ? ["*"]
      : cleaned
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);
  return { fields, joinUser: Boolean(joinMatch) };
}

function serializeValue(value: unknown) {
  if (value !== null && typeof value === "object") {
    return JSON.stringify(value);
  }
  return value;
}

class LocalQuery implements PromiseLike<Result> {
  private table: string;
  private action: "select" | "insert" | "update" | "delete" = "select";
  private selectColumns = "*";
  private countExact = false;
  private filters: Filter[] = [];
  private orderBy?: { column: string; ascending: boolean };
  private rangeFrom?: number;
  private rangeTo?: number;
  private wantSingle = false;
  private payload: Row | Row[] | null = null;
  private returning = false;

  constructor(table: string) {
    this.table = table;
  }

  select(columns?: string, options?: { count?: string }) {
    if (this.action === "select") {
      this.selectColumns = columns || "*";
      this.countExact = options?.count === "exact";
    } else {
      this.returning = true;
      this.selectColumns = columns || "*";
    }
    return this;
  }

  insert(payload: Row | Row[]) {
    this.action = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: Row) {
    this.action = "update";
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ kind: "eq", column, value });
    return this;
  }

  ilike(column: string, value: string) {
    this.filters.push({ kind: "ilike", column, value });
    return this;
  }

  not(column: string, operator: string, value: unknown) {
    if (operator === "is" && value === null) {
      this.filters.push({ kind: "not_is_null", column });
    }
    return this;
  }

  or(expression: string) {
    this.filters.push({ kind: "or", expression });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderBy = { column, ascending: options?.ascending !== false };
    return this;
  }

  range(from: number, to: number) {
    this.rangeFrom = from;
    this.rangeTo = to;
    return this;
  }

  single() {
    this.wantSingle = true;
    return this;
  }

  then<TResult1 = Result, TResult2 = never>(
    onfulfilled?: ((value: Result) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<Result> {
    try {
      switch (this.action) {
        case "select":
          return await this.runSelect();
        case "insert":
          return await this.runInsert();
        case "update":
          return await this.runUpdate();
        case "delete":
          return await this.runDelete();
        default: {
          const exhaustive: never = this.action;
          throw new Error(`Unhandled action: ${exhaustive}`);
        }
      }
    } catch (error: any) {
      return {
        data: this.wantSingle ? null : [],
        error: { message: error?.message || String(error) },
        count: null,
      };
    }
  }

  private whereClause(params: unknown[]) {
    const clauses: string[] = [];
    for (const filter of this.filters) {
      switch (filter.kind) {
        case "eq":
          params.push(filter.value);
          clauses.push(`${quoteIdent(filter.column)} = $${params.length}`);
          break;
        case "ilike":
          params.push(filter.value);
          clauses.push(`${quoteIdent(filter.column)} ILIKE $${params.length}`);
          break;
        case "not_is_null":
          clauses.push(`${quoteIdent(filter.column)} IS NOT NULL`);
          break;
        case "or": {
          const parts = filter.expression.split(",").map((part) => part.trim());
          const orClauses: string[] = [];
          for (const part of parts) {
            const match = part.match(/^([a-z0-9_]+)\.ilike\.(.*)$/i);
            if (!match) continue;
            if (match[1] !== "name" && match[1] !== "content") continue;
            params.push(match[2]);
            orClauses.push(`${quoteIdent(match[1])} ILIKE $${params.length}`);
          }
          if (orClauses.length) {
            clauses.push(`(${orClauses.join(" OR ")})`);
          }
          break;
        }
        default: {
          const exhaustive: never = filter;
          throw new Error(`Unhandled filter: ${JSON.stringify(exhaustive)}`);
        }
      }
    }
    return clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
  }

  private normalizeRows(rows: Row[]) {
    return rows.map((row) => {
      const next = { ...row };
      if (next.user_name !== undefined) {
        next.user = { name: next.user_name };
        delete next.user_name;
      }
      return next;
    });
  }

  private returningSql() {
    if (!(this.returning || this.wantSingle)) return "";
    const { fields } = parseSelect(this.selectColumns);
    if (!fields.length || fields[0] === "*") return " RETURNING *";
    return ` RETURNING ${fields.map(quoteIdent).join(", ")}`;
  }

  private finish(rows: Row[], count: number | null): Result {
    const dataRows = this.normalizeRows(rows);
    if (this.wantSingle) {
      if (dataRows.length === 1) {
        return { data: dataRows[0], error: null, count };
      }
      return {
        data: null,
        error: {
          code: "PGRST116",
          message: "JSON object requested, multiple (or no) rows returned",
        },
        count,
      };
    }
    return { data: dataRows, error: null, count };
  }

  private async runSelect(): Promise<Result> {
    const { fields, joinUser } = parseSelect(this.selectColumns);
    const table = quoteIdent(this.table);
    const selectSql =
      fields[0] === "*"
        ? `${table}.*`
        : fields.map((field) => `${table}.${quoteIdent(field)}`).join(", ");
    const joinSql = joinUser
      ? `, "user"."name" as user_name FROM ${table} LEFT JOIN "user" ON "user"."id" = ${table}."created_by"`
      : ` FROM ${table}`;

    const countParams: unknown[] = [];
    const where = this.whereClause(countParams);
    let count: number | null = null;
    if (this.countExact) {
      const countRows = await sql<{ count: string }>(
        `SELECT COUNT(*)::text as count FROM ${table}${where}`,
        countParams
      );
      count = Number(countRows[0]?.count || 0);
    }

    const params: unknown[] = [];
    let query = `SELECT ${selectSql}${joinSql}${this.whereClause(params)}`;
    if (this.orderBy) {
      query += ` ORDER BY ${quoteIdent(this.orderBy.column)} ${
        this.orderBy.ascending ? "ASC" : "DESC"
      }`;
    }
    if (this.rangeFrom !== undefined && this.rangeTo !== undefined) {
      params.push(this.rangeTo - this.rangeFrom + 1);
      query += ` LIMIT $${params.length}`;
      params.push(this.rangeFrom);
      query += ` OFFSET $${params.length}`;
    }

    const rows = await sql<Row>(query, params);
    return this.finish(rows, count);
  }

  private async runInsert(): Promise<Result> {
    const rows = Array.isArray(this.payload)
      ? this.payload
      : [this.payload || {}];
    const inserted: Row[] = [];
    for (const row of rows) {
      const keys = Object.keys(row);
      const params = keys.map((key) => serializeValue(row[key]));
      const columns = keys.map(quoteIdent).join(", ");
      const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
      const returning = this.returningSql();
      const result = await sql<Row>(
        `INSERT INTO ${quoteIdent(this.table)} (${columns}) VALUES (${placeholders})${returning}`,
        params
      );
      inserted.push(...result);
    }
    if (!this.returning && !this.wantSingle) {
      return { data: null, error: null };
    }
    return this.finish(inserted, inserted.length);
  }

  private async runUpdate(): Promise<Result> {
    const payload = (this.payload || {}) as Row;
    const keys = Object.keys(payload);
    const params = keys.map((key) => serializeValue(payload[key]));
    const sets = keys
      .map((key, i) => `${quoteIdent(key)} = $${i + 1}`)
      .join(", ");
    const where = this.whereClause(params);
    const returning = this.returningSql();
    const rows = await sql<Row>(
      `UPDATE ${quoteIdent(this.table)} SET ${sets}${where}${returning}`,
      params
    );
    if (!this.returning && !this.wantSingle) {
      return { data: null, error: null };
    }
    return this.finish(rows, rows.length);
  }

  private async runDelete(): Promise<Result> {
    const params: unknown[] = [];
    const where = this.whereClause(params);
    const returning = this.returningSql();
    const rows = await sql<Row>(
      `DELETE FROM ${quoteIdent(this.table)}${where}${returning}`,
      params
    );
    if (!this.returning && !this.wantSingle) {
      return { data: null, error: null };
    }
    return this.finish(rows, rows.length);
  }
}

export const localClient = {
  from(table: string) {
    return new LocalQuery(table);
  },
};
