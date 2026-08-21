/**
 * Minimal SQL surface the PostgreSQL repositories need.
 *
 * Kept deliberately small so the adapters can run against anything that
 * speaks PostgreSQL: a `pg` connection pool in production, PGlite in tests.
 * This is not a query abstraction — it is a driver seam.
 */

export interface SqlResult<T> {
  rows: T[];
  rowCount: number;
}

export interface SqlClient {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<SqlResult<T>>;

  /**
   * Run SQL that may contain several statements.
   *
   * Parameterised queries use the extended protocol, which permits exactly
   * one command per call — so a migration file cannot go through `query`.
   * This takes no parameters by design: it is for trusted, authored SQL.
   */
  exec(sql: string): Promise<void>;

  /**
   * Run work inside a transaction on a single connection.
   *
   * This is not optional sugar. A pool hands out a connection per call, so
   * issuing BEGIN and the statements it should wrap as separate `query`
   * calls can run them on different connections — the transaction would
   * silently not apply.
   */
  transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T>;
}

/**
 * `pg` returns bigint and numeric as strings to avoid precision loss, and
 * counts come back as strings for the same reason. Repositories coerce
 * explicitly through these rather than trusting the driver's typing.
 */
export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  if (typeof value === "bigint") return Number(value);
  return fallback;
}

/** Milliseconds since epoch, from a driver's timestamptz representation. */
export function toEpochMillis(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}
