import { NextResponse, type NextRequest } from "next/server";
import { dbQuery, ensureDb, type GhostFrame, type GhostLap } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SELECT_BEST = `SELECT id::int AS id, track, vehicle, player, time_ms, telemetry, created_at
  FROM ghost_records WHERE ($1::text IS NULL OR track = $1)
  AND ($2::text IS NULL OR vehicle = $2)
  ORDER BY time_ms ASC LIMIT $3`;

function isFrame(value: unknown): value is GhostFrame {
  if (!value || typeof value !== "object") return false;
  const frame = value as Record<string, unknown>;
  return ["t", "x", "y", "z", "rx", "ry", "rz"].every(
    (key) => typeof frame[key] === "number" && Number.isFinite(frame[key]),
  );
}

function parseLap(value: unknown):
  | { track: string; vehicle: string; player: string; timeMs: number; telemetry: GhostFrame[] }
  | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const track = typeof body.track === "string" ? body.track.trim() : "";
  const vehicle = typeof body.vehicle === "string" ? body.vehicle.trim() : "";
  const timeMs = Number(body.timeMs);
  const telemetry = body.telemetry;
  if (!track || !vehicle || !Number.isFinite(timeMs) || timeMs <= 0) return null;
  if (!Array.isArray(telemetry) || !telemetry.every(isFrame)) return null;
  const player = typeof body.player === "string" && body.player.trim() ? body.player.trim() : "Piloto";
  return { track, vehicle, player, timeMs, telemetry, };
}

export async function GET(request: NextRequest) {
  const track = request.nextUrl.searchParams.get("track");
  const vehicle = request.nextUrl.searchParams.get("vehicle");
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit")) || 10, 1), 50);

  if (!(await ensureDb())) {
    return NextResponse.json({ online: false, ghosts: [], best: null });
  }
  const ghosts = await dbQuery<GhostLap>(SELECT_BEST, [track, vehicle, limit]);
  if (!ghosts) return NextResponse.json({ online: false, ghosts: [], best: null });
  return NextResponse.json({ online: true, count: ghosts.length, best: ghosts[0] ?? null, ghosts });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const lap = parseLap(body);
  if (!lap) {
    return NextResponse.json({ error: "Vuelta inválida: revisa track, vehicle, timeMs y telemetría" }, { status: 400 });
  }

  const inserted = await dbQuery<{ id: number }>(
    `INSERT INTO ghost_records (track, vehicle, player, time_ms, telemetry)
      VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id`,
    [lap.track, lap.vehicle, lap.player, lap.timeMs, JSON.stringify(lap.telemetry)],
  );
  if (!inserted) {
    return NextResponse.json({ online: false, error: "Base de datos no disponible" }, { status: 503 });
  }

  const ghosts = (await dbQuery<GhostLap>(SELECT_BEST, [lap.track, lap.vehicle, 10])) ?? [];
  return NextResponse.json({
    online: true,
    id: inserted[0]?.id ?? null,
    best: ghosts[0] ?? null,
    ghosts,
  });
}
