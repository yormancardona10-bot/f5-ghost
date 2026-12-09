import { Pool } from "pg";

export type GhostFrame = {
  t: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
};

export type GhostLap = {
  id: number;
  track: string;
  vehicle: string;
  player: string;
  time_ms: number;
  telemetry: GhostFrame[];
  created_at: string;
};

type DbCache = {
  pool: Pool | null;
  init: Promise<void> | null;
};

const globalCache = globalThis as typeof globalThis & { __f5GhostDb?: DbCache };
const cache: DbCache = (globalCache.__f5GhostDb ??= { pool: null, init: null });

function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  if (!cache.pool) {
    cache.pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 2_000,
    });
  }
  return cache.pool;
}

const SCHEMA_SQL = `
  DO $$
  BEGIN
    IF to_regclass('public.ghost_laps') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.ghost_laps')) = 'r' THEN
      IF to_regclass('public.ghost_records') IS NULL THEN
        ALTER TABLE ghost_laps RENAME TO ghost_records;
      ELSE
        INSERT INTO ghost_records (track, vehicle, player, time_ms, telemetry, created_at)
        SELECT track, vehicle, player, time_ms, telemetry, created_at FROM ghost_laps
        ON CONFLICT DO NOTHING;
      END IF;
    END IF;
  END $$;

  CREATE TABLE IF NOT EXISTS ghost_records (
    id BIGSERIAL PRIMARY KEY,
    track TEXT NOT NULL,
    vehicle TEXT NOT NULL,
    player TEXT NOT NULL DEFAULT 'Piloto',
    time_ms INTEGER NOT NULL CHECK (time_ms > 0),
    telemetry JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS ghost_records_best_idx ON ghost_records (track, vehicle, time_ms);

  DO $$
  BEGIN
    IF to_regclass('public.ghost_laps') IS NULL THEN
      CREATE VIEW ghost_laps AS SELECT * FROM ghost_records;
    END IF;
  END $$;
`;

export async function ensureDb(): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;
  if (!cache.init) {
    cache.init = pool
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((error: unknown) => {
        cache.init = null;
        throw error;
      });
  }
  try {
    await cache.init;
    return true;
  } catch {
    return false;
  }
}

export async function dbQuery<T>(text: string, values: unknown[] = []): Promise<T[] | null> {
  const pool = getPool();
  if (!pool || !(await ensureDb())) return null;
  try {
    const result = await pool.query(text, values);
    return result.rows as T[];
  } catch {
    return null;
  }
}
