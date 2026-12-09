import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export type AssetKind = "vehicle" | "track" | "ghost" | "audio";

export type GameAsset = {
  id: string;
  kind: AssetKind;
  name: string;
  url: string;
  size: number;
  modifiedAt: string;
};

const EXTENSIONS: Record<string, AssetKind> = {
  ".glb": "vehicle",
  ".ghost.json": "ghost",
  ".track.json": "track",
  ".mp3": "audio",
  ".ogg": "audio",
};

function detectKind(fileName: string): AssetKind | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".ghost.json")) return "ghost";
  if (lower.endsWith(".track.json")) return "track";
  const extension = path.extname(lower);
  return EXTENSIONS[extension] ?? null;
}

function publicUrl(relativePath: string): string {
  return `/dlcs/${relativePath.split(path.sep).map(encodeURIComponent).join("/")}`;
}

async function walk(dir: string, base: string, depth: number, assets: GameAsset[]): Promise<void> {
  if (depth > 4) return;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const absolute = path.join(dir, entry.name);
    const relative = path.relative(base, absolute);
    if (entry.isDirectory()) {
      await walk(absolute, base, depth + 1, assets);
      continue;
    }
    if (!entry.isFile()) continue;
    const kind = detectKind(entry.name);
    if (!kind) continue;
    const info = await stat(absolute);
    assets.push({
      id: relative.replace(/\\/g, "/"),
      kind,
      name: entry.name,
      url: publicUrl(relative),
      size: info.size,
      modifiedAt: info.mtime.toISOString(),
    });
  }
}

export async function GET() {
  const dir = process.env.DLC_DIR || path.join(process.cwd(), "public", "dlcs");
  try {
    const assets: GameAsset[] = [];
    await walk(dir, dir, 0, assets);
    assets.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ online: true, count: assets.length, assets });
  } catch {
    return NextResponse.json({ online: false, count: 0, assets: [], error: "Directorio de DLCs no disponible" });
  }
}
